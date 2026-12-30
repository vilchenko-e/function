import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from .models import Material, MaterialInput


class DuplicateMaterial(Exception):
    """Материал с такими же названием, текстом и источниками уже сохранён."""


class Library:
    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def connection(self):
        # Соединение принадлежит одной операции и не переходит между потоками.
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def initialize(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connection() as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS materials (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    sources TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE (title, content, sources)
                )
            """)

    def list_all(self) -> list[Material]:
        with self.connection() as db:
            rows = db.execute("SELECT * FROM materials ORDER BY updated_at DESC, id DESC")
            return [Material(**row) for row in rows]

    def get(self, material_id: int) -> Material | None:
        with self.connection() as db:
            row = db.execute("SELECT * FROM materials WHERE id = ?", (material_id,)).fetchone()
            return Material(**row) if row else None

    def create(self, data: MaterialInput) -> Material:
        now = datetime.now(timezone.utc).isoformat()
        with self.connection() as db:
            row = db.execute("""
                INSERT INTO materials (title, content, sources, created_at, updated_at)
                VALUES (:title, :content, :sources, :now, :now)
                ON CONFLICT(title, content, sources) DO NOTHING
                RETURNING *
            """, {**data.model_dump(), "now": now}).fetchone()
            if row is None:
                raise DuplicateMaterial
            return Material(**row)

    def update(self, material_id: int, data: MaterialInput) -> Material | None:
        with self.connection() as db:
            # Читаем текущую версию и записываем изменения в одной транзакции.
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM materials WHERE id = ?", (material_id,)).fetchone()
            if row is None:
                return None
            values = data.model_dump()
            if all(row[field] == value for field, value in values.items()):
                return Material(**row)

            try:
                changed = db.execute("""
                    UPDATE materials
                    SET title = :title, content = :content, sources = :sources, updated_at = :now
                    WHERE id = :id
                    RETURNING *
                """, {**values, "id": material_id, "now": datetime.now(timezone.utc).isoformat()}).fetchone()
            except sqlite3.IntegrityError as error:
                if error.sqlite_errorcode != sqlite3.SQLITE_CONSTRAINT_UNIQUE:
                    raise
                raise DuplicateMaterial from error
            return Material(**changed)

    def delete(self, material_id: int) -> bool:
        with self.connection() as db:
            result = db.execute("DELETE FROM materials WHERE id = ?", (material_id,))
            return result.rowcount == 1

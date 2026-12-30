import tempfile
import unittest
from pathlib import Path

from app.library import Library
from app.models import MaterialInput


class StorageTests(unittest.TestCase):
    def test_reopen_database(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "data" / "library.sqlite3"
            first = Library(path)
            first.initialize()
            item = first.create(MaterialInput(title="Интегралы", content="∫ x dx"))

            reopened = Library(path)
            reopened.initialize()
            self.assertEqual(reopened.get(item.id), item)
            self.assertEqual(reopened.list_all(), [item])

    def test_deleted_id_is_not_reused(self):
        with tempfile.TemporaryDirectory() as folder:
            library = Library(Path(folder) / "test.sqlite3")
            library.initialize()
            old = library.create(MaterialInput(title="Удалённый материал"))
            library.delete(old.id)
            new = library.create(MaterialInput(title="Новый материал"))
            self.assertNotEqual(old.id, new.id)
            self.assertIsNone(library.get(old.id))

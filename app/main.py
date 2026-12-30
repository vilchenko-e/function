from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .library import DuplicateMaterial, Library
from .routes import material_routes

ROOT = Path(__file__).resolve().parents[1]
DATABASE = ROOT / "data" / "library.sqlite3"


def create_app(database: Path = DATABASE) -> FastAPI:
    library = Library(database)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        library.initialize()
        yield

    app = FastAPI(title="Функция", version="0.1.0", lifespan=lifespan)
    app.include_router(material_routes(library))

    @app.exception_handler(DuplicateMaterial)
    async def duplicate(request: Request, error: DuplicateMaterial):
        return JSONResponse({"detail": "Такой материал уже существует"}, status_code=409)

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
    return app


app = create_app()

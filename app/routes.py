from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Response

from .library import Library
from .models import Material, MaterialInput

MaterialId = Annotated[int, Path(ge=1, le=2**63 - 1)]


def material_routes(library: Library) -> APIRouter:
    router = APIRouter(prefix="/api/materials", tags=["Материалы"])

    @router.get("")
    def list_materials() -> list[Material]:
        return library.list_all()

    @router.post("", status_code=201)
    def create_material(data: MaterialInput) -> Material:
        return library.create(data)

    @router.get("/{material_id}")
    def get_material(material_id: MaterialId) -> Material:
        material = library.get(material_id)
        if material is None:
            raise HTTPException(404, "Материал не найден")
        return material

    @router.put("/{material_id}")
    def update_material(material_id: MaterialId, data: MaterialInput) -> Material:
        material = library.update(material_id, data)
        if material is None:
            raise HTTPException(404, "Материал не найден")
        return material

    @router.delete("/{material_id}", status_code=204)
    def delete_material(material_id: MaterialId):
        if not library.delete(material_id):
            raise HTTPException(404, "Материал не найден")
        return Response(status_code=204)

    return router

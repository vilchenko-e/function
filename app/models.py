from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, model_validator


class MaterialInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    content: str = ""
    sources: str = ""

    @model_validator(mode="after")
    def check_length(self) -> Self:
        if len(self.title) + len(self.content) + len(self.sources) > 16_000:
            raise ValueError("Материал длиннее 16 000 символов")
        return self


class Material(MaterialInput):
    id: int
    created_at: datetime
    updated_at: datetime

from dataclasses import dataclass, asdict


@dataclass
class User:
    id: int
    expediente: str
    nombre: str
    password: str
    rol: str

    @classmethod
    def from_dict(cls, data: dict) -> "User":
        return cls(**data)

    def to_dict(self) -> dict:
        return asdict(self)
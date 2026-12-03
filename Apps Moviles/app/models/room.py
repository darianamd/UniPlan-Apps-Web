from dataclasses import dataclass, asdict


@dataclass
class Room:
    id: int
    nombre: str
    capacidad: int
    ubicacion: str
    estado: str  # "Libre" o "Reservada"

    @classmethod
    def from_dict(cls, data: dict) -> "Room":
        return cls(**data)

    def to_dict(self) -> dict:
        return asdict(self)
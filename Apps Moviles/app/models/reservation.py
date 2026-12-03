from dataclasses import dataclass, asdict


@dataclass
class Reservation:
    id: int
    sala_id: int
    usuario_id: int
    fecha: str      # "2026-12-01"
    inicio: str     # "10:00"
    fin: str        # "12:00"
    estado: str = "Activa"   # "Activa" o "Cancelada"

    @classmethod
    def from_dict(cls, data: dict) -> "Reservation":
        return cls(**data)

    def to_dict(self) -> dict:
        return asdict(self)
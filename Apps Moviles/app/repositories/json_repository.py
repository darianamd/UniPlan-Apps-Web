import json

from app.config import DATA_DIR


class JsonRepository:
    """Lee y escribe una lista de diccionarios en un archivo JSON."""

    def __init__(self, filename: str):
        self.path = DATA_DIR / filename

    def load_all(self) -> list[dict]:
        if not self.path.exists():
            return []
        with open(self.path, encoding="utf-8") as f:
            return json.load(f)

    def save_all(self, items: list[dict]) -> None:
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(items, f, ensure_ascii=False, indent=2)

    def next_id(self) -> int:
        items = self.load_all()
        return max((item["id"] for item in items), default=0) + 1
import requests
from app.session import Session

class AdminService:
    def __init__(self):
        self.api_url = "http://localhost:3000/api/admin"

    def _get_headers(self):
        return {"Authorization": f"Bearer {Session.get_token()}"}

    def listar_todas_reservas(self):
        try:
            response = requests.get(f"{self.api_url}/reservas", headers=self._get_headers())
            if response.status_code == 200:
                return response.json()
        except Exception as e:
            print("Error al conectar con la API:", e)
        return []
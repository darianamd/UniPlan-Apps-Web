import requests
from app.models.room import Room
from app.session import Session # Importamos la sesión para sacar el token

# Umbrales del semáforo automático (porcentaje de ocupación)
MEDIA_DESDE = 40   # desde aquí: amarillo
ALTA_DESDE = 70    # desde aquí: rojo

# Equivalencia entre el nivel de la app y el color que usa la API
COLORES_API = {"baja": "verde", "media": "amarillo", "alta": "rojo"}

def level_from_percent(percent: float) -> str:
    """'baja' (verde), 'media' (amarillo) o 'alta' (rojo)."""
    if percent >= ALTA_DESDE:
        return "alta"
    if percent >= MEDIA_DESDE:
        return "media"
    return "baja"

class MapService:
    def __init__(self):
        self.api_url = "http://localhost:3000/api/admin"
        
    def _get_headers(self):
        # Flet necesita mandar el token para las rutas de admin
        # Necesitamos una función en Session para obtener el token, 
        # pero como él no lo guardó, haremos un parche temporal:
        # (Si el login no guarda el token, lo tendremos que ajustar luego)
        return {"Authorization": f"Bearer {Session.get_token()}"} if hasattr(Session, 'get_token') else {}

    def library(self) -> dict:
        # Consultamos el estado del semáforo a tu API
        try:
            response = requests.get(
                f"{self.api_url}/semaforo",
                headers=self._get_headers(),
                timeout=3,  # evita que la petición se quede colgada
            )
            if response.status_code == 200:
                data = response.json()
                return {
                    "nombre": "Biblioteca",
                    "planta": "Planta baja",
                    "aforo": data.get("capacidad_total", 100),
                    "personas": data.get("personas_detectadas") or 0,
                    "modo": data.get("modo", "automatico"),
                    "estado_manual": "alta" if data.get("estado_efectivo") == "rojo" else ("media" if data.get("estado_efectivo") == "amarillo" else "baja")
                }
        except:
            pass
        # Si falla, devolvemos algo por defecto para que no explote
        return {"nombre": "Biblioteca", "planta": "Planta baja", "aforo": 100, "personas": 0, "modo": "automatico"}

    def list_rooms(self) -> list[Room]:
        # Consultamos las salas reales a tu API
        try:
            response = requests.get(f"{self.api_url.replace('/admin', '')}/salas", headers=self._get_headers())
            if response.status_code == 200:
                salas_api = response.json()
                rooms = []
                for s in salas_api:
                    # Convertimos los datos de tu API al modelo que espera Flet
                    rooms.append(Room(
                        id=s['id'],
                        nombre=s['nombre'],
                        capacidad=s['capacidad'],
                        ubicacion=s['ubicacion'],
                        estado="Libre" # Aquí tendríamos que validar si tiene reserva activa hoy
                    ))
                return rooms
        except:
            pass
        return []

    def is_manual(self) -> bool:
        return self.library().get("modo", "automatico") == "manual"

    def occupancy_from(self, lib: dict) -> tuple[int, str]:
        # Calcula porcentaje y nivel a partir de UNA sola lectura de library()
        percent = round(lib["personas"] * 100 / lib["aforo"]) if lib["aforo"] else 0
        if lib.get("modo", "automatico") == "manual":
            return percent, lib.get("estado_manual", "baja")
        return percent, level_from_percent(percent)

    def occupancy(self) -> tuple[int, str]:
        return self.occupancy_from(self.library())

    def set_manual(self, level: str) -> None:
        if level not in COLORES_API:
            raise ValueError("Nivel no válido")
        # Hacemos el PUT a tu API
        requests.put(
            f"{self.api_url}/semaforo/manual", 
            json={"estado": COLORES_API[level]},
            headers=self._get_headers()
        )

    def set_automatic(self) -> None:
        # Hacemos el PUT a tu API
        requests.put(
            f"{self.api_url}/semaforo/automatico",
            headers=self._get_headers()
        )
import requests
from datetime import date
from app.models.reservation import Reservation
from app.session import Session

class ReservationError(Exception):
    """Error al reservar. El mensaje se muestra tal cual en la pantalla."""
    pass

class ReservationService:
    def __init__(self):
        self.api_url = "http://localhost:3000/api/reservas"

    def _get_headers(self):
        return {"Authorization": f"Bearer {Session.get_token()}"}

    def list_by_user(self, usuario_id: int, estado: str) -> list[Reservation]:
        # Flet busca las reservas del usuario logueado
        try:
            response = requests.get(f"{self.api_url}/mis-reservas", headers=self._get_headers())
            if response.status_code == 200:
                data = response.json()
                # Filtramos por el estado que pide la pantalla (Activa/Cancelada)
                reservas_filtradas = []
                for r in data:
                    # Tu API devuelve "activa" o "cancelada" en minúsculas, 
                    # pero la vista espera "Activa" o "Cancelada".
                    estado_api = r['estado'].capitalize() 
                    
                    if estado_api == estado:
                        reservas_filtradas.append(Reservation(
                            id=r['id'],
                            sala_id=r['sala_id'],
                            usuario_id=r['usuario_id'],
                            fecha=r['fecha'].split('T')[0], # Limpiamos la fecha
                            inicio=r['hora_inicio'][:5],   # De 10:00:00 a 10:00
                            fin=r['hora_fin'][:5],
                            estado=estado_api
                        ))
                return reservas_filtradas
        except Exception as e:
            print("Error al conectar con la API:", e)
        return []

    def create(self, sala_id: int, usuario_id: int, fecha: str, inicio: str, fin: str) -> Reservation:
        # Mandamos la petición a tu backend
        try:
            response = requests.post(
                self.api_url, 
                json={
                    "sala_id": sala_id,
                    "fecha": fecha,
                    "hora_inicio": inicio + ":00", # Tu API espera HH:MM:SS
                    "hora_fin": fin + ":00"
                }, 
                headers=self._get_headers()
            )
            
            if response.status_code != 201:
                # Si el backend rebota (ej. choque de horario), mostramos su error
                error_msg = response.json().get('error', 'Error al reservar')
                raise ReservationError(error_msg)
            
            # Si todo sale bien, devolvemos una reserva (simulada para la vista)
            return Reservation(
                id=0, sala_id=sala_id, usuario_id=usuario_id, 
                fecha=fecha, inicio=inicio, fin=fin, estado="Activa"
            )
        except Exception as e:
            raise ReservationError(str(e))

    def cancel(self, reservation_id: int, usuario_id: int) -> None:
        # Hacemos el PUT a tu backend
        try:
            response = requests.put(
                f"{self.api_url}/{reservation_id}/cancelar",
                headers=self._get_headers()
            )
            if response.status_code != 200:
                error_msg = response.json().get('error', 'Error al cancelar')
                raise ReservationError(error_msg)
        except Exception as e:
            raise ReservationError(str(e))
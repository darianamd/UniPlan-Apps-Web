from pathlib import Path

# Rutas del proyecto
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ASSETS_DIR = BASE_DIR / "assets"

# Textos generales
APP_NAME = "UniPlan"
APP_SUBTITLE = "Sistema de Gestión y Reserva de Espacios de Estudio"


class Roles:
    ESTUDIANTE = "Estudiante"
    BIBLIOTECARIO = "Bibliotecario"
    ADMINISTRADOR = "Administrador"
    TODOS = [ESTUDIANTE, BIBLIOTECARIO, ADMINISTRADOR]


# Horario de reservas
HORA_APERTURA = 8
HORA_CIERRE = 20

# Qué roles pueden entrar a cada pantalla restringida.
# Las pantallas que no aparecen aquí (map, reservations) las ven todos.
ROUTE_ROLES = {
    "rooms_admin": ["admin"],
    "users_admin": ["admin"],
    "history": ["admin"],
}
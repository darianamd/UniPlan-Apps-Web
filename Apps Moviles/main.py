import flet as ft

from app import theme
from app.config import APP_NAME
from app.router import Router
from app.views.login_view import build_login_view
from app.views.map_view import build_map_view
from app.views.my_reservations_view import build_my_reservations_view
from app.views.history_view import build_history_view
from app.views.placeholder_view import placeholder


def main(page: ft.Page):
    # Para ver errores reales en la consola
    page.on_error = lambda e: print("ERROR REAL:", e.data) 
    
    page.title = APP_NAME
    page.bgcolor = theme.BG
    page.padding = 0
    page.window.width = 1200
    page.window.height = 800
    page.window.min_width = 900
    page.window.min_height = 650

    router = Router(page)
    
    # Registro de las pantallas
    router.register("login", build_login_view)
    router.register("map", build_map_view)
    router.register("reservations", build_my_reservations_view)
    router.register("history", build_history_view) # <-- Ya conectado al archivo nuevo
    
    # Dejamos los placeholders para las que no se van a usar
    router.register("rooms_admin", placeholder("la gestión de salas (US07)", "rooms_admin"))
    router.register("users_admin", placeholder("la gestión de usuarios (US08)", "users_admin"))
    
    router.go("login")


if __name__ == "__main__":
    ft.run(main)
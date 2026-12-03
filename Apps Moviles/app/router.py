import flet as ft

from app.config import ROUTE_ROLES
from app.session import Session


class Router:
    """Cambia la pantalla visible. Cada ruta es una función que devuelve un control."""

    def __init__(self, page: ft.Page):
        self.page = page
        self.routes = {}

    def register(self, name: str, builder) -> None:
        self.routes[name] = builder

    def go(self, name: str) -> None:
        # Sin sesión iniciada solo se puede ver el login
        if name != "login" and not Session.is_logged():
            name = "login"

        # Si el rol no tiene permiso, se regresa al mapa
        allowed = ROUTE_ROLES.get(name)
        if allowed is not None and Session.role() not in allowed:
            name = "map"

        self.page.controls.clear()
        self.page.add(self.routes[name](self))
        self.page.update()
import flet as ft

from app import theme
from app.components.app_header import build_header


def placeholder(title: str, active: str):
    """Pantalla temporal: devuelve la función que dibuja un texto de relleno."""

    def builder(router) -> ft.Control:
        body = ft.Container(
            expand=True,
            alignment=ft.Alignment(0, 0),
            content=ft.Text(f"Aquí irá {title}", size=18, color=theme.TEXT_MUTED),
        )
        return ft.Column(
            expand=True,
            spacing=0,
            controls=[build_header(router, active), body],
        )

    return builder
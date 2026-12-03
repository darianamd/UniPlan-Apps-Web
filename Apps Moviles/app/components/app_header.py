import flet as ft

from app import theme
from app.components.logo import brand
from app.config import Roles
Roles.ADMINISTRADOR = "admin"
Roles.BIBLIOTECARIO = "admin"
from app.session import Session


# (ruta, texto, icono, roles que la ven; None = todos)
TABS = [
    ("map", "Mapa", ft.Icons.LOCATION_ON_OUTLINED, None),
    ("reservations", "Mis reservas", ft.Icons.CALENDAR_MONTH_OUTLINED, None),
    ("history", "Historial", ft.Icons.HISTORY, [Roles.ADMINISTRADOR]),
]


def _tab(router, label: str, icon, route: str, active: bool) -> ft.Control:
    return ft.Container(
        padding=ft.Padding(14, 10, 14, 10),
        border_radius=999,
        bgcolor="#e3f5f0" if active else None,
        ink=True,
        on_click=lambda e: router.go(route),
        content=ft.Row(
            tight=True,
            spacing=8,
            controls=[
                ft.Icon(icon, size=18, color=theme.NAVY),
                ft.Text(
                    label,
                    color=theme.NAVY,
                    weight=ft.FontWeight.W_700 if active else ft.FontWeight.W_500,
                ),
            ],
        ),
    )


def _user_menu(router) -> ft.Control:
    user = Session.current_user

    def logout(e):
        Session.logout()
        router.go("login")

    avatar = ft.Container(
        width=40,
        height=40,
        border_radius=20,
        bgcolor="#dde3f0",
        alignment=ft.Alignment(0, 0),
        content=ft.Icon(ft.Icons.PERSON, color=theme.NAVY),
    )

    return ft.Row(
        tight=True,
        spacing=10,
        controls=[
            ft.Column(
                tight=True,
                spacing=0,
                horizontal_alignment=ft.CrossAxisAlignment.END,
                controls=[
                    ft.Text(user.nombre, size=13, weight=ft.FontWeight.W_600, color=theme.NAVY),
                    ft.Text(user.rol, size=11, color=theme.TEXT_MUTED),
                ],
            ),
            ft.PopupMenuButton(
                tooltip="Menú de usuario",
                content=avatar,
                items=[
                    ft.PopupMenuItem(
                        content=ft.Row(
                            tight=True,
                            controls=[ft.Icon(ft.Icons.LOGOUT, size=18), ft.Text("Cerrar sesión")],
                        ),
                        on_click=logout,
                    ),
                ],
            ),
        ],
    )


def build_header(router, active: str) -> ft.Control:
    """active: nombre de la ruta que se marca como activa (por ejemplo 'map')."""
    role = Session.role()
    tabs = [
        _tab(router, label, icon, route, active == route)
        for route, label, icon, roles in TABS
        if roles is None or role in roles
    ]

    return ft.Container(
        bgcolor=theme.WHITE,
        padding=ft.Padding(32, 14, 32, 14),
        border=ft.Border(bottom=ft.BorderSide(1, "#e5e7eb")),
        content=ft.Row(
            alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
            vertical_alignment=ft.CrossAxisAlignment.CENTER,
            controls=[
                brand(size=8, text_size=24),
                ft.Row(tight=True, spacing=4, controls=tabs),
                _user_menu(router),
            ],
        ),
    )
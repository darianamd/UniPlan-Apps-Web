import flet as ft

from app import theme
from app.components.dialogs import open_dialog, close_dialog
from app.models.room import Room
from app.session import Session


def _info_row(icon, label: str, value: str) -> ft.Control:
    return ft.Row(
        spacing=12,
        vertical_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            ft.Icon(icon, size=22, color=theme.NAVY),
            ft.Column(
                tight=True,
                spacing=0,
                controls=[
                    ft.Text(label, size=12, color=theme.TEXT_MUTED),
                    ft.Text(value, size=15, weight=ft.FontWeight.W_600, color=theme.NAVY),
                ],
            ),
        ],
    )


def show_room_detail(page: ft.Page, room: Room, router) -> None:
    free = room.estado == "Libre"
    chip = ft.Container(
        padding=ft.Padding(12, 4, 12, 4),
        border_radius=999,
        bgcolor="#dcf5ee" if free else "#e0ecff",
        content=ft.Text(
            room.estado,
            size=12,
            weight=ft.FontWeight.W_600,
            color="#0f766e" if free else "#1566d6",
        ),
    )

    def close(e):
        close_dialog(page, dlg)

    def ir_a_reservar(e):
        # Cerramos el modal
        close_dialog(page, dlg)
        # Guardamos el ID de la sala en la Sesión para que la otra pantalla lo lea
        Session.set_room_to_reserve(room.id)
        # Navegamos a la pantalla de reservas
        router.go("reservations")

    dlg = ft.AlertDialog(
        bgcolor=theme.WHITE,
        title=ft.Text(room.nombre, size=22, weight=ft.FontWeight.W_800, color=theme.NAVY),
        content=ft.Container(
            width=340,
            content=ft.Column(
                tight=True,
                spacing=16,
                controls=[
                    _info_row(ft.Icons.GROUP_OUTLINED, "Capacidad", f"{room.capacidad} personas"),
                    _info_row(ft.Icons.LOCATION_ON_OUTLINED, "Ubicación", room.ubicacion),
                    ft.Row(
                        spacing=12,
                        vertical_alignment=ft.CrossAxisAlignment.CENTER,
                        controls=[
                            ft.Icon(ft.Icons.EVENT_AVAILABLE_OUTLINED, size=22, color=theme.NAVY),
                            ft.Column(
                                tight=True,
                                spacing=2,
                                controls=[ft.Text("Estado", size=12, color=theme.TEXT_MUTED), chip],
                            ),
                        ],
                    ),
                ],
            ),
        ),
        actions=[
            ft.TextButton("Cerrar", on_click=close),
            ft.Button(
                "Sí, quiero reservar", 
                bgcolor=theme.NAVY, 
                color=theme.WHITE,
                on_click=ir_a_reservar
            ),
        ],
    )
    open_dialog(page, dlg)
import flet as ft

from app import theme
from app.models.room import Room


def room_card(room: Room, on_click=None) -> ft.Control:
    free = room.estado == "Libre"
    chip_bg = "#dcf5ee" if free else "#e0ecff"
    chip_fg = "#0f766e" if free else "#1566d6"

    chip = ft.Container(
        padding=ft.Padding(12, 4, 12, 4),
        border_radius=999,
        bgcolor=chip_bg,
        content=ft.Text(room.estado, size=12, weight=ft.FontWeight.W_600, color=chip_fg),
    )

    controls = [
        ft.Icon(ft.Icons.MEETING_ROOM_OUTLINED, size=36, color=theme.NAVY),
        ft.Column(
            tight=True,
            spacing=0,
            controls=[
                ft.Text(room.nombre, size=18, weight=ft.FontWeight.W_700, color=theme.NAVY),
                ft.Text(f"{room.capacidad} personas", size=12, color=theme.TEXT_MUTED),
            ],
        ),
        chip,
    ]

    # El botón Reservar solo aparece si la sala está libre (se conecta en US04)
    if free:
        controls.append(
            ft.Container(
                padding=ft.Padding(18, 10, 18, 10),
                border_radius=10,
                bgcolor=theme.NAVY,
                ink=True,
                content=ft.Text("Reservar", color=theme.WHITE, weight=ft.FontWeight.W_600),
            )
        )

    return ft.Container(
        width=420,
        padding=20,
        bgcolor=theme.WHITE,
        border_radius=16,
        border=ft.Border.all(1, "#e5e7eb"),
        ink=True,
        tooltip="Ver detalle",
        on_click=on_click,
        content=ft.Row(
            spacing=16,
            alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
            vertical_alignment=ft.CrossAxisAlignment.CENTER,
            controls=controls,
        ),
    )
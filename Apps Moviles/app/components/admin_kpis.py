import flet as ft

from app import theme
from app.services.map_service import MapService
from app.services.reservation_service import ReservationService
from app.services.room_service import RoomService


def _kpi(titulo: str, valor: str, color: str, icono) -> ft.Control:
    return ft.Container(
        expand=True,
        padding=16,
        bgcolor=theme.WHITE,
        border_radius=14,
        border=ft.Border.all(1, "#e5e7eb"),
        content=ft.Row(
            spacing=12,
            vertical_alignment=ft.CrossAxisAlignment.CENTER,
            controls=[
                ft.Container(
                    width=44,
                    height=44,
                    border_radius=12,
                    bgcolor=f"{color}22",   # mismo color con transparencia
                    alignment=ft.Alignment(0, 0),
                    content=ft.Icon(icono, size=22, color=color),
                ),
                ft.Column(
                    tight=True,
                    spacing=2,
                    controls=[
                        ft.Text(titulo, size=11, color=theme.TEXT_MUTED),
                        ft.Text(
                            valor,
                            size=20,
                            weight=ft.FontWeight.W_800,
                            color=theme.NAVY,
                        ),
                    ],
                ),
            ],
        ),
    )


def admin_kpis(router) -> ft.Control:
    map_service = MapService()
    room_service = RoomService()
    res_service = ReservationService()

    lib = map_service.library()
    percent, level = map_service.occupancy()

    rooms = room_service.list_all()
    libres = sum(1 for r in rooms if r.estado == "Libre")
    reservadas = len(rooms) - libres

    reservas_activas = sum(
        1 for r in res_service.list_all() if r.estado == "Activa"
    )

    return ft.Row(
        wrap=True,
        spacing=16,
        run_spacing=16,
        controls=[
            _kpi(
                "Personas dentro",
                f"{lib['personas']} / {lib['aforo']}",
                theme.NAVY,
                ft.Icons.GROUPS_OUTLINED,
            ),
            _kpi(
                "Ocupación",
                f"{percent}% · {level}",
                theme.OCC_HIGH if level == "alta" else (
                    theme.OCC_MID if level == "media" else theme.OCC_LOW
                ),
                ft.Icons.INSIGHTS,
            ),
            _kpi(
                "Salas libres",
                f"{libres} de {len(rooms)}",
                theme.GREEN,
                ft.Icons.CHECK_CIRCLE_OUTLINE,
            ),
            _kpi(
                "Salas reservadas",
                str(reservadas),
                theme.OCC_HIGH,
                ft.Icons.EVENT_BUSY_OUTLINED,
            ),
            _kpi(
                "Reservas activas",
                str(reservas_activas),
                theme.NAVY,
                ft.Icons.CALENDAR_MONTH_OUTLINED,
            ),
        ],
    )
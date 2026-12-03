import math
import asyncio

import flet as ft

from app import theme
from app.components.app_header import build_header
from app.components.occupancy_legend import legend, occupancy_pill
from app.components.room_card import room_card
from app.components.semaforo_control import SEMAFORO_ROLES, semaforo_control
from app.services.map_service import MapService
from app.session import Session
from app.views.room_detail_dialog import show_room_detail

# ── Colores y medidas del plano ────────────────────────────────────────────
SHELF_COLOR = "#22c55e"      
TABLE_COLOR = "#251D50"      
PC_CHAIR_COLOR = "#ADCCE5"   

SHELF_COUNT = 10
PC_CHAIR_COUNT = 4
TABLE_ROWS = 4
TABLE_COLS = 5

# Ángulos de los textos verticales
SHELVES_LABEL_ANGLE = -math.pi / 2
PC_CHAIRS_LABEL_ANGLE = math.pi / 2

# Identifica cuál es el loop de refresco vigente (evita tareas duplicadas)
_refresh_id = 0


def _is_mounted(control: ft.Control) -> bool:
    try:
        return control.page is not None
    except Exception:
        return False


def _level_style(level: str) -> tuple[str, str]:
    """Devuelve (color de fondo, color del brillo) según el nivel del semáforo."""
    if level == "baja":
        return "#AAD302", "#60AAD302"
    if level == "media":
        return "#FACC15", "#60FACC15"
    return "#EF4444", "#60EF4444"


def _glow(color: str) -> ft.BoxShadow:
    return ft.BoxShadow(blur_radius=90, spread_radius=12, color=color)


def _vertical_label(text: str, angle: float, length: int) -> ft.Control:
    thickness = 28
    return ft.Container(
        width=thickness,
        height=length,
        content=ft.Stack(
            controls=[
                ft.Container(
                    width=length,
                    height=thickness,
                    left=(thickness - length) / 2,
                    top=(length - thickness) / 2,
                    rotate=ft.Rotate(angle=angle),
                    alignment=ft.Alignment(0, 0),
                    content=ft.Text(
                        text,
                        size=18,
                        weight=ft.FontWeight.W_700,
                        color=theme.NAVY,
                        no_wrap=True,
                    ),
                )
            ]
        ),
    )


def _shelves() -> ft.Control:
    shelves_height = SHELF_COUNT * 34 + (SHELF_COUNT - 1) * 10
    return ft.Row(
        tight=True,
        spacing=16,
        vertical_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            ft.Column(
                tight=True,
                spacing=10,
                controls=[
                    ft.Container(
                        width=88,
                        height=34,
                        border_radius=10,
                        bgcolor=SHELF_COLOR,
                        shadow=ft.BoxShadow(
                            blur_radius=8,
                            offset=ft.Offset(0, 3),
                            color="#26000000",
                        ),
                    )
                    for _ in range(SHELF_COUNT)
                ],
            ),
            _vertical_label("Estantes", SHELVES_LABEL_ANGLE, shelves_height),
        ],
    )


def _tables(level: str):
    size = 440
    grid = ft.Column(
        tight=True,
        spacing=18,
        horizontal_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            ft.Row(
                tight=True,
                spacing=18,
                alignment=ft.MainAxisAlignment.CENTER,
                controls=[
                    ft.Container(
                        width=56,
                        height=52,
                        border_radius=14,
                        bgcolor=TABLE_COLOR,
                        shadow=ft.BoxShadow(
                            blur_radius=8,
                            offset=ft.Offset(0, 3),
                            color="#33000000",
                        ),
                    )
                    for _ in range(TABLE_COLS)
                ],
            )
            for _ in range(TABLE_ROWS)
        ],
    )

    # ── Lógica del semáforo dinámico ──
    bg_color, glow_color = _level_style(level)

    circle = ft.Container(
        width=size,
        height=size,
        border_radius=size / 2,
        alignment=ft.Alignment(0, 0),
        bgcolor=bg_color,
        shadow=_glow(glow_color),
        content=grid,
    )

    # Devolvemos también el círculo para poder actualizarlo después
    return ft.Row(alignment=ft.MainAxisAlignment.CENTER, controls=[circle]), circle


def _pc_chairs() -> ft.Control:
    chair_size = 64
    spacing = 14
    return ft.Row(
        tight=True,
        spacing=16,
        vertical_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            _vertical_label(
                "Sillas para computadora", PC_CHAIRS_LABEL_ANGLE, 240
            ),
            ft.Column(
                tight=True,
                spacing=spacing,
                controls=[
                    ft.Container(
                        width=chair_size,
                        height=chair_size,
                        border_radius=14,
                        bgcolor=PC_CHAIR_COLOR,
                        alignment=ft.Alignment(0, 0),
                        shadow=ft.BoxShadow(
                            blur_radius=8,
                            offset=ft.Offset(0, 3),
                            color="#26000000",
                        ),
                        content=ft.Icon(
                            ft.Icons.DESKTOP_WINDOWS_OUTLINED,
                            size=32,
                            color=theme.NAVY,
                        ),
                    )
                    for _ in range(PC_CHAIR_COUNT)
                ],
            ),
        ],
    )


def build_map_view(router) -> ft.Control:
    global _refresh_id
    _refresh_id += 1
    my_id = _refresh_id  # invalida cualquier loop de refresco anterior

    service = MapService()
    lib = service.library()
    percent, level = service.occupancy_from(lib)
    manual = lib.get("modo", "automatico") == "manual"
    rooms = service.list_rooms()

    # La píldora va dentro de un contenedor para poder reemplazar su contenido
    pill_holder = ft.Container(content=occupancy_pill(percent, level, manual))

    top = ft.Row(
        wrap=True,
        spacing=24,
        run_spacing=12,
        alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
        vertical_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            ft.Column(
                tight=True,
                spacing=2,
                controls=[
                    ft.Text("Mapa de ocupación", size=28, weight=ft.FontWeight.W_800, color=theme.NAVY),
                    ft.Text(
                        f"{lib['nombre']} · {lib['planta']}",
                        color=theme.TEXT_MUTED,
                    ),
                ],
            ),
            legend(),
            pill_holder,
        ],
    )

    tables_row, circle = _tables(level)

    plan = ft.Container(
        padding=24,
        bgcolor=theme.WHITE,
        expand=True,
        border_radius=20,
        border=ft.Border.all(1, "#e5e7eb"),
        content=ft.Row(
            spacing=24,
            vertical_alignment=ft.CrossAxisAlignment.CENTER,
            controls=[
                _shelves(),
                ft.Container(
                    expand=True,
                    padding=20,
                    border_radius=16,
                    content=tables_row,
                ),
                _pc_chairs(),
            ],
        ),
    )

    rooms_row = ft.Row(
        wrap=True,
        spacing=20,
        run_spacing=20,
        controls=[
            room_card(r, on_click=lambda e, r=r: show_room_detail(router.page, r, router))
            for r in rooms
        ],
    )

    sections = [top]
    if Session.role() in SEMAFORO_ROLES:
        sections.append(semaforo_control(router, service))
    sections += [plan, rooms_row]

    body = ft.Column(
        expand=True,
        scroll=ft.ScrollMode.AUTO,
        controls=[
            ft.Container(
                padding=ft.Padding(32, 24, 32, 24),
                content=ft.Column(spacing=24, controls=sections),
            )
        ],
    )

    # ── REFRESCO EN TIEMPO REAL ──
    # Solo actualiza el círculo y la píldora; no reconstruye la vista.
    async def refresh_loop():
        last = (percent, level, manual)
        while True:
            await asyncio.sleep(3)

            # Termina si se creó otra vista de mapa o si saliste de esta
            if my_id != _refresh_id or not _is_mounted(circle):
                return

            # La petición HTTP corre en un hilo: no congela la UI
            new_lib = await asyncio.to_thread(service.library)
            p, lvl = service.occupancy_from(new_lib)
            man = new_lib.get("modo", "automatico") == "manual"

            if (p, lvl, man) == last:
                continue  # nada cambió, no repintes
            last = (p, lvl, man)

            if my_id != _refresh_id or not _is_mounted(circle):
                return

            bg, glow = _level_style(lvl)
            circle.bgcolor = bg
            circle.shadow = _glow(glow)
            circle.update()

            pill_holder.content = occupancy_pill(p, lvl, man)
            pill_holder.update()

    router.page.run_task(refresh_loop)

    return ft.Column(expand=True, spacing=0, controls=[build_header(router, "map"), body])
import flet as ft

from app import theme
from app.config import Roles
from app.services.map_service import MapService

# Roles que pueden controlar el semáforo.
# Para incluir también al Bibliotecario: [Roles.ADMINISTRADOR, Roles.BIBLIOTECARIO]
SEMAFORO_ROLES = [Roles.ADMINISTRADOR]

# Tamaño de los botones redondos (un poquito más grandes)
BOTON_DIAMETRO = 64

_BOTONES = [
    ("baja", "Verde", theme.OCC_LOW),
    ("media", "Amarillo", theme.OCC_MID),
    ("alta", "Rojo", theme.OCC_HIGH),
]


def semaforo_control(router, service: MapService) -> ft.Control:
    lib = service.library()
    manual = lib.get("modo", "automatico") == "manual"
    actual = lib.get("estado_manual", "baja")

    def toggle(e):
        if e.control.value:
            # Al pasar a manual se parte del color que se veía en automático
            service.set_manual(service.occupancy()[1])
        else:
            service.set_automatic()
        router.go("map")

    def pick(level: str):
        service.set_manual(level)
        router.go("map")

    def boton(level: str, texto: str, color: str) -> ft.Control:
        selected = manual and actual == level

        # El círculo se "llena" del color si está seleccionado;
        # si no, se ve como un aro con el color de borde.
        return ft.Container(
            width=BOTON_DIAMETRO,
            height=BOTON_DIAMETRO,
            border_radius=BOTON_DIAMETRO / 2,   # círculo perfecto
            bgcolor=color if selected else theme.WHITE,
            border=ft.Border.all(4, color),
            opacity=1 if manual else 0.35,
            ink=manual,
            on_click=(lambda e, l=level: pick(l)) if manual else None,
            tooltip=texto,
            alignment=ft.Alignment(0, 0),
            content=ft.Icon(
                ft.Icons.CHECK if selected else ft.Icons.CIRCLE,
                size=26 if selected else 18,
                color=theme.WHITE if selected else color,
            ),
        )

    def etiqueta(texto: str) -> ft.Control:
        return ft.Text(
            texto,
            size=11,
            weight=ft.FontWeight.W_600,
            color=theme.TEXT_MUTED,
            text_align=ft.TextAlign.CENTER,
        )

    # Cada botón va con su etiqueta debajo, en columnas
    columnas = [
        ft.Column(
            tight=True,
            spacing=6,
            horizontal_alignment=ft.CrossAxisAlignment.CENTER,
            controls=[boton(level, texto, color), etiqueta(texto)],
        )
        for level, texto, color in _BOTONES
    ]

    return ft.Container(
        padding=20,
        bgcolor=theme.WHITE,
        border_radius=16,
        border=ft.Border.all(1, "#e5e7eb"),
        content=ft.Column(
            spacing=12,
            controls=[
                ft.Text(
                    "Control del semáforo",
                    size=16,
                    weight=ft.FontWeight.W_800,
                    color=theme.NAVY,
                ),
                ft.Text(
                    "Automático: el color se calcula con las personas dentro. "
                    "Manual: tú eliges el color.",
                    size=12,
                    color=theme.TEXT_MUTED,
                ),
                ft.Row(
                    wrap=True,
                    spacing=24,
                    run_spacing=16,
                    vertical_alignment=ft.CrossAxisAlignment.CENTER,
                    controls=[
                        ft.Switch(
                            label="Modo manual" if manual else "Modo automático",
                            value=manual,
                            on_change=toggle,
                        ),
                        *columnas,
                    ],
                ),
            ],
        ),
    )
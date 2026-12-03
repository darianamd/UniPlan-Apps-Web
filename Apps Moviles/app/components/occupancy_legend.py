import flet as ft

from app import theme

# Colores de la píldora según el nivel del semáforo
_LEVELS = {
    "baja": {"dot": theme.OCC_LOW, "bg": "#dcfce7", "text": "#166534"},
    "media": {"dot": theme.OCC_MID, "bg": "#fef9c3", "text": "#854d0e"},
    "alta": {"dot": theme.OCC_HIGH, "bg": "#fee2e2", "text": "#991b1b"},
}


def _dot(color: str, size: int = 12) -> ft.Control:
    return ft.Container(width=size, height=size, border_radius=size / 2, bgcolor=color)


def legend() -> ft.Control:
    """Leyenda del semáforo: verde (baja), amarillo (media), rojo (alta)."""
    items = [
        (theme.OCC_LOW, "Verde (baja)"),
        (theme.OCC_MID, "Amarillo (media)"),
        (theme.OCC_HIGH, "Rojo (alta)"),
    ]
    return ft.Row(
        tight=True,
        spacing=18,
        controls=[
            ft.Row(
                tight=True,
                spacing=6,
                controls=[_dot(color), ft.Text(text, size=12, color=theme.TEXT_MUTED)],
            )
            for color, text in items
        ],
    )


def occupancy_pill(percent: int, level: str, manual: bool = False) -> ft.Control:
    """Píldora con el estado general de la biblioteca."""
    style = _LEVELS[level]
    texto = f"Ocupación {level} · manual" if manual else f"Ocupación {level} · {percent}%"
    return ft.Container(
        padding=ft.Padding(16, 8, 16, 8),
        border_radius=999,
        bgcolor=style["bg"],
        content=ft.Row(
            tight=True,
            spacing=8,
            controls=[
                _dot(style["dot"], 10),
                ft.Text(
                    texto,
                    size=13,
                    weight=ft.FontWeight.W_600,
                    color=style["text"],
                ),
            ],
        ),
    )
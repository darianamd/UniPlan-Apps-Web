import flet as ft

from app import theme


def logo_icon(size: int = 12) -> ft.Control:
    """Los 9 cuadros del logo (los verdes forman una L invertida)."""
    pattern = [
        [theme.NAVY, theme.NAVY, theme.NAVY],
        [theme.NAVY, theme.GREEN, theme.NAVY],
        [theme.NAVY, theme.GREEN, theme.GREEN],
    ]
    return ft.Column(
        spacing=3,
        tight=True,
        controls=[
            ft.Row(
                spacing=3,
                tight=True,
                controls=[
                    ft.Container(
                        width=size,
                        height=size,
                        bgcolor=color,
                        border_radius=size / 3,
                    )
                    for color in row
                ],
            )
            for row in pattern
        ],
    )


def brand(size: int = 12, text_size: int = 30) -> ft.Control:
    """Logo completo: los cuadros + el texto UniPlan."""
    return ft.Row(
        spacing=12,
        tight=True,
        alignment=ft.MainAxisAlignment.CENTER,
        vertical_alignment=ft.CrossAxisAlignment.CENTER,
        controls=[
            logo_icon(size),
            ft.Row(
                spacing=0,
                tight=True,
                controls=[
                    ft.Text("Uni", size=text_size, weight=ft.FontWeight.W_800, color=theme.NAVY),
                    ft.Text("Plan", size=text_size, weight=ft.FontWeight.W_800, color=theme.GREEN),
                ],
            ),
        ],
    )
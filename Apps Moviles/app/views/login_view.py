import flet as ft

from app import theme
from app.components.logo import brand
from app.config import APP_SUBTITLE
from app.services.auth_service import AuthService, AuthError
from app.session import Session


def build_login_view(router) -> ft.Control:
    auth = AuthService()

    expediente = ft.TextField(
        width=348,
        label="Correo electrónico",
        hint_text="Ej. jesus@prueba.com",
        prefix_icon=ft.Icons.EMAIL_OUTLINED, # Cambié el icono por uno de correo
        keyboard_type=ft.KeyboardType.EMAIL, # Cambié el tipo de teclado
        border_radius=12,
        color=theme.NAVY,
    )
    password = ft.TextField(
        width=348,
        label="Contraseña",
        hint_text="Tu contraseña",
        prefix_icon=ft.Icons.LOCK_OUTLINE,
        password=True,
        can_reveal_password=True,
        border_radius=12,
        color=theme.NAVY,
    )

    # AQUÍ ESTÁ LA VARIABLE QUE FALTABA (El texto de error)
    error_text = ft.Text("", color="#b91c1c", size=13, weight=ft.FontWeight.W_600)

    def clear_errors(e=None):
        expediente.error_text = None
        password.error_text = None
        error_text.value = "" # Borra el mensaje de error al escribir de nuevo
        router.page.update()

    expediente.on_change = clear_errors
    password.on_change = clear_errors

    def submit(e):
        try:
            user = auth.login(expediente.value or "", password.value or "")
        except AuthError as err:
            field = expediente if err.field == "expediente" else password
            field.error_text = str(err)
            error_text.value = "Correo o contraseña incorrectos" # Mensaje general
            router.page.update()
            return
        
        Session.login(user)
        router.go("map")

    password.on_submit = submit  # presionar Enter también inicia sesión

    # Botón armado con Container para que funcione igual en cualquier versión de Flet
    login_button = ft.Container(
        height=48,
        bgcolor=theme.NAVY,
        border_radius=12,
        alignment=ft.Alignment(0, 0),
        ink=True,
        on_click=submit,
        content=ft.Row(
            tight=True,
            alignment=ft.MainAxisAlignment.CENTER,
            controls=[
                ft.Text("Iniciar sesión", color=theme.WHITE, weight=ft.FontWeight.W_600),
                ft.Icon(ft.Icons.ARROW_FORWARD, color=theme.WHITE, size=18),
            ],
        ),
    )

    card = ft.Container(
        width=420,
        padding=36,
        bgcolor=theme.WHITE,
        border_radius=20,
        shadow=ft.BoxShadow(blur_radius=30, color="#1a000000", offset=ft.Offset(0, 10)),
        content=ft.Column(
            tight=True,
            spacing=18,
            horizontal_alignment=ft.CrossAxisAlignment.CENTER,
            controls=[
                brand(),
                ft.Text("Iniciar sesión", size=26, weight=ft.FontWeight.W_700, color=theme.NAVY),
                ft.Text("Ingresa con tu correo electrónico", color=theme.TEXT_MUTED), # Cambié el subtítulo
                # AQUÍ LE AGREGAMOS EL error_text A LA COLUMNA
                ft.Column(spacing=14, controls=[expediente, password, error_text], width=348),
                ft.Container(content=login_button, width=348),
                ft.Text(
                    f"UniPlan · {APP_SUBTITLE}",
                    size=11,
                    color=theme.TEXT_MUTED,
                    text_align=ft.TextAlign.CENTER,
                ),
            ],
        ),
    )

    return ft.Container(content=card, alignment=ft.Alignment(0, 0), expand=True)
import flet as ft
from datetime import datetime
from app import theme
from app.components.app_header import build_header
from app.services.admin_service import AdminService

def build_history_view(router) -> ft.Control:
    service = AdminService()
    reservas = service.listar_todas_reservas()
    print("DEBUG RESERVAS:", reservas)

    # Creamos las filas de la tabla
    filas = []
    for r in reservas:
        # Formateamos la fecha para que se vea bonita (DD/MM/YYYY)
        fecha_obj = datetime.strptime(r['fecha'].split('T')[0], '%Y-%m-%d')
        fecha_bonita = fecha_obj.strftime('%d/%m/%Y')
        
        # Formateamos las horas (quitamos los segundos)
        inicio = r['hora_inicio'][:5]
        fin = r['hora_fin'][:5]

        filas.append(
            ft.DataRow(
                cells=[
                    ft.DataCell(ft.Text(str(r['id']))),
                    ft.DataCell(ft.Text(r['nombre_usuario'], weight=ft.FontWeight.W_600)),
                    ft.DataCell(ft.Text(r['nombre_sala'])),
                    ft.DataCell(ft.Text(fecha_bonita)),
                    ft.DataCell(ft.Text(f"{inicio} - {fin}")),
                    ft.DataCell(
                        ft.Text(
                            r['estado'].capitalize(), 
                            color="#0f766e" if r['estado'] == 'activa' else "#b91c1c"
                        )
                    ),
                ]
            )
        )

    # Creamos la tabla con los colores de tu paleta
    tabla = ft.DataTable(
        columns=[
            ft.DataColumn(ft.Text("ID", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
            ft.DataColumn(ft.Text("Estudiante", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
            ft.DataColumn(ft.Text("Sala", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
            ft.DataColumn(ft.Text("Fecha", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
            ft.DataColumn(ft.Text("Horario", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
            ft.DataColumn(ft.Text("Estado", weight=ft.FontWeight.BOLD, color=theme.WHITE)),
        ],
        rows=filas,
        border=ft.Border.all(1, "#e5e7eb"),
        border_radius=10,
        heading_row_color=theme.NAVY, # Encabezado en azul marino
        heading_row_height=50,
        data_row_min_height=50,
        horizontal_margin=12,
        # AQUÍ LE DECIMOS QUE EL TEXTO SEA AZUL MARINO (En lugar de gris claro)
        heading_text_style=ft.TextStyle(color=theme.WHITE, size=13),
        data_text_style=ft.TextStyle(color=theme.NAVY, size=14, weight=ft.FontWeight.W_600),
    )

    # Contenedor con scroll por si hay muchas reservas
    tabla_container = ft.Container(
        content=ft.Column([tabla], scroll=ft.ScrollMode.AUTO),
        padding=20,
        bgcolor=theme.WHITE,
        border_radius=20,
        border=ft.Border.all(1, "#e5e7eb"),
        expand=True,
    )

    body = ft.Column(
        expand=True,
        spacing=24,
        controls=[
            ft.Text("Historial de Reservas", size=28, weight=ft.FontWeight.W_800, color=theme.NAVY),
            ft.Text("Todas las reservas realizadas por los estudiantes", color=theme.TEXT_MUTED),
            tabla_container,
        ],
    )

    return ft.Column(
        expand=True,
        spacing=0,
        controls=[
            build_header(router, "history"),
            ft.Container(padding=ft.Padding(32, 24, 32, 24), expand=True, content=body)
        ],
    )
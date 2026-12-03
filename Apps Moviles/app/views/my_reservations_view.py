import calendar
from datetime import date

import flet as ft

from app import theme
from app.components.app_header import build_header
from app.components.dialogs import close_dialog, open_dialog
from app.config import HORA_APERTURA, HORA_CIERRE
from app.services.map_service import MapService
from app.services.reservation_service import ReservationError, ReservationService
from app.session import Session

MESES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]


def _chip(text, selected=False, on_click=None, disabled=False) -> ft.Control:
    return ft.Container(
        padding=ft.Padding(14, 8, 14, 8),
        border_radius=999,
        bgcolor=theme.NAVY if selected else theme.WHITE,
        border=ft.Border.all(1, theme.NAVY if selected else "#d1d5db"),
        opacity=0.35 if disabled else 1,
        ink=not disabled,
        on_click=None if disabled else on_click,
        content=ft.Text(
            text,
            size=13,
            weight=ft.FontWeight.W_600,
            color=theme.WHITE if selected else theme.NAVY,
        ),
    )


def _step_title(text: str) -> ft.Control:
    return ft.Text(text, size=13, weight=ft.FontWeight.W_700, color=theme.NAVY)


def build_my_reservations_view(router) -> ft.Control:
    page = router.page
    reservas = ReservationService()
    rooms = MapService().list_rooms()
    rooms_by_id = {r.id: r for r in rooms}
    user = Session.current_user

    hoy = date.today()
    state = {
        "tab": "Activa",
        "sala": Session.get_room_to_reserve() or (rooms[0].id if rooms else None),
        "mes": date(hoy.year, hoy.month, 1),
        "fecha": None,
        "inicio": None,   # hora entera, por ejemplo 10
        "fin": None,
    }

    # Controles que se vuelven a llenar cada vez que cambia algo
    tabs_row = ft.Row(spacing=8)
    list_col = ft.Column(spacing=12)
    rooms_row = ft.Row(wrap=True, spacing=8, run_spacing=8)
    month_label = ft.Text("", size=15, weight=ft.FontWeight.W_700, color=theme.NAVY)
    cal_col = ft.Column(spacing=4)
    start_row = ft.Row(wrap=True, spacing=8, run_spacing=8)
    end_row = ft.Row(wrap=True, spacing=8, run_spacing=8)
    summary = ft.Text("", size=13, color=theme.NAVY, weight=ft.FontWeight.W_600)
    message = ft.Text("", size=13)

    def hhmm(h: int) -> str:
        return f"{h:02d}:00"

    # ---------- Cancelar reserva (US06) ----------
    def ask_cancel(r):
        sala = rooms_by_id.get(r.sala_id)
        nombre = sala.nombre if sala else "la sala"
        dia = date.fromisoformat(r.fecha).strftime("%d/%m/%Y")

        def no(e):
            close_dialog(page, dlg)

        def si(e):
            close_dialog(page, dlg)
            try:
                reservas.cancel(r.id, user.id)
                message.value = "Reserva cancelada"
                message.color = "#0f766e"
            except ReservationError as err:
                message.value = str(err)
                message.color = "#b91c1c"
            render_list()
            page.update()

        dlg = ft.AlertDialog(
            bgcolor=theme.WHITE,  
            title=ft.Text("¿Cancelar reserva?", weight=ft.FontWeight.W_800, color=theme.NAVY),
            content=ft.Text(f"{nombre} · {dia} · {r.inicio} a {r.fin}"),
            actions=[
                ft.TextButton("No", on_click=no),
                ft.TextButton("Sí, cancelar", on_click=si),
            ],
        )
        open_dialog(page, dlg)

    # ---------- Lista de reservas (US05) ----------
    def reservation_card(r) -> ft.Control:
        sala = rooms_by_id.get(r.sala_id)
        activa = r.estado == "Activa"
        dia = date.fromisoformat(r.fecha).strftime("%d/%m/%Y")

        chip = ft.Container(
            padding=ft.Padding(12, 4, 12, 4),
            border_radius=999,
            bgcolor="#dcf5ee" if activa else "#f3f4f6",
            content=ft.Text(
                r.estado,
                size=12,
                weight=ft.FontWeight.W_600,
                color="#0f766e" if activa else "#6b7280",
            ),
        )

        right = [chip]
        if activa:
            right.append(
                ft.Container(
                    padding=ft.Padding(14, 6, 14, 6),
                    border_radius=10,
                    border=ft.Border.all(1, "#b91c1c"),
                    ink=True,
                    on_click=lambda e, r=r: ask_cancel(r),
                    content=ft.Text(
                        "Cancelar",
                        size=12,
                        weight=ft.FontWeight.W_600,
                        color="#b91c1c",
                    ),
                )
            )

        return ft.Container(
            padding=16,
            bgcolor=theme.WHITE,
            border_radius=14,
            border=ft.Border.all(1, "#e5e7eb"),
            content=ft.Row(
                alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
                vertical_alignment=ft.CrossAxisAlignment.CENTER,
                controls=[
                    ft.Row(
                        spacing=14,
                        controls=[
                            ft.Icon(ft.Icons.MEETING_ROOM_OUTLINED, size=32, color=theme.NAVY),
                            ft.Column(
                                tight=True,
                                spacing=2,
                                controls=[
                                    ft.Text(
                                        sala.nombre if sala else "Sala",
                                        size=16,
                                        weight=ft.FontWeight.W_700,
                                        color=theme.NAVY,
                                    ),
                                    ft.Text(
                                        f"{dia} · {r.inicio} a {r.fin}",
                                        size=13,
                                        color=theme.TEXT_MUTED,
                                    ),
                                ],
                            ),
                        ],
                    ),
                    ft.Row(tight=True, spacing=12, controls=right),
                ],
            ),
        )

    def set_tab(tab: str):
        state["tab"] = tab
        render_list()
        page.update()

    def tab_button(label: str, tab: str) -> ft.Control:
        selected = state["tab"] == tab
        return ft.Container(
            padding=ft.Padding(16, 8, 16, 8),
            border_radius=999,
            bgcolor="#e3f5f0" if selected else None,
            ink=True,
            on_click=lambda e: set_tab(tab),
            content=ft.Text(
                label,
                weight=ft.FontWeight.W_700 if selected else ft.FontWeight.W_500,
                color=theme.NAVY,
            ),
        )

    def render_list():
        activas = reservas.list_by_user(user.id, "Activa")
        canceladas = reservas.list_by_user(user.id, "Cancelada")
        tabs_row.controls = [
            tab_button(f"Activas ({len(activas)})", "Activa"),
            tab_button(f"Canceladas ({len(canceladas)})", "Cancelada"),
        ]
        shown = activas if state["tab"] == "Activa" else canceladas
        shown = sorted(shown, key=lambda r: (r.fecha, r.inicio))
        if shown:
            list_col.controls = [reservation_card(r) for r in shown]
        else:
            texto = (
                "No tienes reservas activas." if state["tab"] == "Activa"
                else "No tienes reservas canceladas."
            )
            list_col.controls = [ft.Text(texto, color=theme.TEXT_MUTED)]

    # ---------- Paso 1: sala ----------
    def pick_room(sala_id: int):
        state["sala"] = sala_id
        message.value = ""
        render_rooms()
        render_summary()
        page.update()

    def render_rooms():
        rooms_row.controls = [
            _chip(r.nombre, state["sala"] == r.id, lambda e, rid=r.id: pick_room(rid))
            for r in rooms
        ]

    # ---------- Paso 2: fecha ----------
    def pick_date(dia: date):
        state["fecha"] = dia
        message.value = ""
        render_calendar()
        render_summary()
        page.update()

    def shift_month(delta: int):
        m = state["mes"]
        idx = m.year * 12 + (m.month - 1) + delta
        state["mes"] = date(idx // 12, idx % 12 + 1, 1)
        render_calendar()
        page.update()

    def render_calendar():
        y, m = state["mes"].year, state["mes"].month
        month_label.value = f"{MESES[m - 1]} {y}"

        header = ft.Row(
            spacing=4,
            controls=[
                ft.Container(
                    width=38,
                    alignment=ft.Alignment(0, 0),
                    content=ft.Text(d, size=12, color=theme.TEXT_MUTED),
                )
                for d in ["L", "M", "M", "J", "V", "S", "D"]
            ],
        )

        def day_cell(d: int) -> ft.Control:
            if d == 0:
                return ft.Container(width=38, height=38)
            dia = date(y, m, d)
            past = dia < hoy
            selected = state["fecha"] == dia
            return ft.Container(
                width=38,
                height=38,
                border_radius=19,
                alignment=ft.Alignment(0, 0),
                bgcolor=theme.NAVY if selected else None,
                opacity=0.35 if past else 1,
                ink=not past,
                on_click=None if past else (lambda e, dia=dia: pick_date(dia)),
                content=ft.Text(
                    str(d),
                    size=13,
                    color=theme.WHITE if selected else theme.NAVY,
                ),
            )

        weeks = [
            ft.Row(spacing=4, controls=[day_cell(d) for d in week])
            for week in calendar.monthcalendar(y, m)
        ]
        cal_col.controls = [header, *weeks]

    # ---------- Paso 3: horario ----------
    def pick_start(h: int):
        state["inicio"] = h
        if state["fin"] is not None and state["fin"] <= h:
            state["fin"] = None
        message.value = ""
        render_times()
        render_summary()
        page.update()

    def pick_end(h: int):
        state["fin"] = h
        message.value = ""
        render_times()
        render_summary()
        page.update()

    def render_times():
        start_row.controls = [
            _chip(hhmm(h), state["inicio"] == h, lambda e, h=h: pick_start(h))
            for h in range(HORA_APERTURA, HORA_CIERRE)
        ]
        ini = state["inicio"]
        end_row.controls = [
            _chip(
                hhmm(h),
                state["fin"] == h,
                lambda e, h=h: pick_end(h),
                disabled=ini is None or h <= ini,
            )
            for h in range(HORA_APERTURA + 1, HORA_CIERRE + 1)
        ]

    # ---------- Resumen y confirmar (US04) ----------
    def render_summary():
        sala = rooms_by_id.get(state["sala"])
        if sala and state["fecha"] and state["inicio"] is not None and state["fin"] is not None:
            summary.value = (
                f"{sala.nombre} · {state['fecha'].strftime('%d/%m/%Y')} · "
                f"{hhmm(state['inicio'])} a {hhmm(state['fin'])}"
            )
        else:
            summary.value = "Elige sala, fecha, hora de inicio y hora de fin"

    def confirm(e):
        if not (state["fecha"] and state["inicio"] is not None and state["fin"] is not None):
            message.value = "Completa la fecha y el horario"
            message.color = "#b91c1c"
            page.update()
            return
        try:
            reservas.create(
                sala_id=state["sala"],
                usuario_id=user.id,
                fecha=state["fecha"].isoformat(),
                inicio=hhmm(state["inicio"]),
                fin=hhmm(state["fin"]),
            )
        except ReservationError as err:
            message.value = str(err)
            message.color = "#b91c1c"
            page.update()
            return

        state["fecha"] = None
        state["inicio"] = None
        state["fin"] = None
        message.value = "Reserva confirmada"
        message.color = "#0f766e"
        state["tab"] = "Activa"
        render_list()
        render_calendar()
        render_times()
        render_summary()
        page.update()

    # Primer dibujo (sin page.update: la pantalla todavía no está agregada)
    render_list()
    render_rooms()
    render_calendar()
    render_times()
    render_summary()

    left = ft.Column(
        expand=True,
        spacing=14,
        controls=[
            ft.Text("Mis reservas", size=28, weight=ft.FontWeight.W_800, color=theme.NAVY),
            ft.Text("Administra tus reservas de salas de estudio", color=theme.TEXT_MUTED),
            tabs_row,
            list_col,
        ],
    )

    confirm_button = ft.Container(
        height=46,
        border_radius=12,
        bgcolor=theme.NAVY,
        alignment=ft.Alignment(0, 0),
        ink=True,
        on_click=confirm,
        content=ft.Text("Confirmar reserva", color=theme.WHITE, weight=ft.FontWeight.W_700),
    )

    panel = ft.Container(
        width=440,
        padding=24,
        bgcolor=theme.WHITE,
        border_radius=20,
        border=ft.Border.all(1, "#e5e7eb"),
        content=ft.Column(
            spacing=14,
            controls=[
                ft.Text("Nueva reserva", size=20, weight=ft.FontWeight.W_800, color=theme.NAVY),
                _step_title("Paso 1: Sala"),
                rooms_row,
                _step_title("Paso 2: Fecha"),
                ft.Row(
                    alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
                    vertical_alignment=ft.CrossAxisAlignment.CENTER,
                    controls=[
                        ft.Container(
                            ink=True,
                            border_radius=8,
                            padding=6,
                            on_click=lambda e: shift_month(-1),
                            content=ft.Icon(ft.Icons.CHEVRON_LEFT, color=theme.NAVY),
                        ),
                        month_label,
                        ft.Container(
                            ink=True,
                            border_radius=8,
                            padding=6,
                            on_click=lambda e: shift_month(1),
                            content=ft.Icon(ft.Icons.CHEVRON_RIGHT, color=theme.NAVY),
                        ),
                    ],
                ),
                cal_col,
                _step_title("Paso 3: Horario"),
                ft.Text("Hora de inicio", size=12, color=theme.TEXT_MUTED),
                start_row,
                ft.Text("Hora de fin", size=12, color=theme.TEXT_MUTED),
                end_row,
                ft.Divider(),
                summary,
                confirm_button,
                message,
                ft.Text(
                    "Si el horario se traslapa con otra reserva, no se podrá confirmar",
                    size=11,
                    color=theme.TEXT_MUTED,
                ),
            ],
        ),
    )

    body = ft.Column(
        expand=True,
        scroll=ft.ScrollMode.AUTO,
        controls=[
            ft.Container(
                padding=ft.Padding(32, 24, 32, 24),
                content=ft.Row(
                    spacing=24,
                    vertical_alignment=ft.CrossAxisAlignment.START,
                    controls=[left, panel],
                ),
            )
        ],
    )

    return ft.Column(
        expand=True,
        spacing=0,
        controls=[build_header(router, "reservations"), body],
    )
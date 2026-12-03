import flet as ft


def open_dialog(page: ft.Page, dlg: ft.AlertDialog) -> None:
    """Abre una ventanita. Funciona en versiones nuevas y viejas de Flet."""
    if hasattr(page, "show_dialog"):
        page.show_dialog(dlg)
    else:
        page.overlay.append(dlg)
        dlg.open = True
        page.update()


def close_dialog(page: ft.Page, dlg: ft.AlertDialog) -> None:
    if hasattr(page, "pop_dialog"):
        page.pop_dialog()
    else:
        dlg.open = False
        page.update()
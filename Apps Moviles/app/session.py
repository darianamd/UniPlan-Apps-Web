from app.models.user import User

class Session:
    """Guarda quién inició sesión. Se usa desde cualquier parte de la app."""
    
    current_user: User | None = None
    _token: str = ""
    _room_to_reserve: int | None = None

    @classmethod
    def login(cls, user: User) -> None:
        cls.current_user = user

    @classmethod
    def logout(cls) -> None:
        cls.current_user = None

    @classmethod
    def is_logged(cls) -> bool:
        return cls.current_user is not None

    @classmethod
    def role(cls) -> str | None:
        return cls.current_user.rol if cls.current_user else None

    @classmethod
    def set_token(cls, token: str) -> None:
        cls._token = token

    @classmethod
    def get_token(cls) -> str:
        return cls._token

    @classmethod
    def set_room_to_reserve(cls, room_id: int) -> None:
        cls._room_to_reserve = room_id

    @classmethod
    def get_room_to_reserve(cls) -> int | None:
        return cls._room_to_reserve
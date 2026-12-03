import requests
from app.session import Session
from app.models.user import User

class AuthError(Exception):
    """Error de inicio de sesión. 'field' indica qué campo marcar en rojo."""
    def __init__(self, message: str, field: str = "password"):
        super().__init__(message)
        self.field = field

class AuthService:
    def __init__(self):
        # La URL de el backend en Node.js
        self.api_url = "http://localhost:3000/api/auth/login" 

    def login(self, correo: str, password: str) -> User:
        correo = correo.strip()

        if not correo:
            raise AuthError("Ingresa tu correo (expediente)", "expediente")
        if not password:
            raise AuthError("Ingresa tu contraseña", "password")

        try:
            # Hacemos la petición a tu backend
            response = requests.post(self.api_url, json={
                "correo": correo,
                "password": password
            })

            if response.status_code == 401:
                raise AuthError("Correo o contraseña incorrectos", "password")
            
            if response.status_code != 200:
                raise AuthError("Error en el servidor", "expediente")

            # Extraemos los datos del usuario de la respuesta
            data = response.json()
            
            Session.set_token(data['token'])   
            
            # Creamos el usuario con los datos de la API
            user_data = data['usuario']
            return User(
                id=user_data['id'],
                expediente=correo, # Usamos el correo como expediente
                nombre=user_data['nombre'],
                password=password, # Sesión local
                rol=user_data['rol']
            )

        except requests.exceptions.ConnectionError:
            raise AuthError("No hay conexión con el servidor", "expediente")
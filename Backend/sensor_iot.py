import requests
import time
import random

# Dirección del endpoint de la API para enviar los datos del sensor IoT
URL = "http://localhost:3000/api/admin/iot/sensor"

print("📡 Iniciando Simulador de Sensor IoT...")
print("Presiona Ctrl+C para detenerlo.\n")

while True:
    # Simulamos que entran o salen personas (un número al azar entre 10 y 90)
    personas = random.randint(10, 90)
    
    datos = {
        "personas_detectadas": personas
    }

    try:
        respuesta = requests.post(URL, json=datos)
        if respuesta.status_code == 201:
            estado = respuesta.json().get('estado_calculado')
            print(f"✅ Enviado: {personas} personas | Semáforo: {estado.upper()}")
        else:
            print(f"⚠️ Error del servidor: {respuesta.status_code}")
    except Exception as e:
        print("❌ No se pudo conectar al servidor. ¿Está encendido Node.js?")

    # Esperamos 5 segundos antes de enviar la siguiente lectura
    time.sleep(5)
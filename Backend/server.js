// server.js
const express = require('express'); // "Trae la herramienta Express". framework que nos ayuda a crear el servidor.
const db = require('./db'); // Conexión a la base de datos MySQL (archivo db.js)

const app = express(); // Crea una instancia de Express, que es nuestro servidor web
app.use(express.json()); // Traductor. Middleware para que Express pueda entender JSON en las solicitudes entrantes

const cors = require('cors');
app.use(cors()); // Permite que el frontend (que corre en otro puerto) pueda hablar con el backend sin problemas de CORS

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes); // Rutas de autenticación (registro y login)

const salasRoutes = require('./routes/salas');
app.use('/api/salas', salasRoutes); // Rutas para manejar las salas (CRUD de salas)

const reservasRoutes = require('./routes/reservas');
app.use('/api/reservas', reservasRoutes); // Rutas para manejar las reservas (crear, ver mis reservas, cancelar)

const adminRoutes = require('./routes/admin');
app.use('/api/admin', adminRoutes); // Rutas para manejar las estadísticas y el semáforo IoT (solo accesibles por Admin)

// Ruta de salud del servidor y la base de datos
app.get('/api/health', async (req, res) => {
  try {
    // Consulta simple a la base de datos para verificar que está funcionando
    const [rows] = await db.query('SELECT 1 + 1 AS result');
    res.json({ 
      status: 'OK', 
      message: '¡El servidor y la base de datos están funcionando!' 
    });
  } catch (error) {
    res.status(500).json({ status: 'ERROR', message: 'Algo falló', error: error.message });
  }
});

const { verificarToken, soloAdmin } = require('./middleware/authMiddleware');

// Ruta de prueba: Solo entra si tienes Token (cualquier rol)
app.get('/api/perfil', verificarToken, (req, res) => {
  res.json({ message: 'Bienvenido a tu perfil', datos: req.usuario });
});

// Ruta de prueba: Solo entra si eres Admin
app.get('/api/admin/dashboard', verificarToken, soloAdmin, (req, res) => {
  res.json({ message: 'Bienvenido al panel de administrador' });
});

// Encendemos el servidor en el puerto 3000
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor encendido en http://localhost:${PORT}`);
});
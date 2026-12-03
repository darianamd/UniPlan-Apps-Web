// backend/db.js
const mysql = require('mysql2');
require('dotenv').config(); // Para leer las variables de entorno

// Conexión a la base de datos MySQL usando un pool de conexiones
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',      // Tu usuario de MySQL
  password: process.env.DB_PASSWORD || '123456',  // Tu contraseña de MySQL
  database: process.env.DB_NAME || 'uniplan',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Convertimos a promesas para usar async/await en tus rutas
const db = pool.promise();

// Probar la conexión
db.query('SELECT 1')
  .then(() => console.log('Conectado a la base de datos MySQL (uniplan)'))
  .catch(err => console.error('Error de conexión a MySQL:', err));

module.exports = db;
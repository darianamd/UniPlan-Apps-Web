const express = require('express');
const router = express.Router();// Para crear rutas de autenticación (registro y login)
const bcrypt = require('bcrypt'); // Para encriptar contraseñas
const jwt = require('jsonwebtoken');// Para generar tokens de autenticación
const db = require('../db'); // Conexión a la base de datos MySQL

// Clave secreta para el token (en un proyecto real, esto va en el .env)
const JWT_SECRET = 'mi_clave_super_secreta_de_uniplan';

// 1. RUTA DE REGISTRO (POST /api/auth/register)
router.post('/register', async (req, res) => {
  try {
    const { nombre, correo, password } = req.body;

    // Validación básica
    if (!nombre || !correo || !password) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }

    // Encriptar la contraseña
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Guardar en la base de datos
    const [result] = await db.query(
      'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES (?, ?, ?, "cliente")',
      [nombre, correo, password_hash]
    );

    res.status(201).json({ message: 'Usuario registrado con éxito', id: result.insertId });
  } catch (error) {
    console.error(error);
    // Si el correo ya existe, MySQL lanzará un error
    res.status(500).json({ error: 'Error al registrar usuario (quizás el correo ya existe)' });
  }
});

// 2. RUTA DE LOGIN (POST /api/auth/login)
router.post('/login', async (req, res) => {
  try {
    const { correo, password } = req.body;

    // Buscar al usuario por correo
    const [rows] = await db.query('SELECT * FROM usuarios WHERE correo = ?', [correo]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario = rows[0];

    // Comparar la contraseña enviada con la encriptada
    const passwordValida = await bcrypt.compare(password, usuario.password_hash);
    
    if (!passwordValida) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Generar el Token JWT (válido por 2 horas)
    const token = jwt.sign(
      { id: usuario.id, rol: usuario.rol }, 
      JWT_SECRET, 
      { expiresIn: '2h' }
    );

    res.json({ 
      message: 'Login exitoso', 
      token: token,
      usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

module.exports = router;
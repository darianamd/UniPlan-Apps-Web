const express = require('express');
const router = express.Router();
const db = require('../db');
const { verificarToken } = require('../middleware/authMiddleware');

// 1. CREAR UNA RESERVA
router.post('/', verificarToken, async (req, res) => {
  try {
    const { sala_id, fecha, hora_inicio, hora_fin } = req.body;
    const usuario_id = req.usuario.id;

    // Validar que los datos no vengan vacíos
    if (!sala_id || !fecha || !hora_inicio || !hora_fin) {
      return res.status(400).json({ error: 'Faltan datos obligatorios' });
    }

    // Validar que la fecha no sea en el pasado
    // Fecha LOCAL (toISOString usa UTC y en México, después de las 18:00, ya es "mañana")
    const hoy = new Date();
    const fechaActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    if (fecha < fechaActual) {
      return res.status(400).json({ error: 'No puedes reservar en fechas pasadas' });
    }

    // Validar que la hora de fin sea mayor a la de inicio
    if (hora_inicio >= hora_fin) {
      return res.status(400).json({ error: 'La hora de fin debe ser mayor a la de inicio' });
    }

    // Validar que no haya choque de horarios (esto lo hace la base de datos con los triggers que ya pusiste en el .sql)
    const [result] = await db.query(
      'INSERT INTO reservas (usuario_id, sala_id, fecha, hora_inicio, hora_fin) VALUES (?, ?, ?, ?, ?)',
      [usuario_id, sala_id, fecha, hora_inicio, hora_fin]
    );

    res.status(201).json({ message: 'Reserva creada con éxito', id: result.insertId });
  } catch (error) {
    // El trigger de la base de datos rebotará si hay choque de horarios
    if (error.message.includes('Conflicto de horario')) {
      return res.status(400).json({ error: 'La sala ya está reservada en ese horario' });
    }
    res.status(500).json({ error: 'Error al crear la reserva' });
  }
});

// 2. VER MIS RESERVAS (Solo las del usuario logueado)
router.get('/mis-reservas', verificarToken, async (req, res) => {
  try {
    const [reservas] = await db.query(
      'SELECT * FROM reservas WHERE usuario_id = ?', 
      [req.usuario.id]
    );
    res.json(reservas);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las reservas' });
  }
});

// 3. CANCELAR UNA RESERVA
router.put('/:id/cancelar', verificarToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Solo puede cancelarla si es el dueño de la reserva
    const [result] = await db.query(
      'UPDATE reservas SET estado = "cancelada" WHERE id = ? AND usuario_id = ? AND estado = "activa"',
      [id, req.usuario.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Reserva no encontrada o ya estaba cancelada' });
    }

    res.json({ message: 'Reserva cancelada correctamente' });
  } catch (error) {
    res.status(500).json({ error: 'Error al cancelar' });
  }
});

module.exports = router;
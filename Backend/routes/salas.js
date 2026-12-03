const express = require('express');
const router = express.Router();
const db = require('../db');
const { verificarToken, soloAdmin } = require('../middleware/authMiddleware');

// 1. LISTAR SALAS (Cualquier persona con token puede verlas)
router.get('/', verificarToken, async (req, res) => {
  try {
    const [salas] = await db.query('SELECT * FROM salas');
    res.json(salas);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener las salas' });
  }
});

// 2. CREAR SALA (Solo el Admin)
router.post('/', verificarToken, soloAdmin, async (req, res) => {
  try {
    const { nombre, tipo, capacidad, ubicacion } = req.body;

    if (!nombre || !tipo) {
      return res.status(400).json({ error: 'El nombre y el tipo son obligatorios' });
    }

    const [result] = await db.query(
      'INSERT INTO salas (nombre, tipo, capacidad, ubicacion) VALUES (?, ?, ?, ?)',
      [nombre, tipo, capacidad || 1, ubicacion || 'Sin ubicación']
    );

    res.status(201).json({ message: 'Sala creada', id: result.insertId });
  } catch (error) {
    res.status(500).json({ error: 'Error al crear la sala (quizás el nombre ya existe)' });
  }
});

// 3. ACTUALIZAR SALA (Solo el Admin)
router.put('/:id', verificarToken, soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, capacidad, ubicacion } = req.body;

    const [result] = await db.query(
      'UPDATE salas SET nombre = ?, capacidad = ?, ubicacion = ? WHERE id = ?',
      [nombre, capacidad, ubicacion, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Sala no encontrada' });
    }

    res.json({ message: 'Sala actualizada correctamente' });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar' });
  }
});

// 4. BORRAR SALA (Solo el Admin)
router.delete('/:id', verificarToken, soloAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query('DELETE FROM salas WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Sala no encontrada' });
    }

    res.json({ message: 'Sala eliminada correctamente' });
  } catch (error) {
    res.status(500).json({ error: 'No se puede borrar. Puede que tenga reservas activas.' });
  }
});

module.exports = router;
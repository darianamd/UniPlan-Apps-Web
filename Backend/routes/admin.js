const express = require('express');
const router = express.Router();
const db = require('../db');
const { verificarToken, soloAdmin } = require('../middleware/authMiddleware');

// 1. ESTADÍSTICAS DEL ADMIN (Para la tabla y gráfica)
router.get('/estadisticas', verificarToken, soloAdmin, async (req, res) => {
  try {
    // Cuántas reservas hay por sala
    const [reservasPorSala] = await db.query(`
      SELECT s.nombre, COUNT(r.id) as total_reservas 
      FROM salas s 
      LEFT JOIN reservas r ON s.id = r.sala_id 
      GROUP BY s.id
    `);

    // Cuántos usuarios hay registrados
    const [totalUsuarios] = await db.query('SELECT COUNT(*) as total FROM usuarios');

    res.json({
      reservas_por_sala: reservasPorSala,
      total_usuarios: totalUsuarios[0].total
    });
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener estadísticas' });
  }
});

// 2. EL SEMÁFORO (Ruta que consultan los estudiantes)
router.get('/semaforo', verificarToken, async (req, res) => {
  try {
    // Usamos la VISTA que ya creaste en tu archivo .sql
    const [estado] = await db.query('SELECT * FROM v_estado_biblioteca');
    res.json(estado[0]); 
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener el estado de la biblioteca' });
  }
});

// 3. EL SENSOR IOT SIMULADO (Ruta que recibe las lecturas de personas)
router.post('/iot/sensor', async (req, res) => {
  try {
    const { personas_detectadas } = req.body;
    
    // Calculamos el color basado en la lectura (regla del semáforo)
    // Si hay más de 75 personas (de 100 de capacidad), es rojo
    let estado = 'verde';
    if (personas_detectadas > 75) estado = 'rojo';
    else if (personas_detectadas >= 40) estado = 'amarillo';

    // Guardamos la lectura en la base de datos
    await db.query(
      'INSERT INTO lecturas_sensor (personas_detectadas, estado_calculado) VALUES (?, ?)',
      [personas_detectadas, estado]
    );

    res.status(201).json({ message: 'Lectura IoT registrada', estado_calculado: estado });
  } catch (error) {
    res.status(500).json({ error: 'Error al registrar la lectura IoT' });
  }
});

// 4. CAMBIAR EL SEMÁFORO MANUALMENTE (Solo el Admin)
router.put('/semaforo/manual', verificarToken, soloAdmin, async (req, res) => {
  try {
    const { estado } = req.body; // El admin manda 'verde', 'amarillo' o 'rojo'

    if (!['verde', 'amarillo', 'rojo'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido. Debe ser verde, amarillo o rojo.' });
    }

    // Cambiamos el modo a 'manual' y guardamos el color
    await db.query(
      'UPDATE estado_biblioteca SET modo = "manual", estado_manual = ?, actualizado_por = ? WHERE id = 1',
      [estado, req.usuario.id]
    );

    res.json({ message: `El semáforo ahora está en modo MANUAL y se puso en color: ${estado}` });
  } catch (error) {
    res.status(500).json({ error: 'Error al cambiar el semáforo' });
  }
});

// 5. VOLVER AL MODO AUTOMÁTICO (Para que el IoT vuelva a tomar el control)
router.put('/semaforo/automatico', verificarToken, soloAdmin, async (req, res) => {
  try {
    await db.query('UPDATE estado_biblioteca SET modo = "automatico", estado_manual = NULL WHERE id = 1');
    res.json({ message: 'El semáforo volvió al modo AUTOMÁTICO (IoT)' });
  } catch (error) {
    res.status(500).json({ error: 'Error al cambiar a modo automático' });
  }
});
// 6. VER TODAS LAS RESERVAS (Solo el Admin)
router.get('/reservas', verificarToken, soloAdmin, async (req, res) => {
  try {
    // Hacemos un JOIN para traer el nombre del usuario y el nombre de la sala
    const [reservas] = await db.query(`
      SELECT r.id, r.fecha, r.hora_inicio, r.hora_fin, r.estado,
             u.nombre AS nombre_usuario, u.correo AS correo_usuario,
             s.nombre AS nombre_sala
      FROM reservas r
      JOIN usuarios u ON r.usuario_id = u.id
      JOIN salas s ON r.sala_id = s.id
      ORDER BY r.fecha DESC, r.hora_inicio DESC
    `);
    
    res.json(reservas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el historial de reservas' });
  }
});
module.exports = router;

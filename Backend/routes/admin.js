const express = require('express');
const router = express.Router();
const db = require('../db');
const { verificarToken, soloAdmin } = require('../middleware/authMiddleware');

// ---------- Lógica única del semáforo ----------
const CAPACIDAD_BIBLIOTECA = 100;
const SENSOR_TIMEOUT_MS = 5 * 60 * 1000; // sin lecturas en 5 min = sensor inactivo
let ultimaLectura = null;                // última lectura recibida desde que arrancó el servidor

async function obtenerSemaforo() {
  const [rows] = await db.query('SELECT modo, estado_manual FROM estado_biblioteca WHERE id = 1');
  const config = rows[0] || { modo: 'automatico', estado_manual: null };

  const activo = !!ultimaLectura && Date.now() - ultimaLectura.momento < SENSOR_TIMEOUT_MS;
  const pctSensor = activo
    ? Math.min(100, Math.round((ultimaLectura.personas / CAPACIDAD_BIBLIOTECA) * 100))
    : null;
  const manual = config.modo === 'manual';

  return {
    modo: manual ? 'manual' : 'automatico',
    nivel: manual ? config.estado_manual : (activo ? ultimaLectura.estado : null),
    porcentaje: manual ? null : pctSensor,
    porcentaje_sensor: pctSensor,
    sensor_activo: activo
  };
}

// 1. ESTADÍSTICAS DEL ADMIN (Para las cajitas, tabla y gráfica)
router.get('/estadisticas', verificarToken, soloAdmin, async (req, res) => {
  try {
    // Cajita 1 y 3: Reservas activas, salas totales y salas con reservas activas
    const [reservasActivas] = await db.query(
      "SELECT COUNT(*) as total FROM reservas WHERE estado = 'activa'"
    );
    const [totalSalas] = await db.query(
      "SELECT COUNT(*) as total FROM salas WHERE tipo = 'sala_privada'"
    );
    const [salasOcupadas] = await db.query(
      "SELECT COUNT(DISTINCT sala_id) as total FROM reservas WHERE estado = 'activa' AND fecha = CURDATE()"
    );

    // Cajita 2 y 4: Estado del semáforo
    const semaforo = await obtenerSemaforo();

    // Datos extra para la tabla y gráfica que ya tenías
    const [reservasPorSala] = await db.query(`
      SELECT s.nombre, COUNT(r.id) as total_reservas 
      FROM salas s 
      LEFT JOIN reservas r ON s.id = r.sala_id 
      GROUP BY s.id
    `);
    const [totalUsuarios] = await db.query('SELECT COUNT(*) as total FROM usuarios');

    res.json({
      // Datos para las cajitas
      ocupacion_actual: semaforo.porcentaje_sensor, // null si el sensor no está activo
      reservas_activas: reservasActivas[0].total,
      salas_libres: totalSalas[0].total - salasOcupadas[0].total,
      total_salas: totalSalas[0].total,
      modo_semaforo: semaforo.modo,
      
      // Datos para la tabla y gráfica
      reservas_por_sala: reservasPorSala,
      total_usuarios: totalUsuarios[0].total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener estadísticas' });
  }
});

// 2. EL SEMÁFORO (Ruta que consultan los estudiantes)
router.get('/semaforo', verificarToken, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await obtenerSemaforo());
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener el estado de la biblioteca' });
  }
});

// 3. EL SENSOR IOT SIMULADO (Ruta que recibe las lecturas de personas)
router.post('/iot/sensor', async (req, res) => {
  try {
    const personas_detectadas = Number(req.body.personas_detectadas);
    if (req.body.personas_detectadas == null || !Number.isFinite(personas_detectadas) || personas_detectadas < 0) {
      return res.status(400).json({ error: 'personas_detectadas debe ser un número mayor o igual a 0' });
    }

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

    ultimaLectura = { personas: personas_detectadas, estado, momento: Date.now() };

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

// 7. BORRAR TODO EL HISTORIAL (Solo el Admin)
router.delete('/reservas', verificarToken, soloAdmin, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM reservas');
    res.json({ message: 'Historial borrado', eliminadas: result.affectedRows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al borrar el historial' });
  }
});

module.exports = router;
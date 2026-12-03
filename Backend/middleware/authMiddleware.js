// Para verificar si es un usuario autenticado y si es admin
const jwt = require('jsonwebtoken');

// Misma clave secreta que en routes/auth.js
const JWT_SECRET = 'mi_clave_super_secreta_de_uniplan';

const verificarToken = (req, res, next) => {
  // 1. El guardia busca el pase VIP en los "headers" de la petición
  const authHeader = req.header('Authorization');

  // Si no hay pase, lo rebota
  if (!authHeader) {
    return res.status(401).json({ error: 'Acceso denegado. No hay token.' });
  }

  // Quita palabra "Bearer " del token
  const token = authHeader.replace('Bearer ', '');

  try {
    // 2. El guardia revisa si el pase es auténtico (no está vencido ni inventado)
    const payload = jwt.verify(token, JWT_SECRET);
    
    // 3. Si es válido, le pega los datos del usuario a la petición para que los uses después
    req.usuario = payload;
    
    // 4. Lo deja pasar
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token inválido o expirado' });
  }
};

const soloAdmin = (req, res, next) => {
  //Revisa el rol que venía dentro del token
  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado. Se requieren permisos de administrador.' });
  }
  next();
};

module.exports = { verificarToken, soloAdmin };
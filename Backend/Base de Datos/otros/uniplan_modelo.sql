-- =====================================================================
-- UniPlan: Sistema de Gestion y Reserva de Espacios de Estudio
-- Modelo relacional OFICIAL (compartido por la version Web y la Movil)
-- Motor: MySQL 8.0.16 o superior (necesario para que CHECK se aplique)
-- Ejecutar completo en MySQL Workbench.
-- =====================================================================

DROP DATABASE IF EXISTS uniplan;
CREATE DATABASE uniplan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE uniplan;

-- ---------------------------------------------------------------------
-- 1. USUARIOS
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre         VARCHAR(100) NOT NULL,
  correo         VARCHAR(150) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,           -- hash bcrypt/argon2, nunca texto plano
  rol            ENUM('cliente','admin') NOT NULL DEFAULT 'cliente',
  activo         BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. SALAS (salas privadas y sillas: un registro por cada espacio fisico)
-- ---------------------------------------------------------------------
CREATE TABLE salas (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre      VARCHAR(100) NOT NULL,              -- ej. 'Sala 3', 'Silla A-12'
  tipo        ENUM('sala_privada','silla_general') NOT NULL,
  capacidad   SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  ubicacion   VARCHAR(100) NULL,                  -- ej. 'Planta baja, zona norte'
  activa      BOOLEAN NOT NULL DEFAULT TRUE,      -- se desactiva en lugar de borrarse
  PRIMARY KEY (id),
  UNIQUE KEY uq_salas_nombre (nombre),
  CONSTRAINT ck_salas_capacidad CHECK (capacidad > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. RESERVAS
-- ---------------------------------------------------------------------
CREATE TABLE reservas (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id   INT UNSIGNED NOT NULL,
  sala_id      INT UNSIGNED NOT NULL,
  fecha        DATE NOT NULL,
  hora_inicio  TIME NOT NULL,
  hora_fin     TIME NOT NULL,
  estado       ENUM('activa','cancelada') NOT NULL DEFAULT 'activa',
  creada_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reservas_sala_fecha (sala_id, fecha),
  KEY idx_reservas_usuario (usuario_id),
  CONSTRAINT fk_reservas_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reservas_sala FOREIGN KEY (sala_id)
    REFERENCES salas (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT ck_reservas_horas CHECK (hora_fin > hora_inicio)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. ESTADO_BIBLIOTECA (semaforo general; tabla de UNA sola fila, id = 1)
--    modo 'automatico': el semaforo lo calcula la API con las lecturas.
--    modo 'manual'    : manda el valor de estado_manual (lo fija el admin).
-- ---------------------------------------------------------------------
CREATE TABLE estado_biblioteca (
  id                TINYINT UNSIGNED NOT NULL DEFAULT 1,
  modo              ENUM('automatico','manual') NOT NULL DEFAULT 'automatico',
  estado_manual     ENUM('verde','amarillo','rojo') NULL,
  capacidad_total   SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  umbral_amarillo   DECIMAL(5,2) NOT NULL DEFAULT 40.00,   -- % desde el cual es amarillo
  umbral_rojo       DECIMAL(5,2) NOT NULL DEFAULT 75.00,   -- % por encima del cual es rojo
  actualizado_por   INT UNSIGNED NULL,
  actualizado_en    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_estado_admin FOREIGN KEY (actualizado_por)
    REFERENCES usuarios (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT ck_estado_unica_fila CHECK (id = 1),
  CONSTRAINT ck_estado_capacidad CHECK (capacidad_total > 0),
  CONSTRAINT ck_estado_umbrales CHECK (umbral_amarillo < umbral_rojo),
  CONSTRAINT ck_estado_manual CHECK (modo = 'automatico' OR estado_manual IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. LECTURAS_SENSOR (IoT simulado)
--    sala_id NULL = lectura general de toda la biblioteca.
-- ---------------------------------------------------------------------
CREATE TABLE lecturas_sensor (
  id                   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sala_id              INT UNSIGNED NULL,
  fecha_hora           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  personas_detectadas  SMALLINT UNSIGNED NOT NULL,
  estado_calculado     ENUM('verde','amarillo','rojo') NOT NULL,
  PRIMARY KEY (id),
  KEY idx_lecturas_fecha (fecha_hora),
  KEY idx_lecturas_sala_fecha (sala_id, fecha_hora),
  CONSTRAINT fk_lecturas_sala FOREIGN KEY (sala_id)
    REFERENCES salas (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. TRIGGERS: evitan reservas traslapadas en una misma sala
--    Dos reservas activas chocan si: nuevo_inicio < otro_fin
--                                    Y nuevo_fin  > otro_inicio
--    (reservar 10:00-11:00 y 11:00-12:00 NO es choque)
-- ---------------------------------------------------------------------
DELIMITER $$

CREATE TRIGGER trg_reservas_sin_traslape_ins
BEFORE INSERT ON reservas
FOR EACH ROW
BEGIN
  IF NEW.estado = 'activa' AND EXISTS (
       SELECT 1 FROM reservas r
       WHERE r.sala_id = NEW.sala_id
         AND r.fecha   = NEW.fecha
         AND r.estado  = 'activa'
         AND NEW.hora_inicio < r.hora_fin
         AND NEW.hora_fin    > r.hora_inicio
     ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Conflicto de horario: el espacio ya esta reservado en ese rango';
  END IF;
END$$

CREATE TRIGGER trg_reservas_sin_traslape_upd
BEFORE UPDATE ON reservas
FOR EACH ROW
BEGIN
  IF NEW.estado = 'activa' AND EXISTS (
       SELECT 1 FROM reservas r
       WHERE r.sala_id = NEW.sala_id
         AND r.fecha   = NEW.fecha
         AND r.estado  = 'activa'
         AND r.id     <> NEW.id
         AND NEW.hora_inicio < r.hora_fin
         AND NEW.hora_fin    > r.hora_inicio
     ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Conflicto de horario: el espacio ya esta reservado en ese rango';
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- 7. VISTA: estado actual del semaforo (lo que consumen Web y Movil)
--    Si el modo es manual, manda el estado del admin; si es automatico,
--    se calcula con la ultima lectura general (sala_id IS NULL).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_estado_biblioteca AS
SELECT
  eb.modo,
  eb.capacidad_total,
  l.personas_detectadas,
  ROUND(l.personas_detectadas * 100 / eb.capacidad_total, 2) AS porcentaje,
  CASE
    WHEN eb.modo = 'manual' THEN eb.estado_manual
    WHEN l.personas_detectadas IS NULL THEN 'verde'
    WHEN l.personas_detectadas * 100 / eb.capacidad_total > eb.umbral_rojo THEN 'rojo'
    WHEN l.personas_detectadas * 100 / eb.capacidad_total >= eb.umbral_amarillo THEN 'amarillo'
    ELSE 'verde'
  END AS estado_efectivo,
  eb.actualizado_en
FROM estado_biblioteca eb
LEFT JOIN lecturas_sensor l
  ON l.id = (SELECT id FROM lecturas_sensor
             WHERE sala_id IS NULL
             ORDER BY fecha_hora DESC, id DESC LIMIT 1)
WHERE eb.id = 1;

-- ---------------------------------------------------------------------
-- 8. DATOS INICIALES (ejemplo)
-- ---------------------------------------------------------------------
INSERT INTO estado_biblioteca (id) VALUES (1);

INSERT INTO salas (nombre, tipo, capacidad, ubicacion) VALUES
  ('Sala 1',     'sala_privada',  6, 'Planta baja'),
  ('Sala 2',     'sala_privada',  4, 'Planta baja'),
  ('Sala 3',     'sala_privada',  8, 'Planta alta'),
  ('Silla A-01', 'silla_general', 1, 'Zona general A'),
  ('Silla A-02', 'silla_general', 1, 'Zona general A');

-- Nota: el primer administrador se crea desde la API (para generar el
-- password_hash con bcrypt/argon2) y luego se cambia su rol a 'admin'.

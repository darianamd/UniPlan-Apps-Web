USE uniplan;

-- Borramos las salas que estaban mal
DELETE FROM salas;

-- Ponemos las 2 salitas con pizarrón
INSERT INTO salas (nombre, tipo, capacidad, ubicacion, estado_manual) 
VALUES ('Sala 1', 'sala_privada', 4, 'Biblioteca - Planta Baja', 'libre'),
       ('Sala 2', 'sala_privada', 6, 'Biblioteca - Planta Baja', 'libre');

-- Ponemos las mesitas generales
INSERT INTO salas (nombre, tipo, capacidad, ubicacion, estado_manual) 
VALUES ('Mesa General A', 'silla_general', 4, 'Biblioteca - Planta Baja', 'libre'),
       ('Mesa General B', 'silla_general', 4, 'Biblioteca - Planta Baja', 'libre');
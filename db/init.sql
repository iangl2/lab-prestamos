-- =============================================================================
-- db/init.sql — Esquema inicial de la base de datos de préstamos
--
-- NOTA IMPORTANTE:
-- Este script se ejecuta automáticamente SOLO cuando el volumen `pgdata` está
-- vacío (primer arranque). Si el volumen ya existe, PostgreSQL lo ignora.
-- Por eso usamos CREATE TABLE IF NOT EXISTS: es seguro volver a ejecutarlo a
-- mano si hace falta (ver README → Solución de problemas).
-- =============================================================================

-- Catálogo de equipos del laboratorio.
-- El nombre es único: el backend "busca o crea" el equipo por su nombre.
CREATE TABLE IF NOT EXISTS equipos (
    id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

-- Catálogo de personas responsables de los préstamos.
CREATE TABLE IF NOT EXISTS responsables (
    id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

-- Registro de préstamos: cada fila une un equipo, un responsable y una fecha.
CREATE TABLE IF NOT EXISTS prestamos (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipo_id      INTEGER     NOT NULL REFERENCES equipos(id),
    responsable_id INTEGER     NOT NULL REFERENCES responsables(id),
    fecha_prestamo DATE        NOT NULL DEFAULT CURRENT_DATE,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para listar rápido del más reciente al más antiguo.
CREATE INDEX IF NOT EXISTS idx_prestamos_fecha
    ON prestamos (fecha_prestamo DESC, id DESC);
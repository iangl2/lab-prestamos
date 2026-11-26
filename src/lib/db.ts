// =============================================================================
// src/lib/db.ts — Pool de conexiones a PostgreSQL (librería `pg`, sin ORM)
// =============================================================================
import { Pool } from 'pg';

// En desarrollo, Next.js recarga módulos con frecuencia. Guardamos el pool en
// `globalThis` para reutilizar el mismo y no abrir conexiones nuevas en cada recarga.
const global = globalThis as unknown as { pgPool?: Pool };

function crearPool(): Pool {
  // La cadena de conexión llega por variable de entorno (inyectada por
  // docker-compose.yml). Nunca se escribe en el código ni en la imagen.
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      'Falta la variable de entorno DATABASE_URL. ' +
        'Revisa tu archivo .env y la sección `environment` de docker-compose.yml.'
    );
  }

  const pool = new Pool({
    connectionString,
    max: 10, // máximo de conexiones simultáneas en el pool
    idleTimeoutMillis: 30_000, // cierra conexiones inactivas tras 30 s
    connectionTimeoutMillis: 5_000, // falla si no logra conectar en 5 s
  });

  // IMPORTANTE: si PostgreSQL se reinicia (o se elimina su contenedor), las
  // conexiones inactivas emiten un error. Sin este listener, ese error no
  // capturado TUMBARÍA el proceso de Node. Con él solo se registra en el log y
  // el pool abre conexiones nuevas cuando la BD vuelva (prueba de persistencia).
  pool.on('error', (error) => {
    console.error('Error inesperado en una conexión inactiva del pool:', error.message);
  });

  return pool;
}

// El pool se crea de forma "perezosa" (en el primer uso, no al importar el
// módulo). Así `next build` funciona sin DATABASE_URL: la imagen no necesita
// secretos durante la construcción.
export function getPool(): Pool {
  if (!global.pgPool) {
    global.pgPool = crearPool();
  }
  return global.pgPool;
}
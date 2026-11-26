// =============================================================================
// src/app/api/prestamos/route.ts
//   GET  /api/prestamos → lista los préstamos (más reciente primero)
//   POST /api/prestamos → crea un préstamo (busca o crea equipo y responsable)
// =============================================================================
import { NextResponse } from 'next/server';
import type { PoolClient } from 'pg';
import { getPool } from '@/lib/db';
import { validarPrestamo, type Prestamo } from '@/lib/prestamos';

// Estas rutas leen la base de datos: nunca deben cachearse ni prerenderizarse.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// ----------------------------- GET: listar -----------------------------------
export async function GET() {
  try {
    // `to_char` devuelve la fecha como texto 'AAAA-MM-DD' (sin conversiones de
    // zona horaria). Orden: del más reciente al más antiguo.
    const { rows } = await getPool().query<Prestamo>(
      `SELECT p.id,
              e.nombre AS equipo,
              r.nombre AS responsable,
              to_char(p.fecha_prestamo, 'YYYY-MM-DD') AS fecha_prestamo
         FROM prestamos p
         JOIN equipos e      ON e.id = p.equipo_id
         JOIN responsables r ON r.id = p.responsable_id
        ORDER BY p.fecha_prestamo DESC, p.id DESC`
    );
    return NextResponse.json(rows);
  } catch (error) {
    console.error('Error al listar préstamos:', error);
    return NextResponse.json(
      { error: 'No se pudo consultar la lista de préstamos.' },
      { status: 500 }
    );
  }
}

// ----------------------------- POST: crear -----------------------------------
export async function POST(request: Request) {
  // 1) Leer y validar el cuerpo (validación del lado del servidor).
  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ error: 'El cuerpo de la petición debe ser JSON válido.' }, { status: 400 });
  }

  if (typeof cuerpo !== 'object' || cuerpo === null || Array.isArray(cuerpo)) {
    return NextResponse.json({ error: 'El cuerpo de la petición no es válido.' }, { status: 400 });
  }

  const resultado = validarPrestamo(cuerpo as Record<string, unknown>);
  if (!resultado.valido) {
    return NextResponse.json(
      { error: 'Hay datos incorrectos en el formulario.', errores: resultado.errores },
      { status: 400 }
    );
  }
  const { equipo, responsable, fecha } = resultado.datos;

  // 2) Transacción: buscar-o-crear equipo y responsable, y registrar el préstamo.
  //    Si algo falla, ROLLBACK deshace todo (no quedan registros a medias).
  let client: PoolClient | undefined;
  try {
    client = await getPool().connect();
    await client.query('BEGIN');

    // Upsert: si el nombre ya existe devuelve su id; si no, lo crea. Es atómico
    // y evita condiciones de carrera entre dos peticiones simultáneas. El
    // `DO UPDATE` es un "no-op" necesario para que RETURNING devuelva la fila
    // existente (con DO NOTHING no devolvería nada).
    const eq = await client.query<{ id: number }>(
      `INSERT INTO equipos (nombre) VALUES ($1)
       ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre
       RETURNING id`,
      [equipo]
    );

    const resp = await client.query<{ id: number }>(
      `INSERT INTO responsables (nombre) VALUES ($1)
       ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre
       RETURNING id`,
      [responsable]
    );

    const prestamo = await client.query<{ id: number; fecha_prestamo: string }>(
      `INSERT INTO prestamos (equipo_id, responsable_id, fecha_prestamo)
       VALUES ($1, $2, $3)
       RETURNING id, to_char(fecha_prestamo, 'YYYY-MM-DD') AS fecha_prestamo`,
      [eq.rows[0].id, resp.rows[0].id, fecha]
    );

    await client.query('COMMIT');

    const creado: Prestamo = {
      id: prestamo.rows[0].id,
      equipo,
      responsable,
      fecha_prestamo: prestamo.rows[0].fecha_prestamo,
    };
    return NextResponse.json(creado, { status: 201 });
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('Error al registrar el préstamo:', error);
    return NextResponse.json(
      { error: 'No se pudo registrar el préstamo. Inténtalo de nuevo.' },
      { status: 500 }
    );
  } finally {
    // Siempre devolver la conexión al pool, haya ido bien o mal.
    client?.release();
  }
}
// =============================================================================
// src/app/api/health/route.ts
// GET /api/health → verifica que la app puede hablar con PostgreSQL.
// Útil para depurar (curl http://localhost:3000/api/health) y es el endpoint
// que usa el healthcheck del servicio `web` en docker-compose.yml.
// =============================================================================
import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const { rows } = await getPool().query<{ hora: string }>('SELECT NOW() AS hora');
    return NextResponse.json({
      estado: 'ok',
      baseDeDatos: 'conectada',
      horaDelServidorDeBD: rows[0].hora,
    });
  } catch (error) {
    // 503 = servicio no disponible. Se incluye el detalle para facilitar la
    // depuración en el laboratorio (en producción real convendría ocultarlo).
    return NextResponse.json(
      {
        estado: 'error',
        baseDeDatos: 'sin conexión',
        detalle: error instanceof Error ? error.message : String(error),
      },
      { status: 503 }
    );
  }
}
// =============================================================================
// src/lib/prestamos.ts — Tipos y validación compartidos (cliente + servidor)
// No importa `pg`, por eso se puede usar también desde componentes de cliente.
// =============================================================================

// Longitud máxima de los nombres (coincide con VARCHAR(100) en db/init.sql).
export const MAX_NOMBRE = 100;

// Fila tal como la devuelve la API. `fecha_prestamo` viaja como texto 'AAAA-MM-DD'
// para evitar problemas de zona horaria al convertir fechas.
export type Prestamo = {
  id: number;
  equipo: string;
  responsable: string;
  fecha_prestamo: string;
};

// Datos que envía el formulario.
export type PrestamoEntrada = {
  equipo: string;
  responsable: string;
  fecha: string;
};

export type ErroresPrestamo = Partial<Record<keyof PrestamoEntrada, string>>;

export type ResultadoValidacion =
  | { valido: true; datos: PrestamoEntrada }
  | { valido: false; errores: ErroresPrestamo };

// Limpia un texto: reemplaza caracteres de control (incluido el NUL, que
// PostgreSQL rechaza) por espacios, colapsa espacios repetidos y recorta.
export function normalizarTexto(valor: unknown): string {
  if (typeof valor !== 'string') return '';
  return valor
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Verifica el formato AAAA-MM-DD y que la fecha exista de verdad
// (rechaza, por ejemplo, 2026-02-31).
export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    f.getUTCFullYear() === anio &&
    f.getUTCMonth() === mes - 1 &&
    f.getUTCDate() === dia
  );
}

// Reglas de negocio: campos obligatorios, longitud máxima y fecha válida.
export function validarPrestamo(entrada: Record<string, unknown>): ResultadoValidacion {
  const equipo = normalizarTexto(entrada.equipo);
  const responsable = normalizarTexto(entrada.responsable);
  const fecha = typeof entrada.fecha === 'string' ? entrada.fecha.trim() : '';

  const errores: ErroresPrestamo = {};

  if (!equipo) {
    errores.equipo = 'El nombre del equipo es obligatorio.';
  } else if (equipo.length > MAX_NOMBRE) {
    errores.equipo = `El nombre del equipo no puede superar ${MAX_NOMBRE} caracteres.`;
  }

  if (!responsable) {
    errores.responsable = 'El nombre de la persona responsable es obligatorio.';
  } else if (responsable.length > MAX_NOMBRE) {
    errores.responsable = `El nombre del responsable no puede superar ${MAX_NOMBRE} caracteres.`;
  }

  if (!fecha) {
    errores.fecha = 'La fecha del préstamo es obligatoria.';
  } else if (!esFechaValida(fecha)) {
    errores.fecha = 'La fecha no es válida. Usa el formato AAAA-MM-DD.';
  }

  if (Object.keys(errores).length > 0) {
    return { valido: false, errores };
  }
  return { valido: true, datos: { equipo, responsable, fecha } };
}
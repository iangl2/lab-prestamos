// =============================================================================
// Tabla con el listado de préstamos (ya viene ordenado desde la API).
// =============================================================================
import type { Prestamo } from '@/lib/prestamos';

type Props = {
  prestamos: Prestamo[];
  cargando: boolean;
  error: string | null;
};

// Convierte 'AAAA-MM-DD' en 'DD/MM/AAAA' manipulando el texto (sin usar Date,
// para evitar desfases por zona horaria).
function formatearFecha(iso: string): string {
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
}

export default function PrestamosTable({ prestamos, cargando, error }: Props) {
  if (cargando) {
    return <p className="vacio">Cargando préstamos…</p>;
  }

  if (error) {
    return (
      <p className="mensaje-error" role="alert">
        {error}
      </p>
    );
  }

  if (prestamos.length === 0) {
    return <p className="vacio">Aún no hay préstamos registrados.</p>;
  }

  return (
    <div className="tabla-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Equipo</th>
            <th scope="col">Responsable</th>
            <th scope="col">Fecha del préstamo</th>
          </tr>
        </thead>
        <tbody>
          {prestamos.map((p) => (
            <tr key={p.id}>
              <td>{p.id}</td>
              <td>{p.equipo}</td>
              <td>{p.responsable}</td>
              <td>{formatearFecha(p.fecha_prestamo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
'use client';

// =============================================================================
// Página única: formulario + tabla de préstamos.
// Es un componente de cliente que consume los endpoints /api/prestamos.
// =============================================================================
import { useCallback, useEffect, useState } from 'react';
import PrestamoForm from '@/components/PrestamoForm';
import PrestamosTable from '@/components/PrestamosTable';
import type { Prestamo } from '@/lib/prestamos';

export default function PaginaPrincipal() {
  const [prestamos, setPrestamos] = useState<Prestamo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Consulta el listado a la API. `cache: 'no-store'` evita datos obsoletos.
  const cargarPrestamos = useCallback(async () => {
    try {
      const respuesta = await fetch('/api/prestamos', { cache: 'no-store' });
      if (!respuesta.ok) throw new Error('Respuesta no válida');
      setPrestamos((await respuesta.json()) as Prestamo[]);
      setError(null);
    } catch {
      setError('No se pudo cargar el listado de préstamos. Revisa que la base de datos esté activa.');
    } finally {
      setCargando(false);
    }
  }, []);

  // Carga inicial al abrir la página.
  useEffect(() => {
    cargarPrestamos();
  }, [cargarPrestamos]);

  return (
    <main className="contenedor">
      <h1>Préstamo de equipos</h1>
      <p className="subtitulo">Laboratorio de informática</p>

      <section className="tarjeta" aria-labelledby="titulo-form">
        <h2 id="titulo-form">Registrar un préstamo</h2>
        <PrestamoForm onCreado={cargarPrestamos} />
      </section>

      <section className="tarjeta" aria-labelledby="titulo-lista">
        <h2 id="titulo-lista">Préstamos registrados</h2>
        <PrestamosTable prestamos={prestamos} cargando={cargando} error={error} />
      </section>
    </main>
  );
}
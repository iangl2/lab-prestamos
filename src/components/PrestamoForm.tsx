'use client';

// =============================================================================
// Formulario para registrar un préstamo.
// Valida en el cliente (mensajes inmediatos) y muestra también los errores que
// pueda devolver el servidor (la validación del servidor es la que manda).
// =============================================================================
import { useEffect, useState, type FormEvent } from 'react';
import { MAX_NOMBRE, validarPrestamo, type ErroresPrestamo } from '@/lib/prestamos';

type Props = {
  // Se llama tras guardar con éxito, para que la página recargue el listado.
  onCreado: () => void | Promise<void>;
};

// Fecha de hoy en la zona horaria LOCAL del navegador, formato AAAA-MM-DD.
// (`toISOString()` usa UTC y podría dar el día siguiente por la noche.)
function fechaDeHoyLocal(): string {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${dia}`;
}

export default function PrestamoForm({ onCreado }: Props) {
  const [equipo, setEquipo] = useState('');
  const [responsable, setResponsable] = useState('');
  const [fecha, setFecha] = useState(''); // se rellena con la fecha de hoy al montar
  const [errores, setErrores] = useState<ErroresPrestamo>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Se fija la fecha por defecto en el navegador (no en el servidor) para evitar
  // diferencias de zona horaria entre el contenedor y el usuario.
  useEffect(() => {
    setFecha(fechaDeHoyLocal());
  }, []);

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorGeneral(null);
    setExito(null);

    // 1) Validación en el cliente.
    const resultado = validarPrestamo({ equipo, responsable, fecha });
    if (!resultado.valido) {
      setErrores(resultado.errores);
      return;
    }
    setErrores({});

    // 2) Envío a la API.
    setEnviando(true);
    try {
      const respuesta = await fetch('/api/prestamos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resultado.datos),
      });
      const cuerpo = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        // Errores de validación o de servidor devueltos por la API.
        if (cuerpo?.errores) setErrores(cuerpo.errores);
        setErrorGeneral(cuerpo?.error ?? 'No se pudo registrar el préstamo.');
        return;
      }

      // 3) Éxito: limpiar el formulario (la fecha vuelve a ser la de hoy).
      setEquipo('');
      setResponsable('');
      setFecha(fechaDeHoyLocal());
      setExito('Préstamo registrado correctamente.');
      await onCreado();
    } catch {
      setErrorGeneral('No se pudo contactar con el servidor. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    // `noValidate` desactiva los globos de validación del navegador para
    // mostrar nuestros propios mensajes, iguales en cliente y servidor.
    <form onSubmit={manejarEnvio} noValidate className="formulario">
      <div className="campo">
        <label htmlFor="equipo">Equipo</label>
        <input
          id="equipo"
          name="equipo"
          type="text"
          value={equipo}
          onChange={(e) => setEquipo(e.target.value)}
          maxLength={MAX_NOMBRE}
          placeholder="Ej.: Portátil Dell 01"
          required
          aria-invalid={Boolean(errores.equipo)}
          aria-describedby={errores.equipo ? 'error-equipo' : undefined}
        />
        {errores.equipo && (
          <p id="error-equipo" className="mensaje-error">
            {errores.equipo}
          </p>
        )}
      </div>

      <div className="campo">
        <label htmlFor="responsable">Persona responsable</label>
        <input
          id="responsable"
          name="responsable"
          type="text"
          value={responsable}
          onChange={(e) => setResponsable(e.target.value)}
          maxLength={MAX_NOMBRE}
          placeholder="Ej.: María Pérez"
          required
          aria-invalid={Boolean(errores.responsable)}
          aria-describedby={errores.responsable ? 'error-responsable' : undefined}
        />
        {errores.responsable && (
          <p id="error-responsable" className="mensaje-error">
            {errores.responsable}
          </p>
        )}
      </div>

      <div className="campo">
        <label htmlFor="fecha">Fecha del préstamo</label>
        <input
          id="fecha"
          name="fecha"
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          required
          aria-invalid={Boolean(errores.fecha)}
          aria-describedby={errores.fecha ? 'error-fecha' : undefined}
        />
        {errores.fecha && (
          <p id="error-fecha" className="mensaje-error">
            {errores.fecha}
          </p>
        )}
      </div>

      <button type="submit" disabled={enviando}>
        {enviando ? 'Guardando…' : 'Registrar préstamo'}
      </button>

      {errorGeneral && (
        <p className="mensaje-error" role="alert">
          {errorGeneral}
        </p>
      )}
      {exito && (
        <p className="mensaje-exito" role="status">
          {exito}
        </p>
      )}
    </form>
  );
}
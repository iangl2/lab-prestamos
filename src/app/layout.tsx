// =============================================================================
// Layout raíz: estructura HTML común y metadatos de la aplicación.
// =============================================================================
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Préstamo de equipos · Laboratorio de informática',
  description: 'Registro y consulta de préstamos de equipos del laboratorio.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
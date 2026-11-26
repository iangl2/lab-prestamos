/** @type {import('next').NextConfig} */
const nextConfig = {
  // Genera `.next/standalone`: un servidor mínimo y autocontenido, ideal para
  // una imagen Docker pequeña (solo copia las dependencias realmente usadas).
  output: 'standalone',

  // `pg` usa módulos propios de Node.js: se mantiene como paquete externo del
  // servidor (no se empaqueta) y el trazado de archivos lo copia a standalone.
  serverExternalPackages: ['pg'],

  // Oculta la cabecera "X-Powered-By: Next.js" (buena práctica de seguridad).
  poweredByHeader: false,
};

export default nextConfig;
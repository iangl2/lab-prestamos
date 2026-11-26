# =============================================================================
# Dockerfile multi-etapa para Next.js (output: 'standalone')
# Etapas: deps → builder → runner
# La imagen final solo contiene lo mínimo para ejecutar la app.
# =============================================================================

# -----------------------------------------------------------------------------
# Etapa 1: deps — instala dependencias
# Se separa para aprovechar la caché de Docker: si package.json y
# package-lock.json no cambian, esta capa no se vuelve a ejecutar.
# -----------------------------------------------------------------------------
# Versión de Node fijada (22 LTS sobre Alpine): mismo lenguaje en todos los equipos.
FROM node:22-alpine AS deps

# Compatibilidad con librerías nativas que esperan glibc (Alpine usa musl).
RUN apk add --no-cache libc6-compat

WORKDIR /app

# Solo copiamos los archivos de dependencias, no todo el código.
COPY package.json package-lock.json ./

# `npm ci` instala EXACTAMENTE lo que dice package-lock.json (reproducible) y
# falla si el lock y package.json no coinciden. Incluye devDependencies porque
# TypeScript es necesario para compilar en la etapa siguiente.
RUN npm ci

# -----------------------------------------------------------------------------
# Etapa 2: builder — compila la aplicación
# -----------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Reutilizamos node_modules de la etapa anterior.
COPY --from=deps /app/node_modules ./node_modules

# Copiamos el código fuente (respetando lo excluido en .dockerignore).
COPY . .

# Desactiva la telemetría anónima de Next.js durante el build.
ENV NEXT_TELEMETRY_DISABLED=1

# Genera `.next/standalone`: un servidor autocontenido con solo las
# dependencias realmente usadas. NO se necesita ningún secreto en el build:
# la conexión a la BD se resuelve en tiempo de ejecución (db.ts es lazy).
RUN npm run build

# -----------------------------------------------------------------------------
# Etapa 3: runner — imagen final de producción
# -----------------------------------------------------------------------------
FROM node:22-alpine AS runner

WORKDIR /app

# - NODE_ENV=production: modo producción.
# - PORT: puerto interno donde escucha Next.js.
# - HOSTNAME=0.0.0.0: escuchar en todas las interfaces del contenedor. Sin esto
#   el servidor solo atendería a 127.0.0.1 y el puerto publicado no respondería.
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Copiamos solo el resultado del build, con propietario `node` (usuario no root
# que ya trae la imagen oficial de Node).
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# Este proyecto no tiene carpeta `public/`. Si agregas una (imágenes, favicon),
# añade aquí: COPY --from=builder --chown=node:node /app/public ./public

# Principio de mínimo privilegio: si alguien explotara una vulnerabilidad en la
# app, no tendría permisos de root dentro del contenedor.
USER node

# Documenta el puerto de la aplicación (la publicación real se hace en compose).
EXPOSE 3000

# `server.js` lo genera el modo standalone. No hay secretos en la imagen:
# DATABASE_URL se inyecta al arrancar desde docker-compose.yml.
CMD ["node", "server.js"]
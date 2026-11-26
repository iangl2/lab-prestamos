# Laboratorio de préstamos de equipos (contenerizado con Docker)

Aplicación web sencilla para registrar los préstamos de equipos del laboratorio de informática. Cada préstamo guarda el **equipo**, la **persona responsable** y la **fecha**. Todo el proyecto corre en dos contenedores (Next.js y PostgreSQL) para que funcione igual en cualquier equipo.

## 1. Requisitos previos

- **Docker Desktop** (Windows/macOS) o **Docker Engine** (Linux).
- **Docker Compose v2** (viene con Docker Desktop; en Linux, el plugin `docker compose`).
- Conexión a internet en el primer arranque (descarga imágenes y dependencias).

Comprueba que están instalados:

```bash
docker --version
docker compose version
```

## 2. Lanzar la aplicación en local

### Paso previo (una sola vez): generar `package-lock.json`

El Dockerfile usa `npm ci`, que exige este archivo. Si no existe, genéralo:

```bash
# Linux / macOS / Git Bash (desde la carpeta del proyecto)
docker run --rm -v "$PWD":/app -w /app node:22-alpine npm install --package-lock-only
```

```powershell
# Windows PowerShell
docker run --rm -v "${PWD}:/app" -w /app node:22-alpine npm install --package-lock-only
```

> Alternativa con Node.js ≥ 20.9 instalado: `npm install --package-lock-only`.
> En Linux, el archivo puede quedar con propietario `root`; corrígelo con `sudo chown $USER:$USER package-lock.json`.

### Lanzamiento

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps
docker compose logs -f web
```

1. `cp .env.example .env` crea tu configuración local. **Edita `.env` y cambia la contraseña.** (En PowerShell: `Copy-Item .env.example .env`.)
2. `docker compose up --build -d` construye la imagen de la app y levanta ambos servicios en segundo plano.
3. `docker compose ps` muestra el estado. Espera a que `db` y `web` aparezcan como `healthy`.
4. `docker compose logs -f web` muestra los logs de la app (sal con `Ctrl + C`; los contenedores siguen corriendo).

Luego abre **http://localhost:3000** en el navegador.

Para comprobar la conexión a la base de datos: **http://localhost:3000/api/health**. Debe responder con `"estado": "ok"`.

## 3. Verificación de persistencia (paso a paso)

Objetivo: comprobar que los datos sobreviven aunque se elimine el contenedor de la base de datos.

> ## ⚠️ ADVERTENCIA
> **`docker compose down -v` SÍ BORRA EL VOLUMEN Y TODOS LOS DATOS.**
> **No lo uses durante la prueba de persistencia.** Usa únicamente los comandos indicados abajo.

**Paso 1. Registrar un préstamo desde el navegador.**
Abre http://localhost:3000, completa equipo, responsable y fecha, y pulsa *Registrar préstamo*.
✅ *Resultado esperado:* aparece el mensaje «Préstamo registrado correctamente» y el préstamo se ve en la tabla.

**Paso 2. Eliminar el contenedor de la base de datos SIN borrar el volumen.**

```bash
docker compose rm -sf db
```

✅ *Resultado esperado:* el contenedor `db` se detiene y se elimina. Si recargas la página, la tabla mostrará un mensaje de error (la BD no está disponible); es normal en este paso.

**Paso 3. Verificar que el volumen sigue existiendo.**

```bash
docker volume ls --filter name=pgdata
```

✅ *Resultado esperado:* aparece un volumen llamado `lab-prestamos_pgdata`.

**Paso 4. Volver a crear el contenedor de la base de datos.**

```bash
docker compose up -d db
docker compose ps
```

✅ *Resultado esperado:* se crea un contenedor `db` nuevo que reutiliza el volumen existente. Espera unos segundos hasta que aparezca como `healthy`. El script `init.sql` **no** se vuelve a ejecutar, porque el volumen ya contiene datos.

**Paso 5. Recargar la página y confirmar que el préstamo sigue ahí.**
Abre (o recarga) http://localhost:3000.
✅ *Resultado esperado:* el préstamo registrado en el paso 1 sigue apareciendo en la tabla.

**Paso 6 (opcional). Consultar directamente la base de datos.**

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT * FROM prestamos;"'
```

✅ *Resultado esperado:* una tabla con una fila por cada préstamo (columnas `id`, `equipo_id`, `responsable_id`, `fecha_prestamo`, `creado_en`).

> Las comillas simples hacen que `$POSTGRES_USER` y `$POSTGRES_DB` los expanda el shell **dentro del contenedor**, que ya tiene esas variables. Si escribes el comando con `-U $POSTGRES_USER` sin comillas simples, tu terminal intentará expandirlas en tu equipo, donde normalmente no están definidas.

Consulta con nombres en lugar de ids:

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT p.id, e.nombre AS equipo, r.nombre AS responsable, p.fecha_prestamo FROM prestamos p JOIN equipos e ON e.id = p.equipo_id JOIN responsables r ON r.id = p.responsable_id ORDER BY p.fecha_prestamo DESC;"'
```

## 4. ⚠️ Advertencia sobre `down -v`

`docker compose down -v` **elimina el volumen `pgdata`**: se pierden **todos** los préstamos registrados y, en el siguiente arranque, la base de datos se crea desde cero. Úsalo solo cuando quieras reiniciar completamente el laboratorio.

## 5. Apagar la aplicación

```bash
# Apaga y elimina los contenedores y la red. CONSERVA los datos (volumen).
docker compose down

# Apaga y elimina contenedores, red Y EL VOLUMEN. BORRA TODOS LOS DATOS.
docker compose down -v
```

Para volver a encender sin reconstruir: `docker compose up -d`.

## 6. Solución de problemas

### El puerto 3000 está ocupado
Síntoma: `Bind for 0.0.0.0:3000 failed: port is already allocated`.

1. Identifica qué lo usa: `lsof -i :3000` (Linux/macOS) o `netstat -ano | findstr :3000` (Windows).
2. Cierra ese programa, **o** cambia el puerto publicado en `docker-compose.yml`, por ejemplo `"3001:3000"` (la app pasará a http://localhost:3001).

### Conexión rechazada o error al conectar con `db`
Síntomas: la tabla muestra «No se pudo cargar el listado» o `/api/health` responde con error.

1. Revisa el estado: `docker compose ps` (`db` debe estar `healthy`).
2. Revisa los logs: `docker compose logs db` y `docker compose logs web`.
3. Comprueba la conexión desde el navegador: http://localhost:3000/api/health.
4. Si el error es de **autenticación** y cambiaste `POSTGRES_PASSWORD` en `.env` *después* de crear el volumen, PostgreSQL conserva la contraseña antigua (las variables `POSTGRES_*` solo se aplican al inicializar un volumen vacío). Soluciones: volver a poner la contraseña original, o (si no te importan los datos) reiniciar con `docker compose down -v` y luego `docker compose up -d`.
5. Si la contraseña tiene caracteres especiales (`@ : / # ?`), usa una alfanumérica o codifícalos como URL.
6. Si Compose dice `Define POSTGRES_USER en el archivo .env`, olvidaste ejecutar `cp .env.example .env`.

### El `init.sql` no se aplicó (las tablas no existen)
Causa: el script solo se ejecuta cuando el volumen está **vacío**. Si el volumen ya existía (por ejemplo, de un intento anterior fallido), PostgreSQL lo ignora.

- **Sin perder datos:** ejecuta el script manualmente (es idempotente gracias a `IF NOT EXISTS`):

  ```bash
  docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/init.sql'
  ```

- **Reinicio completo (borra los datos):**

  ```bash
  docker compose down -v
  docker compose up --build -d
  ```

### El build falla con `npm ci` / «package-lock.json not found»
Genera el archivo siguiendo el **paso previo** de la sección 2.

## 7. Problema del caso → Cómo lo resuelve esta solución

| Problema del caso | Cómo lo resuelve esta solución |
|---|---|
| Versiones distintas del lenguaje | La imagen fija `node:22-alpine` y `postgres:16-alpine`: todos ejecutan exactamente las mismas versiones, sin importar lo instalado en el equipo. |
| Dependencias que fallan | `package-lock.json` + `npm ci` instalan siempre las mismas versiones dentro de la imagen; el equipo anfitrión no necesita Node ni npm. |
| Configuración de la base de datos | Las credenciales viven en `.env` (no en el código); la app se conecta por el nombre `db` dentro de `lab-network`; `db/init.sql` crea el esquema y el volumen `pgdata` conserva los datos. |
| «En mi máquina funciona» | Todo el entorno está descrito en archivos versionables (`Dockerfile`, `docker-compose.yml`): `docker compose up --build` produce el mismo resultado en cualquier equipo. |
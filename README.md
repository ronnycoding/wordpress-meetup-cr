# WordPress Meetup CR — registro de asistentes

Formulario publico de registro al meetup: captura **correo, nombre completo y
talla de camiseta**, y los guarda en SQLite.

- **Front**: React 19 + TypeScript, servido por Vite.
- **API**: `Bun.serve` + `bun:sqlite`. Sin ORM y sin dependencias de produccion
  mas alla de React.
- **Alcance actual**: solo el formulario publico. No hay panel de
  administracion, exportacion ni correos de confirmacion; los registros se
  consultan directamente contra el archivo SQLite.

## Puesta en marcha

Requiere [Bun](https://bun.sh) 1.3 o superior.

```bash
bun install
cp .env.example .env    # editar IP_HASH_SALT antes de usar en produccion
bun run dev:all         # Vite en :5173 + API en :3001
```

Vite hace proxy de `/api` hacia el servidor Bun, asi que en el navegador todo
vive en `http://localhost:5173` y no hay CORS.

Para levantar cada pieza por separado:

```bash
bun run dev         # solo el front
bun run dev:server  # solo la API, con recarga en caliente
```

### Produccion

```bash
bun run build       # tsc -b && vite build  ->  dist/
NODE_ENV=production IP_HASH_SALT=... bun run start
```

En produccion el proceso Bun sirve tanto la API como los estaticos de `dist/`
desde el mismo origen.

## Scripts

| Script | Que hace |
| ------ | -------- |
| `bun run dev` | Dev server de Vite (solo front) |
| `bun run dev:server` | API Bun con `--watch` |
| `bun run dev:all` | Ambos a la vez |
| `bun run build` | Typecheck de los tres proyectos TS y build de produccion |
| `bun run start` | Sirve API + estaticos en modo produccion |
| `bun test` | Pruebas unitarias y de integracion |
| `bun run lint` | oxlint |

## Variables de entorno

| Variable | Por defecto | Para que sirve |
| -------- | ----------- | -------------- |
| `PORT` | `3001` | Puerto de la API |
| `DATABASE_PATH` | `./data/registrations.sqlite` | Archivo SQLite; se crea si no existe |
| `IP_HASH_SALT` | vacia | Sal del hash de IP. **Obligatoria en produccion**: el servidor no arranca sin ella |
| `RATE_LIMIT_MAX` | `5` | Registros permitidos por ventana y por IP |
| `RATE_LIMIT_WINDOW_MS` | `600000` | Duracion de la ventana (10 min) |
| `MAX_BODY_BYTES` | `4096` | Tamano maximo del cuerpo aceptado |
| `TRUST_PROXY` | `false` | Leer `X-Forwarded-For`. Activar **solo** con un proxy propio delante |
| `STATIC_DIR` | `./dist` | Directorio de estaticos en produccion |

## Referencia de la API

### `GET /api/health`

```bash
curl localhost:3001/api/health
# {"status":"ok","registrations":12}
```

### `POST /api/registrations`

```bash
curl -X POST localhost:3001/api/registrations \
  -H 'content-type: application/json' \
  -d '{"email":"ana@example.com","fullName":"Ana Perez","shirtSize":"M"}'
```

**201** — registro creado:

```json
{
  "id": 1,
  "email": "ana@example.com",
  "fullName": "Ana Perez",
  "shirtSize": "M",
  "createdAt": "2026-08-22T15:52:13Z"
}
```

Errores, todos con la misma forma `{"error":{"code","message","fields?"}}`:

| Codigo HTTP | `code` | Cuando |
| ----------- | ------ | ------ |
| 409 | `EMAIL_TAKEN` | El correo ya existe (comparado en minusculas y sin espacios) |
| 413 | `VALIDATION_FAILED` | El cuerpo supera `MAX_BODY_BYTES` |
| 415 | `VALIDATION_FAILED` | El `content-type` no es `application/json` |
| 422 | `VALIDATION_FAILED` | Datos invalidos; incluye `fields` con el error de cada campo |
| 429 | `RATE_LIMITED` | Se supero el rate limit; incluye cabecera `Retry-After` |
| 500 | `INTERNAL` | Fallo inesperado |

```bash
# 422 con errores por campo
curl -X POST localhost:3001/api/registrations \
  -H 'content-type: application/json' \
  -d '{"email":"nope","fullName":"A","shirtSize":"XXS"}'
# {"error":{"code":"VALIDATION_FAILED","message":"Revisa los datos del formulario.",
#   "fields":{"email":"Escribe un correo valido...","fullName":"...","shirtSize":"..."}}}
```

Las tallas validas son `XS`, `S`, `M`, `L`, `XL`, `XXL`, `XXXL`, definidas en
`src/shared/registration.ts`. Ese archivo es la unica fuente de verdad: la UI,
la validacion y el `CHECK` de la tabla se generan desde ahi.

## Consultas a la base de datos

```bash
sqlite3 data/registrations.sqlite
```

Distribucion de tallas, que es lo que se necesita para hacer el pedido:

```sql
SELECT shirt_size, COUNT(*) AS total
FROM registrations
GROUP BY shirt_size
ORDER BY total DESC;
```

Lista completa de asistentes:

```sql
SELECT id, full_name, email, shirt_size, created_at
FROM registrations
ORDER BY created_at;
```

Total de registros:

```sql
SELECT COUNT(*) FROM registrations;
```

## Datos personales, respaldo y borrado

El formulario recoge datos personales, asi que hay obligaciones que cumplir
bajo la **Ley 8968** de Costa Rica.

**Que se guarda por cada registro:** correo (tal como se escribio), correo
normalizado en minusculas para deduplicar, nombre completo, talla, fecha de
creacion en UTC, y un SHA-256 salteado de la IP. La direccion IP en claro
**no** se guarda en ningun momento.

**El consentimiento no tiene columna propia**, y es deliberado: aceptar es
obligatorio para poder enviar el formulario, asi que la existencia de la fila
ya implica que hubo consentimiento. Si algun dia el registro se pudiera
completar sin aceptar, habria que guardarlo explicitamente.

**Antes de abrir el registro al publico:**

1. Poner el correo real de la organizacion en
   `src/features/registration/privacy.ts` (`ORGANIZERS_CONTACT`). El valor por
   defecto usa el TLD reservado `.example` justamente para que un aviso sin
   configurar no mande correo a nadie.
2. Definir `IP_HASH_SALT` con un valor aleatorio y no rotarlo mientras el
   registro este abierto.
3. Decidir donde vive `data/registrations.sqlite` en el servidor y que ese
   directorio no sea accesible por HTTP.

**Respaldo** (seguro con la base en uso, a diferencia de copiar el archivo):

```bash
sqlite3 data/registrations.sqlite ".backup 'backups/registrations-$(date +%F).sqlite'"
```

**Borrado despues del evento** — a mas tardar 30 dias despues, que es lo que
promete el aviso de privacidad:

```bash
sqlite3 data/registrations.sqlite "DELETE FROM registrations; VACUUM;"
```

`VACUUM` es necesario: sin el, los datos borrados siguen siendo recuperables
en las paginas libres del archivo. Borrar tambien los respaldos.

> Responsable del borrado: la persona que administre el servidor del meetup.

Los archivos `.sqlite` estan en `.gitignore`. No se commitean datos personales.

## Estructura

```
server/                    API Bun
  index.ts                 arranque, señales, manejo de errores
  app.ts                   enrutado y estaticos en produccion
  registrations.ts         POST /api/registrations
  db.ts                    esquema, migracion y sentencias preparadas
  rate-limit.ts            ventana deslizante en memoria
  config.ts                variables de entorno
  http.ts                  respuestas JSON y de error
src/shared/                contrato compartido cliente/servidor
  registration.ts          tallas, tipos y codigos de error
  validation.ts            validacion pura, usada por ambos lados
src/features/registration/ formulario
  RegistrationForm.tsx     presentacion
  useRegistrationForm.ts   estado y envio
  api.ts                   cliente HTTP
  PrivacyNotice.tsx        aviso y consentimiento
  SuccessPanel.tsx         confirmacion
```

## Limitaciones conocidas

- **El rate limiter vive en memoria del proceso**: se reinicia con el servidor
  y no se comparte entre procesos. Suficiente con una sola instancia; si esto
  escala horizontalmente hay que moverlo a almacenamiento compartido.
- **SQLite es un archivo unico**: no hay replicacion. El respaldo es manual.
- **No hay verificacion de correo**: nada impide registrar una direccion
  ajena. Para un meetup comunitario es un compromiso aceptable.

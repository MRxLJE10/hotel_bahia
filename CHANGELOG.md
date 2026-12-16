# Changelog

Todos los cambios importantes del proyecto se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el versionado es [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

## [1.0.1] - 2026-12-16

### Cambiado
- Rediseño del frontend con identidad propia "minimal de autor": fondo marfil, texto carbón y un solo acento bronce; títulos en Gloock y texto en Schibsted Grotesk; el horizonte con medio sol como símbolo de la marca en el logotipo, los títulos, el favicon y el pie de página. Las 10 pantallas heredan la identidad sin cambios de lógica.
- Catálogo con portada (titular y horizonte dibujado) y tarjetas editoriales numeradas.

### Añadido
- Documentación interactiva de la API con Swagger en `/docs` (JSON en `/docs-json`): todas las rutas agrupadas por controlador, los cuerpos de cada petición generados desde los DTO y el botón Authorize para probar las rutas protegidas con el token JWT.
- Ilustraciones originales de Sencilla, Doble y Suite en `public/habitaciones/`. Se usan cuando el tipo no tiene imagen propia; la que cargue el Administrador en Inventario tiene prioridad. Reservar muestra la misma imagen junto a cada tipo.
- Favicon, ícono para iOS y etiquetas Open Graph.

### Corregido
- Calendario de ocupación: el área con desplazamiento horizontal ahora se alcanza con el teclado (WCAG 2.1.1).
- Precios y cifras: la nueva fuente separaba los puntos de miles con cifras tabulares ("$ 220 . 000").
- CI: las pruebas e2e descargan PostgreSQL desde `mirror.gcr.io`, porque Docker Hub respondía `429 Too Many Requests` a los runners de GitHub.

## [1.0.0] - 2026-12-15

Versión final de la entrega. Reúne todas las partes del equipo ya mezcladas en `main`, y no agrega cambios funcionales respecto a 0.3.0: el cambio es el cierre del proyecto, con la documentación completa y el despliegue verificado.

## [0.3.0] - 2026-12-15

### Añadido
- Despliegue automático: al mezclar a `main`, `deploy.yml` publica las imágenes del backend y del frontend en GHCR con la versión y el SHA del commit (nunca `latest`), pide a Render que las despliegue y verifica con un smoke test `/health` y `/version`.
- Rollback: `rollback.yml` (`workflow_dispatch`) restaura una versión existente, comprueba que sus imágenes existan en GHCR y verifica el backend y el frontend después de desplegar.
- Monitor externo: `monitor.yml` revisa cada 15 minutos `/health`, `/version` y la respuesta del frontend desde GitHub Actions.
- Logs en JSON: el backend escribe una línea JSON por evento (timestamp, nivel, mensaje, contexto y stack o datos), y los errores van a stderr.
- README con la URL pública, la guía por rol, la descripción del despliegue, el monitoreo y la declaración de uso de IA.
- Temporadas altas (funcionalidad extra de P5, solo Administrador): CRUD en `/seasons` con nombre, inicio, fin y porcentaje de recargo (0 a 100). Las fechas incluyen ambos extremos y dos temporadas no pueden compartir ningún día: se rechaza con 409, y la migración `AddSeasonsNoOverlap` lo impide también en la base de datos. Las reservas nuevas usan la temporada vigente al crearse.
- Pantalla de temporadas (`/temporadas`) para el Administrador, con alta, edición y eliminación.
- RF-07: panel administrativo (`/dashboard`, solo Administrador): ocupación diaria del mes (`GET /dashboard/occupancy?month=YYYY-MM`), ingresos por mes del año (`GET /dashboard/revenue?year=YYYY`) y reservas por estado (`GET /dashboard/reservations-by-status`). La ocupación excluye las habitaciones en mantenimiento y cuenta las reservas Confirmadas, En curso y Finalizadas. Los ingresos cuentan cada reserva en el mes de su check-in: el total, o el cargo si se canceló.
- Pantalla de panel (`/panel`) para el Administrador, con promedio de ocupación, tabla de ingresos y conteo por estado.
- RF-05: dotación por habitación. Ítems de lencería, aseo y minibar (`/supplies`) con precio y mínimo por habitación; el personal los consulta y solo el Administrador los crea o edita. Migración `CreateSupplies` con 6 ítems semilla y existencias iniciales en todas las habitaciones.
- RF-05: existencias por habitación (`GET /supplies/rooms/:roomId`) y reposición (`PUT /supplies/rooms/:roomId/:itemId`).
- RF-05: alerta de existencias bajas (`GET /supplies/alerts`): toda habitación con un ítem en su mínimo o por debajo.
- RF-05: consumos del minibar (`/reservations/:id/consumptions`). Solo para reservas En curso y productos del minibar; se descuentan de la habitación en una sola operación que nunca deja existencias negativas, y se cargan a la cuenta con el precio del momento.
- Pantalla de dotación (`/dotacion`) para el personal: alertas, existencias y reposición por habitación, consumos del minibar por código de reserva y, para el Administrador, gestión de ítems.
- RF-06: check-in (`PATCH /reservations/:id/check-in`): pasa una reserva Confirmada a En curso desde el día de llegada y deja la habitación Ocupada. No aloja en habitaciones en mantenimiento.
- RF-06: check-out (`PATCH /reservations/:id/check-out`): pasa la reserva a Finalizada y deja la habitación En limpieza. Guarda la hora real de llegada y de salida.
- RF-06: cambio de habitación (`PATCH /reservations/:id/change-room`) para reservas confirmadas o en curso, con las habitaciones disponibles en `GET /reservations/:id/room-options` (libres en esas fechas, con capacidad y sin mantenimiento) y el historial en `GET /reservations/:id/room-changes`. El total de la reserva no cambia. Migración `AddReception`, solo aditiva.
- Pantalla de recepción (`/recepcion`) para el personal: llegadas para check-in, huéspedes alojados para check-out, cambio de habitación con motivo y próximas llegadas.
- RF-06: cuenta de la reserva (`GET /reservations/:id/account`) con hospedaje (total de la reserva, con recargo de temporada), consumos del minibar, cambios de habitación y total. Una reserva cancelada solo muestra el cargo por cancelación.
- RF-06: cuenta en PDF (`GET /reservations/:id/account/pdf`), generada con `pdfkit`, que se descarga como `cuenta-BAH-XXXXXX.pdf`. En `/recepcion`, botón «Ver cuenta» para los huéspedes alojados y «Descargar cuenta» justo después del check-out.

### Cambiado
- La conexión a PostgreSQL acepta `DATABASE_URL`, y `DB_SSL=true` activa TLS (necesario para Neon). Sin `DATABASE_URL`, siguen valiendo las variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
- `CORS_ORIGIN` acepta uno o varios orígenes separados por coma. Sin definirla, sigue permitiendo `http://localhost:4200`.
- La URL de la API del frontend se fija al compilar con `API_URL` (`write-environment.mjs` antes del build y `ARG` en el Dockerfile). Sin esa variable usa `http://localhost:3000`.

### Corregido
- La prueba e2e de cambio de habitación ya no depende de la fecha: compara el total contra el de la reserva antes del cambio, en lugar de un valor fijo que cambiaba con las temporadas altas.

## [0.2.0] - 2026-12-10

### Añadido
- RF-08: registro de huéspedes (`POST /auth/register`), inicio de sesión con JWT (`POST /auth/login`) y perfil (`GET /auth/me`).
- Roles Huésped, Recepcionista y Administrador con el decorador `@Auth(...roles)`.
- Migración `CreateUsers` y script `npm run seed:staff` que crea las cuentas del personal desde variables de entorno.
- RF-03: reservas (`/reservations`) con validación de fechas, capacidad, mantenimiento y solapamiento; código único `BAH-XXXXXX`; estados Pendiente, Confirmada, En curso, Finalizada y Cancelada.
- RF-03: total calculado noche a noche con recargo de temporada alta. Tabla `seasons` con 3 temporadas semilla (el CRUD queda para P5).
- RF-03: cancelación sin cargo hasta 48 h antes del check-in (15:00, hora de Colombia); después se cobra una noche (valor promedio por noche).
- Confirmar reservas es solo para el personal; cada huésped ve únicamente sus reservas.
- RF-02: habitaciones libres por rango de fechas (`GET /availability?checkIn&checkOut`, con filtros opcionales `guests` y `type`). Es pública y omite las habitaciones en mantenimiento o ya reservadas.
- RF-02: calendario mensual de ocupación para recepción (`GET /availability/calendar?month=YYYY-MM`), noche a noche por habitación, con el código, el estado y el huésped de cada reserva. Solo para el personal.
- RF-09: dos reservas simultáneas de la misma habitación y fechas no pueden crearse las dos. La reserva se crea en una transacción que bloquea la habitación (`SELECT ... FOR UPDATE`) y la base lo impide además con la restricción `ex_reservations_room_overlap` (migración `PreventOverlappingReservations`, extensión `btree_gist`). La que pierde recibe 409.
- Prueba automática de concurrencia (`test/concurrency.e2e-spec.ts`) que lanza reservas simultáneas contra PostgreSQL.
- Frontend con navegación y rutas: ingreso y registro (`/ingresar`), reservar con habitaciones libres por fechas (`/reservar`), reservas del huésped y del personal con confirmación y cancelación (`/reservas`) y calendario mensual de ocupación (`/calendario`). El token JWT se envía en cada petición y las páginas del personal están protegidas por rol.
- RF-04: pantalla de inventario (`/inventario`) para el personal. El Administrador crea, edita y elimina tipos de habitación y habitaciones, y cambia su estado; Recepción solo consulta.
- Dockerfile por etapas del backend: compila en una etapa y deja en la imagen final solo `dist/` y las dependencias de producción. Corre con el usuario `node` (sin privilegios), tiene `HEALTHCHECK` contra `/health` y aplica las migraciones pendientes al arrancar (`RUN_MIGRATIONS=false` lo desactiva). El commit de `/version` llega con `--build-arg GIT_COMMIT`.
- Dockerfile del frontend: compila Angular y lo sirve con nginx sin privilegios en el puerto 8080, con `HEALTHCHECK` y soporte para recargar cualquier ruta.
- `compose.yaml` que levanta PostgreSQL 16, la API y el frontend en local con `docker compose up --build`, a partir de un `.env` en la raíz (plantilla `.env.example`).
- `.nvmrc` con la versión mínima de Node del equipo (24.15).
- Workflow `release.yml`: al subir una etiqueta `v*` valida que coincida con la versión de `backend/package.json` y `frontend/package.json`, compila ambos, publica en GitHub Releases `hotel-bahia-vX.Y.Z.zip` (artefactos compilados), `hotel-bahia-vX.Y.Z-src.zip` (código fuente) y `SHA256SUMS.txt`, y toma las notas de la sección de esa versión en este CHANGELOG.

### Cambiado
- La versión del backend y del frontend pasa a 0.2.0 (antes 0.0.1 y 0.0.0), así que `/version` y el pie del frontend coinciden con la etiqueta publicada.
- El inventario exige rol: crear, editar o eliminar tipos y habitaciones es solo para el Administrador; listar habitaciones, para el personal. El catálogo y la lectura de tipos siguen siendo públicos.
- El backend necesita la variable `JWT_SECRET` (mínimo 32 caracteres).
- El catálogo (`GET /catalog`) descuenta las habitaciones ya reservadas cuando se buscan fechas.
- Cada tarjeta del catálogo tiene un botón «Reservar» que abre la reserva con ese tipo elegido.
- El README explica `JWT_SECRET`, `seed:staff` y las pantallas por rol.

## [0.1.0] - 2026-01-12

### Añadido
- Backend NestJS con `/health`, `/version` y `/metrics`, con pruebas unitarias y e2e.
- Migración inicial de PostgreSQL con 3 tipos de habitación y 15 habitaciones.
- Frontend Angular que muestra la versión y el commit del backend.
- ESLint en backend y frontend, y umbral de cobertura de ramas del 70 % en el backend.
- Workflow de CI con 7 trabajos en paralelo.
- Conexión del backend a PostgreSQL con TypeORM y entidades `RoomType` y `Room`.
- RF-04: CRUD de tipos de habitación (`/room-types`) y de habitaciones (`/rooms`) con estado operativo. Una habitación en mantenimiento no se puede reservar.
- RF-01: catálogo (`/catalog`) con filtros por huéspedes, tipo y precio, y su pantalla en Angular.
- Validación global de los datos de entrada.

### Notas
- El filtro por fechas del catálogo valida el rango, pero todavía no descuenta reservas porque depende de RF-03.
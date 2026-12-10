# syntax=docker/dockerfile:1

# Imagen del backend (NestJS) por etapas:
#   1. deps       -> instala TODAS las dependencias (incluye las de desarrollo para compilar)
#   2. build      -> compila TypeScript a dist/
#   3. prod-deps  -> instala solo las dependencias de producción
#   4. runtime    -> imagen final mínima, sin privilegios y con HEALTHCHECK

ARG NODE_VERSION=24-alpine

# ---------- 1. Dependencias completas ----------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 2. Compilación ----------
FROM deps AS build
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build \
    # Las declaraciones .d.ts no sirven en ejecución y el glob de migraciones
    # (*.{ts,js}) las tomaría como migraciones.
 && find dist -name '*.d.ts' -delete

# ---------- 3. Dependencias de producción ----------
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- 4. Imagen final ----------
FROM node:${NODE_VERSION} AS runtime

# Commit que muestra /version. Lo pasa el pipeline: --build-arg GIT_COMMIT=$(git rev-parse --short HEAD)
ARG GIT_COMMIT=desconocido
ENV NODE_ENV=production \
    PORT=3000 \
    GIT_COMMIT=${GIT_COMMIT} \
    RUN_MIGRATIONS=true

WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# /version lee la versión de este package.json
COPY --chown=node:node package.json ./

# Sin privilegios: el usuario "node" ya viene en la imagen oficial
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Aplica las migraciones pendientes (si RUN_MIGRATIONS no es "false") y arranca la API.
# exec hace que node sea el proceso principal y reciba las señales de parada.
CMD ["sh", "-c", "if [ \"$RUN_MIGRATIONS\" != \"false\" ]; then ./node_modules/.bin/typeorm migration:run -d dist/database/data-source.js; fi && exec node dist/main.js"]

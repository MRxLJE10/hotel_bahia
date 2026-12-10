# syntax=docker/dockerfile:1

# Imagen del frontend (Angular) por etapas:
#   1. build   -> compila la aplicación a archivos estáticos
#   2. runtime -> nginx sin privilegios sirve esos archivos en el puerto 8080

ARG NODE_VERSION=24-alpine

# ---------- 1. Compilación ----------
FROM node:${NODE_VERSION} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- 2. Servidor estático ----------
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1

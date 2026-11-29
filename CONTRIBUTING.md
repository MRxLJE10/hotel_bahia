# Guía de contribución

## Flujo de trabajo

1. Cada cambio nace de un issue en GitHub.
2. Crea una rama desde `main` con el prefijo del tipo de cambio:
   - `feat/nombre-corto` para funcionalidades
   - `fix/nombre-corto` para correcciones
   - `docs/nombre-corto` para documentación
   - `ci/nombre-corto` para cambios de integración continua
3. Haz los commits siguiendo Conventional Commits.
4. Abre un Pull Request hacia `main`.
5. Otro integrante revisa y aprueba antes del merge.

## Conventional Commits

Formato: `tipo(alcance): descripción en minúscula`

Tipos permitidos:

- `feat`: nueva funcionalidad
- `fix`: corrección de un error
- `docs`: cambios en documentación
- `test`: pruebas
- `refactor`: cambios de código sin nueva funcionalidad
- `ci`: cambios en workflows de GitHub Actions
- `chore`: tareas de mantenimiento

Ejemplos:

- `feat(reservas): validar solapamiento de fechas`
- `fix(catalogo): corregir filtro por precio`
- `ci: agregar trabajo de lint en paralelo`
// Ilustraciones de la marca para los tipos de habitación que trae la base de datos.
// Viven en public/habitaciones/ con sufijo de versión porque nginx las guarda en
// caché un año (Cache-Control: immutable): para cambiar una, se sube con -v2.
const BRAND_IMAGES: Readonly<Record<string, string>> = {
  sencilla: '/habitaciones/sencilla-v1.jpg',
  doble: '/habitaciones/doble-v1.jpg',
  suite: '/habitaciones/suite-v1.jpg',
};

export const ROOM_IMAGE_SIZE = { width: 1200, height: 900 } as const;

// "Suite ", "SUITE" y "Suíte" apuntan a la misma ilustración.
function normalize(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}

/**
 * Imagen principal de un tipo de habitación.
 * Primero la que el administrador cargó en Inventario; si no hay, la ilustración
 * de la marca para ese tipo; si el tipo es nuevo y no tiene ninguna, null
 * (la plantilla muestra el dibujo de respaldo).
 */
export function roomImage(name: string, imageUrls: readonly string[] = []): string | null {
  const own = imageUrls.find((url) => url.trim() !== '');
  return own ?? BRAND_IMAGES[normalize(name)] ?? null;
}

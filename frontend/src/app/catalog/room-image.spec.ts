import { roomImage } from './room-image';

describe('roomImage', () => {
  it('prefiere la imagen que cargó el administrador', () => {
    expect(roomImage('Doble', ['https://example.com/doble.jpg'])).toBe(
      'https://example.com/doble.jpg',
    );
  });

  it('ignora URLs vacías y usa la ilustración de la marca', () => {
    expect(roomImage('Doble', ['', '  '])).toBe('/habitaciones/doble-v1.jpg');
  });

  it('reconoce el tipo sin importar mayúsculas, espacios ni tildes', () => {
    expect(roomImage(' SUÍTE ')).toBe('/habitaciones/suite-v1.jpg');
    expect(roomImage('sencilla')).toBe('/habitaciones/sencilla-v1.jpg');
  });

  it('devuelve null para un tipo nuevo sin imagen', () => {
    expect(roomImage('Familiar')).toBeNull();
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../api';
import { Catalog } from './catalog';
import { CatalogItem } from './catalog.models';

const items: CatalogItem[] = [
  {
    id: '1',
    name: 'Sencilla',
    capacity: 1,
    rate: 150000,
    amenities: ['Wi-Fi'],
    imageUrls: [],
    availableRooms: 5,
  },
  {
    id: '2',
    name: 'Doble',
    capacity: 2,
    rate: 220000,
    amenities: [],
    imageUrls: ['https://example.com/doble.jpg'],
    availableRooms: 1,
  },
];

describe('Catalog', () => {
  let fixture: ComponentFixture<Catalog>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Catalog],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  async function render() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function loadInitial(items: CatalogItem[]) {
    http.expectOne(`${API_URL}/catalog`).flush(items);
    await render();
  }

  it('muestra una tarjeta por cada tipo', async () => {
    await loadInitial(items);
    expect(root().querySelectorAll('.card').length).toBe(2);
    expect(root().textContent).toContain('Sencilla');
    expect(root().textContent).toContain('5 disponibles');
    expect(root().textContent).toContain('1 disponible');
    // Sencilla no tiene imagen propia: usa la ilustración de la marca.
    const sources = [...root().querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(sources).toEqual(['/habitaciones/sencilla-v1.jpg', 'https://example.com/doble.jpg']);
  });

  it('muestra el dibujo de respaldo para un tipo nuevo sin imagen', async () => {
    await loadInitial([{ ...items[0], id: 'familiar', name: 'Familiar' }]);
    expect(root().querySelectorAll('img').length).toBe(0);
    expect(root().querySelector('.placeholder .initial')?.textContent).toBe('F');
  });

  it('llena las opciones del filtro de tipo', async () => {
    await loadInitial(items);
    expect(root().querySelectorAll('select option').length).toBe(3);
  });

  it('avisa cuando no hay resultados', async () => {
    await loadInitial([]);
    expect(root().textContent).toContain('No hay habitaciones');
  });

  it('avisa cuando no se puede conectar con el backend', async () => {
    http
      .expectOne(`${API_URL}/catalog`)
      .flush('fallo', { status: 500, statusText: 'Server Error' });
    await render();
    expect(root().textContent).toContain('No se pudo conectar con el backend.');
  });

  it('muestra el mensaje del backend cuando los filtros son inválidos', async () => {
    http
      .expectOne(`${API_URL}/catalog`)
      .flush(
        { message: ['guests inválido', 'minPrice inválido'] },
        { status: 400, statusText: 'Bad Request' },
      );
    await render();
    expect(root().textContent).toContain('guests inválido. minPrice inválido');
  });

  it('pide revisar los filtros si el 400 no trae mensaje', async () => {
    http.expectOne(`${API_URL}/catalog`).flush(null, { status: 400, statusText: 'Bad Request' });
    await render();
    expect(root().textContent).toContain('Revisa los filtros.');
  });

  it('envía los filtros al buscar', async () => {
    await loadInitial(items);
    (root().querySelector('input[name="guests"]') as HTMLInputElement).value = '2';
    (root().querySelector('select[name="type"]') as HTMLSelectElement).value = 'Doble';
    (root().querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    const req = http.expectOne((r) => r.url === `${API_URL}/catalog`);
    expect(req.request.params.keys().sort()).toEqual(['guests', 'type']);
    expect(req.request.params.get('guests')).toBe('2');
    expect(req.request.params.get('type')).toBe('Doble');
    req.flush([items[1]]);
    await render();
    expect(root().querySelectorAll('.card').length).toBe(1);
  });

  it('limpia los filtros y vuelve a consultar sin ellos', async () => {
    await loadInitial(items);
    (root().querySelector('button[type="button"]') as HTMLButtonElement).click();
    const req = http.expectOne((r) => r.url === `${API_URL}/catalog`);
    expect(req.request.params.keys().length).toBe(0);
    req.flush(items);
    await render();
    expect(root().querySelectorAll('.card').length).toBe(2);
  });
});

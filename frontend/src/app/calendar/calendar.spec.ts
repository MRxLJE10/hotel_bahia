import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API_URL } from '../api';
import { OccupancyCalendar } from '../availability/availability.models';
import { Calendar, monthLabel, shiftMonth, toCells } from './calendar';

describe('shiftMonth y monthLabel', () => {
  it('cambia de mes cruzando años', () => {
    expect(shiftMonth('2027-12', 1)).toBe('2028-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2027-06', 0)).toBe('2027-06');
  });

  it('agrupa las noches seguidas de una reserva en una sola celda', () => {
    const a = { reservationId: 'a', code: 'A', status: 'Confirmada' as const, guest: '' };
    const b = { ...a, reservationId: 'b', code: 'B' };
    const cells = toCells([null, a, a, b, null, null]);
    expect(cells.map((c) => [c.index, c.span, c.night?.code ?? null])).toEqual([
      [0, 1, null],
      [1, 2, 'A'],
      [3, 1, 'B'],
      [4, 1, null],
      [5, 1, null],
    ]);
  });

  it('nombra el mes en español', () => {
    expect(monthLabel('2027-06')).toBe('junio de 2027');
  });
});

describe('Calendar', () => {
  let fixture: ComponentFixture<Calendar>;
  let http: HttpTestingController;
  const url = `${API_URL}/availability/calendar`;

  const night = {
    reservationId: 'res1',
    code: 'BAH-ABC234',
    status: 'Confirmada' as const,
    guest: 'Ana',
  };
  const data = (month: string): OccupancyCalendar => ({
    month,
    dates: [`${month}-01`, `${month}-02`, `${month}-03`],
    occupiedByDate: [1, 1, 0],
    rooms: [
      { id: 'a', number: '101', type: 'Doble', status: 'Disponible', nights: [night, night, null] },
      {
        id: 'b',
        number: '102',
        type: 'Doble',
        status: 'En mantenimiento',
        nights: [null, null, null],
      },
    ],
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Calendar],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Calendar);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const root = () => fixture.nativeElement as HTMLElement;

  async function flush(month?: string) {
    const req = http.expectOne((r) => r.url === url);
    const asked = req.request.params.get('month')!;
    if (month) {
      expect(asked).toBe(month);
    }
    req.flush(data(asked));
    await fixture.whenStable();
    fixture.detectChanges();
    return asked;
  }

  it('dibuja cada reserva como una barra que abarca sus noches', async () => {
    await flush();
    const busy = root().querySelectorAll('td.busy');
    expect(busy.length).toBe(1);
    expect(busy[0].getAttribute('colspan')).toBe('2');
    expect(busy[0].getAttribute('data-status')).toBe('Confirmada');
    expect(busy[0].textContent).toContain('BAH-ABC234');
    expect(root().querySelector('tr.maintenance')).not.toBeNull();
    expect(root().querySelector('tfoot')?.textContent).toContain('1');
  });

  it('navega al mes siguiente y al anterior', async () => {
    const current = await flush();
    const buttons = root().querySelectorAll('.nav button');
    (buttons[2] as HTMLButtonElement).click();
    await flush(shiftMonth(current, 1));
    (buttons[0] as HTMLButtonElement).click();
    await flush(current);
  });

  it('muestra el error del backend', async () => {
    http.expectOne((r) => r.url === url).flush(null, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root().querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
  });
});

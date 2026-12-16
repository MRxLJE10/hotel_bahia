import { JsonLogger } from './json-logger';

function setup() {
  const out: string[] = [];
  const err: string[] = [];
  const logger = new JsonLogger(
    (line) => out.push(line),
    (line) => err.push(line),
  );
  return { logger, out, err };
}

describe('JsonLogger', () => {
  it('escribe una línea JSON con nivel, mensaje y contexto', () => {
    const { logger, out } = setup();

    logger.log('API lista', 'NestApplication');

    expect(out).toHaveLength(1);
    const entry = JSON.parse(out[0]);
    expect(entry.level).toBe('info');
    expect(entry.message).toBe('API lista');
    expect(entry.context).toBe('NestApplication');
    expect(typeof entry.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(entry.timestamp))).toBe(false);
  });

  it('envía warn, debug y verbose a stdout', () => {
    const { logger, out, err } = setup();

    logger.warn('aviso');
    logger.debug('detalle');
    logger.verbose('traza');

    expect(out.map((l) => JSON.parse(l).level)).toEqual([
      'warn',
      'debug',
      'verbose',
    ]);
    expect(err).toHaveLength(0);
  });

  it('envía los errores a stderr con su stack y contexto', () => {
    const { logger, out, err } = setup();

    logger.error(
      'falló el pago',
      'Error: boom\n    at handler (x.ts:1:1)',
      'PagosService',
    );

    expect(out).toHaveLength(0);
    expect(err).toHaveLength(1);
    const entry = JSON.parse(err[0]);
    expect(entry.level).toBe('error');
    expect(entry.message).toBe('falló el pago');
    expect(entry.stack).toContain('at handler');
    expect(entry.context).toBe('PagosService');
  });

  it('toma el stack de un Error pasado como mensaje', () => {
    const { logger, err } = setup();

    logger.error(new Error('sin conexión'));

    const entry = JSON.parse(err[0]);
    expect(entry.message).toBe('sin conexión');
    expect(entry.stack).toContain('Error: sin conexión');
  });

  it('guarda un objeto como data sin romper el mensaje', () => {
    const { logger, out } = setup();

    logger.log({ evento: 'reserva', id: 7 });

    const entry = JSON.parse(out[0]);
    expect(entry.data).toEqual({ evento: 'reserva', id: 7 });
    expect(entry.message).toBe('{"evento":"reserva","id":7}');
  });
});

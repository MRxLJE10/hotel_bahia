import { VersionService } from './version.service';

describe('VersionService', () => {
  const original = process.env.GIT_COMMIT;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.GIT_COMMIT;
    } else {
      process.env.GIT_COMMIT = original;
    }
  });

  it('devuelve la versión del package.json', () => {
    const service = new VersionService();

    expect(service.getVersion().version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('usa GIT_COMMIT cuando está definido', () => {
    process.env.GIT_COMMIT = 'abc1234';

    expect(new VersionService().getVersion().commit).toBe('abc1234');
  });

  it('usa "desconocido" cuando GIT_COMMIT no está definido', () => {
    delete process.env.GIT_COMMIT;

    expect(new VersionService().getVersion().commit).toBe('desconocido');
  });
});
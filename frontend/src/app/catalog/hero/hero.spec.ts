import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CatalogHero } from './hero';

describe('CatalogHero', () => {
  it('lleva a reservar y oculta el dibujo a los lectores de pantalla', async () => {
    TestBed.configureTestingModule({ imports: [CatalogHero], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CatalogHero);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h1')?.textContent).toContain('Un solo horizonte');
    expect(root.querySelector('a.cta')?.getAttribute('href')).toBe('/reservar');
    expect(root.querySelector('svg.hero-art')?.getAttribute('aria-hidden')).toBe('true');
  });
});

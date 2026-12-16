import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// Portada del catálogo: titular y el horizonte dibujado de la marca.
// Va aparte del listado para que cada hoja de estilos quede dentro del presupuesto de Angular.
@Component({
  selector: 'app-catalog-hero',
  imports: [RouterLink],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
})
export class CatalogHero {}

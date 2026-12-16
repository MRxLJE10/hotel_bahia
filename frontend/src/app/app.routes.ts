import { Routes } from '@angular/router';
import { adminGuard, authGuard, staffGuard } from './auth/auth.guards';
import { Book } from './book/book';
import { Calendar } from './calendar/calendar';
import { Catalog } from './catalog/catalog';
import { Inventory } from './inventory/inventory';
import { Login } from './login/login';
import { MyReservations } from './my-reservations/my-reservations';
import { Panel } from './panel/panel';
import { Reception } from './reception/reception';
import { Seasons } from './seasons/seasons';
import { Supplies } from './supplies/supplies';

export const routes: Routes = [
  { path: '', component: Catalog, title: 'Hotel Bahía' },
  { path: 'ingresar', component: Login, title: 'Ingresar · Hotel Bahía' },
  { path: 'reservar', component: Book, title: 'Reservar · Hotel Bahía' },
  {
    path: 'reservas',
    component: MyReservations,
    canActivate: [authGuard],
    title: 'Reservas · Hotel Bahía',
  },
  {
    path: 'calendario',
    component: Calendar,
    canActivate: [staffGuard],
    title: 'Ocupación · Hotel Bahía',
  },
  {
    path: 'inventario',
    component: Inventory,
    canActivate: [staffGuard],
    title: 'Inventario · Hotel Bahía',
  },
  {
    path: 'recepcion',
    component: Reception,
    canActivate: [staffGuard],
    title: 'Recepción · Hotel Bahía',
  },
  {
    path: 'dotacion',
    component: Supplies,
    canActivate: [staffGuard],
    title: 'Dotación · Hotel Bahía',
  },
  {
    path: 'panel',
    component: Panel,
    canActivate: [adminGuard],
    title: 'Panel · Hotel Bahía',
  },
  {
    path: 'temporadas',
    component: Seasons,
    canActivate: [adminGuard],
    title: 'Temporadas · Hotel Bahía',
  },
  { path: '**', redirectTo: '' },
];

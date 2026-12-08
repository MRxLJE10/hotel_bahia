import { Routes } from '@angular/router';
import { authGuard, staffGuard } from './auth/auth.guards';
import { Book } from './book/book';
import { Calendar } from './calendar/calendar';
import { Catalog } from './catalog/catalog';
import { Inventory } from './inventory/inventory';
import { Login } from './login/login';
import { MyReservations } from './my-reservations/my-reservations';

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
  { path: '**', redirectTo: '' },
];

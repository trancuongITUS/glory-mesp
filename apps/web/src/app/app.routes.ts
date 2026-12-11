import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'preview' },
  {
    path: 'preview',
    title: 'Trang mẫu | Glory MESP',
    loadComponent: () => import('./preview/preview').then((page) => page.Preview),
  },
  { path: '**', redirectTo: 'preview' },
];

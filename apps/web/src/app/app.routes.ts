import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'preview' },
  {
    path: 'preview',
    title: 'Design System Preview | Glory MESP',
    loadComponent: () => import('./design-system/design-system').then((page) => page.DesignSystem),
  },
  {
    path: 'preview/foundations',
    title: 'Foundations | Glory MESP',
    loadComponent: () => import('./design-system/foundations').then((page) => page.Foundations),
  },
  {
    path: 'preview/patterns',
    title: 'Patterns | Glory MESP',
    loadComponent: () => import('./design-system/patterns').then((page) => page.Patterns),
  },
  {
    path: 'preview/components',
    title: 'Components | Glory MESP',
    loadComponent: () => import('./design-system/components').then((page) => page.Components),
  },
  {
    path: 'preview/config',
    title: 'Cấu hình backend | Glory MESP',
    loadComponent: () => import('./preview/preview').then((page) => page.Preview),
  },
  { path: 'design-system', pathMatch: 'full', redirectTo: 'preview' },
  { path: '**', redirectTo: 'preview' },
];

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
  { path: 'design-system', pathMatch: 'full', redirectTo: 'preview' },
  {
    path: 'master-data/currencies',
    title: 'Tiền tệ | Glory MESP',
    loadComponent: () => import('./currencies/currency-page').then((page) => page.CurrencyPage),
  },
  {
    path: 'master-data/customers',
    title: 'Khách hàng | Glory MESP',
    loadComponent: () => import('./customers/customer-page').then((page) => page.CustomerPage),
  },
  {
    path: 'master-data/units-of-measure',
    title: 'Đơn vị tính | Glory MESP',
    loadComponent: () =>
      import('./units-of-measure/unit-of-measure-page').then((page) => page.UnitOfMeasurePage),
  },
  { path: '**', redirectTo: 'preview' },
];

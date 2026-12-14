import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface Currency {
  id: string;
  code: string;
  name: string;
  decimalPlaces: number;
  isActive: boolean;
  codeLocked: boolean;
}

type CurrencyInput = Pick<Currency, 'code' | 'name' | 'decimalPlaces' | 'isActive'>;

export type CurrencyFilter = '' | 'true' | 'false';

@Injectable({ providedIn: 'root' })
export class CurrencyApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/currencies';

  list(search: string, active: CurrencyFilter) {
    const params: Record<string, string> = {};
    if (search) params['q'] = search;
    if (active) params['active'] = active;
    return this.http.get<Currency[]>(this.url, { params });
  }

  get(id: string) {
    return this.http.get<Currency>(`${this.url}/${id}`);
  }

  create(input: Omit<CurrencyInput, 'isActive'>) {
    return this.http.post<Currency>(this.url, input);
  }

  update(id: string, input: Partial<CurrencyInput>) {
    return this.http.patch<Currency>(`${this.url}/${id}`, input);
  }
}

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface Customer {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  codeLocked: boolean;
}

export type CustomerInput = Pick<Customer, 'code' | 'name' | 'isActive'>;

export type CustomerFilter = '' | 'true' | 'false';

@Injectable({ providedIn: 'root' })
export class CustomerApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/customers';

  list(search: string, active: CustomerFilter) {
    const params: Record<string, string> = {};
    const q = search.trim();
    if (q) params['q'] = q;
    if (active) params['active'] = active;
    return this.http.get<Customer[]>(this.url, { params });
  }

  get(id: string) {
    return this.http.get<Customer>(`${this.url}/${id}`);
  }

  create(input: Pick<CustomerInput, 'code' | 'name'> & Partial<Pick<CustomerInput, 'isActive'>>) {
    return this.http.post<Customer>(this.url, input);
  }

  update(id: string, input: Partial<CustomerInput>) {
    return this.http.patch<Customer>(`${this.url}/${id}`, input);
  }
}

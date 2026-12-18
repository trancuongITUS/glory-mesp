import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CustomerFilter } from '../customer-api';

export interface DeliveryAddress {
  id: string;
  customerId: string;
  address: string;
  recipientName: string | null;
  contactInfo: string | null;
  isActive: boolean;
}

export type DeliveryAddressInput = Omit<DeliveryAddress, 'id' | 'customerId'>;

@Injectable({ providedIn: 'root' })
export class DeliveryAddressApi {
  private readonly http = inject(HttpClient);

  list(customerId: string, search: string, active: CustomerFilter) {
    const params: Record<string, string> = {};
    const q = search.trim();
    if (q) params['q'] = q;
    if (active) params['active'] = active;
    return this.http.get<DeliveryAddress[]>(this.url(customerId), { params });
  }

  create(customerId: string, input: DeliveryAddressInput) {
    return this.http.post<DeliveryAddress>(this.url(customerId), input);
  }

  update(customerId: string, id: string, input: Partial<DeliveryAddressInput>) {
    return this.http.patch<DeliveryAddress>(`${this.url(customerId)}/${id}`, input);
  }

  private url(customerId: string) {
    return `/api/customers/${customerId}/delivery-addresses`;
  }
}

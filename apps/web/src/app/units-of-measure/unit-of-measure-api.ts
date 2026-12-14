import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface UnitOfMeasure {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  isBuiltIn: boolean;
  codeLocked: boolean;
}

export type UnitOfMeasureInput = Pick<UnitOfMeasure, 'code' | 'name' | 'isActive'>;
export type UnitOfMeasureFilter = '' | 'true' | 'false';

@Injectable({ providedIn: 'root' })
export class UnitOfMeasureApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/units-of-measure';

  list(search: string, active: UnitOfMeasureFilter) {
    const params: Record<string, string> = {};
    if (search) params['q'] = search;
    if (active) params['active'] = active;
    return this.http.get<UnitOfMeasure[]>(this.url, { params });
  }

  get(id: string) {
    return this.http.get<UnitOfMeasure>(`${this.url}/${id}`);
  }

  create(input: UnitOfMeasureInput) {
    return this.http.post<UnitOfMeasure>(this.url, input);
  }

  update(id: string, input: Partial<UnitOfMeasureInput>) {
    return this.http.patch<UnitOfMeasure>(`${this.url}/${id}`, input);
  }
}

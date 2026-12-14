import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, type Repository } from 'typeorm';
import { Currency } from './currency.entity.js';
import type {
  CreateCurrency,
  CurrencyQuery,
  UpdateCurrency,
} from './currency.schemas.js';
import { isCurrentCurrencyCode } from './iso-4217.js';

function toCurrencyResponse({
  id,
  code,
  name,
  decimalPlaces,
  isActive,
  usedAt,
}: Currency) {
  return {
    id,
    code,
    name,
    decimalPlaces,
    isActive,
    codeLocked: usedAt !== null,
  };
}

function currencyConflict(code: string, message: string) {
  return new ConflictException({ code, message });
}

async function saveCurrency(
  repository: Repository<Currency>,
  currency: Currency,
) {
  try {
    return await repository.save(currency);
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      error.driverError.code === '23505' &&
      error.driverError.constraint === 'currencies_code_unique'
    ) {
      throw currencyConflict(
        'CURRENCY_CODE_EXISTS',
        'Currency code already exists',
      );
    }
    throw error;
  }
}

@Injectable()
export class CurrencyService {
  constructor(
    @InjectRepository(Currency)
    private readonly repository: Repository<Currency>,
  ) {}

  async list({ q, active }: CurrencyQuery) {
    const query = this.repository
      .createQueryBuilder('currency')
      .orderBy('currency.code', 'ASC');
    if (q) {
      const escaped = q.replace(/[\\%_]/g, '\\$&');
      query.andWhere(
        '(currency.code COLLATE "C" ILIKE :search OR currency.name COLLATE pg_catalog."und-x-icu" ILIKE :search)',
        { search: `%${escaped}%` },
      );
    }
    if (active !== undefined) {
      query.andWhere('currency.is_active = :active', { active });
    }
    return (await query.getMany()).map(toCurrencyResponse);
  }

  async get(id: string) {
    const currency = await this.repository.findOneBy({ id });
    if (!currency) throw new NotFoundException('Currency not found');
    return toCurrencyResponse(currency);
  }

  async create(input: CreateCurrency) {
    const currency = this.repository.create({
      ...input,
      id: randomUUID(),
      isActive: input.isActive ?? true,
      usedAt: null,
    });
    return toCurrencyResponse(await saveCurrency(this.repository, currency));
  }

  async update(id: string, input: UpdateCurrency) {
    return this.repository.manager.transaction(async (manager) => {
      const currency = await this.lockCurrency(manager, id);
      if (input.code !== undefined && input.code !== currency.code) {
        if (currency.usedAt !== null) {
          throw currencyConflict(
            'CURRENCY_CODE_LOCKED',
            'Currency code has already been used',
          );
        }
        if (!isCurrentCurrencyCode(input.code)) {
          throw new BadRequestException({
            code: 'CURRENCY_INVALID_INPUT',
            message: 'Invalid currency code',
            issues: [
              {
                path: ['code'],
                message: 'Code must belong to ISO 4217 List One',
              },
            ],
          });
        }
      }
      return toCurrencyResponse(
        await saveCurrency(
          manager.getRepository(Currency),
          Object.assign(currency, input),
        ),
      );
    });
  }

  // Call in the same transaction as the price or draft write. The lock lasts until commit.
  async markUsed(
    manager: EntityManager,
    id: string,
    expectedCode: string,
  ): Promise<Currency> {
    const currency = await this.lockCurrency(manager, id);
    if (currency.code !== expectedCode) {
      throw currencyConflict(
        'CURRENCY_CODE_CHANGED',
        'Currency code has changed',
      );
    }
    if (!currency.isActive) {
      throw currencyConflict('CURRENCY_INACTIVE', 'Currency is inactive');
    }
    if (currency.usedAt === null) {
      currency.usedAt = new Date();
      await manager.getRepository(Currency).save(currency);
    }
    return currency;
  }

  private async lockCurrency(
    manager: EntityManager,
    id: string,
  ): Promise<Currency> {
    const currency = await manager.findOne(Currency, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!currency) throw new NotFoundException('Currency not found');
    return currency;
  }
}

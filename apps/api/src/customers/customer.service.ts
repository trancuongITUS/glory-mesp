import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, type Repository } from 'typeorm';
import { Customer } from './customer.entity.js';
import type {
  CreateCustomer,
  CustomerQuery,
  UpdateCustomer,
} from './customer.schemas.js';

function toCustomerResponse({ id, code, name, isActive, usedAt }: Customer) {
  return {
    id,
    code,
    name,
    isActive,
    codeLocked: usedAt !== null,
  };
}

function customerConflict(code: string, message: string) {
  return new ConflictException({ code, message });
}

async function saveCustomer(
  repository: Repository<Customer>,
  customer: Customer,
) {
  try {
    return await repository.save(customer);
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      error.driverError.code === '23505' &&
      error.driverError.constraint === 'customers_code_unique'
    ) {
      throw customerConflict(
        'CUSTOMER_CODE_EXISTS',
        'Customer code already exists',
      );
    }
    throw error;
  }
}

@Injectable()
export class CustomerService {
  constructor(
    @InjectRepository(Customer)
    private readonly repository: Repository<Customer>,
  ) {}

  async list({ q, active }: CustomerQuery) {
    const query = this.repository
      .createQueryBuilder('customer')
      .orderBy('customer.code', 'ASC');
    if (q) {
      const escaped = q.replace(/[\\%_]/g, '\\$&');
      query.andWhere(
        '(customer.code COLLATE pg_catalog."und-x-icu" ILIKE :search OR customer.name COLLATE pg_catalog."und-x-icu" ILIKE :search)',
        { search: `%${escaped}%` },
      );
    }
    if (active !== undefined) {
      query.andWhere('customer.is_active = :active', { active });
    }
    return (await query.getMany()).map(toCustomerResponse);
  }

  async get(id: string) {
    const customer = await this.repository.findOneBy({ id });
    if (!customer) throw new NotFoundException('Customer not found');
    return toCustomerResponse(customer);
  }

  async create(input: CreateCustomer) {
    const customer = this.repository.create({
      ...input,
      id: randomUUID(),
      isActive: input.isActive ?? true,
      usedAt: null,
    });
    return toCustomerResponse(await saveCustomer(this.repository, customer));
  }

  async update(id: string, input: UpdateCustomer) {
    return this.repository.manager.transaction(async (manager) => {
      const customer = await this.lockCustomer(manager, id);
      if (
        customer.usedAt !== null &&
        input.code !== undefined &&
        input.code !== customer.code
      ) {
        throw customerConflict(
          'CUSTOMER_CODE_LOCKED',
          'Customer code has already been used',
        );
      }
      return toCustomerResponse(
        await saveCustomer(
          manager.getRepository(Customer),
          Object.assign(customer, input),
        ),
      );
    });
  }

  // Call in the same transaction as the price or draft write. The lock lasts until commit.
  async markUsed(
    manager: EntityManager,
    id: string,
    expectedCode: string,
  ): Promise<Customer> {
    const customer = await this.lockCustomer(manager, id);
    if (customer.code !== expectedCode) {
      throw customerConflict(
        'CUSTOMER_CODE_CHANGED',
        'Customer code has changed',
      );
    }
    if (!customer.isActive) {
      throw customerConflict('CUSTOMER_INACTIVE', 'Customer is inactive');
    }
    if (customer.usedAt === null) {
      customer.usedAt = new Date();
      await manager.getRepository(Customer).save(customer);
    }
    return customer;
  }

  // Use the caller's transaction and acquire this lock before dependent rows.
  async lockCustomer(
    manager: EntityManager,
    id: string,
  ): Promise<Customer> {
    const customer = await manager.findOne(Customer, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }
}

import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';
import { Customer } from '../customer.entity.js';
import { CustomerService } from '../customer.service.js';
import { DeliveryAddress } from './delivery-address.entity.js';
import type {
  CreateDeliveryAddress,
  DeliveryAddressQuery,
  UpdateDeliveryAddress,
} from './delivery-address.schemas.js';

@Injectable()
export class DeliveryAddressService {
  constructor(
    @InjectRepository(DeliveryAddress)
    private readonly repository: Repository<DeliveryAddress>,
    @Inject(CustomerService) private readonly customers: CustomerService,
  ) {}

  async list(
    customerId: string,
    { q, active, selectable }: DeliveryAddressQuery,
  ) {
    await this.customers.get(customerId);
    const query = this.repository
      .createQueryBuilder('point')
      .where('point.customer_id = :customerId', { customerId })
      .orderBy('point.address', 'ASC')
      .addOrderBy('point.id', 'ASC');

    if (q) {
      const escaped = q.replace(/[\\%_]/g, '\\$&');
      query.andWhere(
        `(point.address COLLATE pg_catalog."und-x-icu" ILIKE :search
          OR point.recipient_name COLLATE pg_catalog."und-x-icu" ILIKE :search
          OR point.contact_info COLLATE pg_catalog."und-x-icu" ILIKE :search)`,
        { search: `%${escaped}%` },
      );
    }
    if (selectable) {
      query.innerJoin(
        Customer,
        'customer',
        'customer.id = point.customer_id AND customer.is_active',
      );
    }
    const addressActive = selectable ? true : active;
    if (addressActive !== undefined) {
      query.andWhere('point.is_active = :addressActive', { addressActive });
    }
    return query.getMany();
  }

  async get(customerId: string, id: string) {
    const point = await this.repository.findOneBy({ customerId, id });
    if (!point) throw new NotFoundException('Delivery address not found');
    return point;
  }

  async create(customerId: string, input: CreateDeliveryAddress) {
    return this.repository.manager.transaction(async (manager) => {
      this.requireActive(
        await this.customers.lockCustomer(manager, customerId),
      );
      const repository = manager.getRepository(DeliveryAddress);
      const point = repository.create({
        id: randomUUID(),
        customerId,
        address: input.address,
        recipientName: input.recipientName ?? null,
        contactInfo: input.contactInfo ?? null,
        isActive: input.isActive ?? true,
      });
      return repository.save(point);
    });
  }

  async update(customerId: string, id: string, input: UpdateDeliveryAddress) {
    return this.repository.manager.transaction(async (manager) => {
      const customer = await this.customers.lockCustomer(manager, customerId);
      const repository = manager.getRepository(DeliveryAddress);
      const point = await repository.findOne({
        where: { customerId, id },
        lock: customer.isActive ? { mode: 'pessimistic_write' } : undefined,
      });
      if (!point) throw new NotFoundException('Delivery address not found');
      this.requireActive(customer);
      return repository.save(Object.assign(point, input));
    });
  }

  private requireActive(customer: Customer) {
    if (!customer.isActive) {
      throw new ConflictException({
        code: 'CUSTOMER_INACTIVE',
        message: 'Customer is inactive',
      });
    }
  }
}

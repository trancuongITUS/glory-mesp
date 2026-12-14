import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, type Repository } from 'typeorm';
import { UnitOfMeasure } from './unit-of-measure.entity.js';
import type {
  CreateUnitOfMeasure,
  UnitOfMeasureQuery,
  UpdateUnitOfMeasure,
} from './unit-of-measure.schemas.js';

export interface UnitOfMeasureSelection {
  id: string;
  expectedCode: string;
}

function toResponse({
  id,
  code,
  name,
  isActive,
  isBuiltIn,
  usedAt,
}: UnitOfMeasure) {
  return {
    id,
    code,
    name,
    isActive,
    isBuiltIn,
    codeLocked: isBuiltIn || usedAt !== null,
  };
}

function conflict(code: string, message: string) {
  return new ConflictException({ code, message });
}

async function saveUnit(
  repository: Repository<UnitOfMeasure>,
  unit: UnitOfMeasure,
) {
  try {
    return await repository.save(unit);
  } catch (error) {
    if (
      error instanceof QueryFailedError &&
      error.driverError.code === '23505' &&
      error.driverError.constraint === 'units_of_measure_code_unique'
    ) {
      throw conflict('UOM_CODE_EXISTS', 'Unit of measure code already exists');
    }
    throw error;
  }
}

@Injectable()
export class UnitOfMeasureService {
  constructor(
    @InjectRepository(UnitOfMeasure)
    private readonly repository: Repository<UnitOfMeasure>,
  ) {}

  async list({ q, active }: UnitOfMeasureQuery) {
    const query = this.repository
      .createQueryBuilder('unit')
      .orderBy('unit.code', 'ASC');
    if (q) {
      const escaped = q.replace(/[\\%_]/g, '\\$&');
      query.andWhere(
        '(unit.code COLLATE pg_catalog."und-x-icu" ILIKE :search OR unit.name COLLATE pg_catalog."und-x-icu" ILIKE :search)',
        { search: `%${escaped}%` },
      );
    }
    if (active !== undefined)
      query.andWhere('unit.is_active = :active', { active });
    return (await query.getMany()).map(toResponse);
  }

  async get(id: string) {
    const unit = await this.repository.findOneBy({ id });
    if (!unit) throw new NotFoundException('Unit of measure not found');
    return toResponse(unit);
  }

  async create(input: CreateUnitOfMeasure) {
    const unit = this.repository.create({
      ...input,
      id: randomUUID(),
      isActive: input.isActive ?? true,
      isBuiltIn: false,
      usedAt: null,
    });
    return toResponse(await saveUnit(this.repository, unit));
  }

  async update(id: string, input: UpdateUnitOfMeasure) {
    return this.repository.manager.transaction(async (manager) => {
      const unit = await this.lockUnit(manager, id);
      if (unit.isBuiltIn)
        throw conflict('UOM_BUILT_IN', 'Built-in units are read-only');
      if (
        unit.usedAt !== null &&
        input.code !== undefined &&
        input.code !== unit.code
      ) {
        throw conflict(
          'UOM_CODE_LOCKED',
          'Unit of measure code has already been used',
        );
      }
      return toResponse(
        await saveUnit(
          manager.getRepository(UnitOfMeasure),
          Object.assign(unit, input),
        ),
      );
    });
  }

  // Invoke once with all newly selected units in the same transaction as the SKU write.
  async markUsed(
    manager: EntityManager,
    selections: readonly UnitOfMeasureSelection[],
  ): Promise<void> {
    if (!manager.queryRunner?.isTransactionActive) {
      throw new Error(
        'Unit of measure first use requires an active transaction',
      );
    }

    const expectedCodes = new Map<string, Set<string>>();
    for (const { id, expectedCode } of selections) {
      const key = id.toLowerCase();
      const codes = expectedCodes.get(key) ?? new Set<string>();
      codes.add(expectedCode);
      expectedCodes.set(key, codes);
    }

    const firstUse: UnitOfMeasure[] = [];
    for (const id of [...expectedCodes.keys()].sort()) {
      const unit = await this.lockUnit(manager, id);
      const codes = expectedCodes.get(id);
      if (codes?.size !== 1 || !codes.has(unit.code)) {
        throw conflict('UOM_CODE_CHANGED', 'Unit of measure code has changed');
      }
      if (!unit.isActive)
        throw conflict('UOM_INACTIVE', 'Unit of measure is inactive');
      if (!unit.isBuiltIn && unit.usedAt === null) firstUse.push(unit);
    }

    if (firstUse.length) {
      const usedAt = new Date();
      for (const unit of firstUse) unit.usedAt = usedAt;
      await manager.save(firstUse);
    }
  }

  private async lockUnit(manager: EntityManager, id: string) {
    const unit = await manager.findOne(UnitOfMeasure, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!unit) throw new NotFoundException('Unit of measure not found');
    return unit;
  }
}

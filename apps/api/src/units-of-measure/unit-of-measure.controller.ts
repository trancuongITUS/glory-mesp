import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { allowLocalCatalogueWrites } from '../config/local-catalogue-writes.guard.js';
import {
  createUnitOfMeasureSchema,
  unitOfMeasureIdSchema,
  unitOfMeasureQuerySchema,
  parseUnitOfMeasureInput,
  updateUnitOfMeasureSchema,
} from './unit-of-measure.schemas.js';
import { UnitOfMeasureService } from './unit-of-measure.service.js';

const UnitOfMeasureWrites = allowLocalCatalogueWrites('MESP_UOM_LOCAL_WRITES');

@Controller('units-of-measure')
export class UnitOfMeasureController {
  constructor(
    @Inject(UnitOfMeasureService) private readonly units: UnitOfMeasureService,
  ) {}

  @Get()
  list(@Query() query: unknown) {
    return this.units.list(
      parseUnitOfMeasureInput(unitOfMeasureQuerySchema, query),
    );
  }

  @Get(':id')
  get(@Param('id') id: unknown) {
    return this.units.get(parseUnitOfMeasureInput(unitOfMeasureIdSchema, id));
  }

  @UseGuards(UnitOfMeasureWrites)
  @Post()
  create(@Body() body: unknown) {
    return this.units.create(
      parseUnitOfMeasureInput(createUnitOfMeasureSchema, body),
    );
  }

  @UseGuards(UnitOfMeasureWrites)
  @Patch(':id')
  update(@Param('id') id: unknown, @Body() body: unknown) {
    return this.units.update(
      parseUnitOfMeasureInput(unitOfMeasureIdSchema, id),
      parseUnitOfMeasureInput(updateUnitOfMeasureSchema, body),
    );
  }
}

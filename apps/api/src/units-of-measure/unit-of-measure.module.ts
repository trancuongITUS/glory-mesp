import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitOfMeasureController } from './unit-of-measure.controller.js';
import { UnitOfMeasure } from './unit-of-measure.entity.js';
import { UnitOfMeasureService } from './unit-of-measure.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UnitOfMeasure])],
  controllers: [UnitOfMeasureController],
  providers: [UnitOfMeasureService],
  exports: [UnitOfMeasureService],
})
export class UnitOfMeasureModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TerminusModule } from '@nestjs/terminus';
import { TypeOrmModule } from '@nestjs/typeorm';
import { type Environment, environmentConfig } from './config/environment.js';
import { CurrencyModule } from './currencies/currency.module.js';
import { CustomerModule } from './customers/customer.module.js';
import { databaseOptions } from './database/database-options.js';
import { HealthController } from './health/health.controller.js';
import { UnitOfMeasureModule } from './units-of-measure/unit-of-measure.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [environmentConfig] }),
    TypeOrmModule.forRootAsync({
      inject: [environmentConfig.KEY],
      useFactory: (environment: Environment) => ({
        ...databaseOptions(environment),
        autoLoadEntities: true,
      }),
    }),
    TerminusModule,
    CurrencyModule,
    CustomerModule,
    UnitOfMeasureModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

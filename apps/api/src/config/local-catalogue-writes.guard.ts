import { type CanActivate, Inject, mixin, type Type } from '@nestjs/common';
import {
  type CatalogueWriteFlag,
  type Environment,
  environmentConfig,
  localWritesEnabled,
} from './environment.js';

export function allowLocalCatalogueWrites(
  flag: CatalogueWriteFlag,
): Type<CanActivate> {
  class LocalCatalogueWritesGuard implements CanActivate {
    constructor(
      @Inject(environmentConfig.KEY) private readonly environment: Environment,
    ) {}

    canActivate() {
      return localWritesEnabled(this.environment, flag);
    }
  }

  return mixin(LocalCatalogueWritesGuard);
}

import {
  type ArgumentsHost,
  Catch,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

@Catch(QueryFailedError)
export class DeliveryAddressQueryErrorFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(DeliveryAddressQueryErrorFilter.name);

  override catch(_error: QueryFailedError, host: ArgumentsHost) {
    // QueryFailedError carries SQL parameters, including contact and search text.
    this.logger.error('Delivery address database query failed');
    super.catch(new InternalServerErrorException(), host);
  }
}

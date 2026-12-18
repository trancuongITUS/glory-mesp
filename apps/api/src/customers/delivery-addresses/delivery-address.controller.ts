import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { allowLocalCatalogueWrites } from '../../config/local-catalogue-writes.guard.js';
import { customerIdSchema } from '../customer.schemas.js';
import { DeliveryAddressQueryErrorFilter } from './delivery-address-query-error.filter.js';
import {
  createDeliveryAddressSchema,
  deliveryAddressIdSchema,
  deliveryAddressQuerySchema,
  parseDeliveryAddressInput,
  updateDeliveryAddressSchema,
} from './delivery-address.schemas.js';
import { DeliveryAddressService } from './delivery-address.service.js';

@UseFilters(DeliveryAddressQueryErrorFilter)
@UseGuards(allowLocalCatalogueWrites('MESP_CUSTOMER_LOCAL_WRITES'))
@Controller('customers/:customerId/delivery-addresses')
export class DeliveryAddressController {
  constructor(
    @Inject(DeliveryAddressService)
    private readonly addresses: DeliveryAddressService,
  ) {}

  @Get()
  list(@Param('customerId') customerId: unknown, @Query() query: unknown) {
    return this.addresses.list(
      parseDeliveryAddressInput(customerIdSchema, customerId),
      parseDeliveryAddressInput(deliveryAddressQuerySchema, query),
    );
  }

  @Get(':id')
  get(@Param('customerId') customerId: unknown, @Param('id') id: unknown) {
    return this.addresses.get(
      parseDeliveryAddressInput(customerIdSchema, customerId),
      parseDeliveryAddressInput(deliveryAddressIdSchema, id),
    );
  }

  @Post()
  create(@Param('customerId') customerId: unknown, @Body() body: unknown) {
    return this.addresses.create(
      parseDeliveryAddressInput(customerIdSchema, customerId),
      parseDeliveryAddressInput(createDeliveryAddressSchema, body),
    );
  }

  @Patch(':id')
  update(
    @Param('customerId') customerId: unknown,
    @Param('id') id: unknown,
    @Body() body: unknown,
  ) {
    return this.addresses.update(
      parseDeliveryAddressInput(customerIdSchema, customerId),
      parseDeliveryAddressInput(deliveryAddressIdSchema, id),
      parseDeliveryAddressInput(updateDeliveryAddressSchema, body),
    );
  }
}

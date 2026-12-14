import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  createCustomerSchema,
  customerIdSchema,
  customerQuerySchema,
  parseCustomerInput,
  updateCustomerSchema,
} from './customer.schemas.js';
import { CustomerService } from './customer.service.js';

@Controller('customers')
export class CustomerController {
  constructor(
    @Inject(CustomerService) private readonly customers: CustomerService,
  ) {}

  @Get()
  list(@Query() query: unknown) {
    return this.customers.list(parseCustomerInput(customerQuerySchema, query));
  }

  @Get(':id')
  get(@Param('id') id: unknown) {
    return this.customers.get(parseCustomerInput(customerIdSchema, id));
  }

  @Post()
  create(@Body() body: unknown) {
    return this.customers.create(
      parseCustomerInput(createCustomerSchema, body),
    );
  }

  @Patch(':id')
  update(@Param('id') id: unknown, @Body() body: unknown) {
    return this.customers.update(
      parseCustomerInput(customerIdSchema, id),
      parseCustomerInput(updateCustomerSchema, body),
    );
  }
}

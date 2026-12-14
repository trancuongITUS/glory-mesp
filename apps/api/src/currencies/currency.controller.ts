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
  createCurrencySchema,
  currencyIdSchema,
  currencyQuerySchema,
  parseCurrencyInput,
  updateCurrencySchema,
} from './currency.schemas.js';
import { CurrencyService } from './currency.service.js';

@Controller('currencies')
export class CurrencyController {
  constructor(
    @Inject(CurrencyService) private readonly currencies: CurrencyService,
  ) {}

  @Get()
  list(@Query() query: unknown) {
    return this.currencies.list(parseCurrencyInput(currencyQuerySchema, query));
  }

  @Get(':id')
  get(@Param('id') id: unknown) {
    return this.currencies.get(parseCurrencyInput(currencyIdSchema, id));
  }

  @Post()
  create(@Body() body: unknown) {
    return this.currencies.create(
      parseCurrencyInput(createCurrencySchema, body),
    );
  }

  @Patch(':id')
  update(@Param('id') id: unknown, @Body() body: unknown) {
    return this.currencies.update(
      parseCurrencyInput(currencyIdSchema, id),
      parseCurrencyInput(updateCurrencySchema, body),
    );
  }
}

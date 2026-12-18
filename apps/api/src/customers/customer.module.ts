import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomerController } from './customer.controller.js';
import { Customer } from './customer.entity.js';
import { CustomerService } from './customer.service.js';
import { DeliveryAddressController } from './delivery-addresses/delivery-address.controller.js';
import { DeliveryAddress } from './delivery-addresses/delivery-address.entity.js';
import { DeliveryAddressService } from './delivery-addresses/delivery-address.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Customer, DeliveryAddress])],
  controllers: [CustomerController, DeliveryAddressController],
  providers: [CustomerService, DeliveryAddressService],
  exports: [CustomerService],
})
export class CustomerModule {}

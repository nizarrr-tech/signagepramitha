import { Global, Module } from '@nestjs/common';
import { SignageGateway } from './signage.gateway';

@Global()
@Module({
  providers: [SignageGateway],
  exports: [SignageGateway],
})
export class GatewayModule {}

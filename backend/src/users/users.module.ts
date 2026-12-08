import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma.service';
import { RbacModule } from '../rbac/rbac.module';

@Module({
  imports:     [RbacModule],
  controllers: [UsersController],
  providers:   [UsersService, PrismaService],
  exports:     [UsersService],
})
export class UsersModule {}

import { Controller, Get, Post, Patch, Put, Delete, Param, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';
import { ScopedTenant } from '../common/decorators/scoped-tenant.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PaginationDto } from '../common/pagination.dto';
import {
  AssignRolesDto, ChangePasswordDto, CreateUserDto, SetUserScreenAccessDto, UpdateUserDto,
} from './dto/user.dto';
import { IsOptional, IsString } from 'class-validator';

class UserQueryDto extends PaginationDto {
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() isActive?: string;
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('user.manage')
  findAll(@ScopedTenant() tenantId: string | null, @Query() query: UserQueryDto) {
    return this.usersService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermission('user.manage')
  findOne(@Param('id') id: string, @ScopedTenant() tenantId: string | null) {
    return this.usersService.findOne(id, tenantId);
  }

  @Post()
  @RequirePermission('user.manage')
  create(
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateUserDto,
  ) {
    return this.usersService.create(tenantId, body, user.sub);
  }

  @Patch(':id')
  @RequirePermission('user.manage')
  update(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateUserDto,
  ) {
    return this.usersService.update(id, body, tenantId, user.sub);
  }

  @Delete(':id')
  @RequirePermission('user.manage')
  remove(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.usersService.softDelete(id, tenantId, user.sub);
  }

  @Post(':id/roles')
  @RequirePermission('user.manage')
  assignRoles(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: AssignRolesDto,
  ) {
    return this.usersService.assignRoles(id, body.roleIds, tenantId, user.sub);
  }

  @Put(':id/screens')
  @RequirePermission('user.manage')
  setScreenAccess(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
    @Body() body: SetUserScreenAccessDto,
  ) {
    return this.usersService.setScreenAccess(id, body.items, tenantId, user.sub);
  }

  @Post('change-password')
  changePassword(@CurrentUser() user: JwtPayload, @Body() body: ChangePasswordDto) {
    return this.usersService.changePassword(user.sub, body.oldPassword, body.newPassword);
  }

  @Post(':id/reset-password')
  @RequirePermission('user.manage')
  async resetPassword(
    @Param('id') id: string,
    @ScopedTenant() tenantId: string | null,
    @CurrentUser() user: JwtPayload,
  ) {
    const tempPw = await this.usersService.adminResetPassword(id, tenantId, user.sub);
    return { tempPassword: tempPw, message: 'Bagikan password sementara ini ke user. Hanya ditampilkan sekali.' };
  }
}

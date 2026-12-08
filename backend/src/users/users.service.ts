import {
  Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { PaginationDto, paginate } from '../common/pagination.dto';
import { CreateUserDto, ScreenAccessItemDto, UpdateUserDto } from './dto/user.dto';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'email', 'displayName'];

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async create(callerTenantId: string | null, body: CreateUserDto, actorUserId?: string) {
    const exists = await this.prisma.user.findUnique({ where: { email: body.email } });
    if (exists) throw new ConflictException('Email sudah digunakan');

    // Tenant-scoped admin can only create users in their own tenant
    const targetTenantId = callerTenantId !== null ? callerTenantId : (body.tenantId ?? null);

    const passwordHash = await argon2.hash(body.password);
    const user = await this.prisma.user.create({
      data: {
        email: body.email,
        passwordHash,
        displayName: body.displayName || '',
        tenantId: targetTenantId,
        isActive: true,
      },
    });

    if (body.roleIds?.length) {
      await this.prisma.userRole.createMany({
        data: body.roleIds.map(roleId => ({ userId: user.id, roleId })),
      });
    }

    await this.audit.log({
      tenantId: targetTenantId,
      userId: actorUserId,
      action: 'user.create',
      entityType: 'User',
      entityId: user.id,
      after: { email: user.email, displayName: user.displayName, tenantId: targetTenantId },
    });

    return this.findOne(user.id, callerTenantId);
  }

  async findAll(
    tenantId: string | null,
    query: PaginationDto & { search?: string; isActive?: string },
  ) {
    const { page, limit, sort, order, search, isActive } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (search) {
      where.OR = [
        { email: { contains: search } },
        { displayName: { contains: search } },
      ];
    }
    if (isActive === 'true') where.isActive = true;
    if (isActive === 'false') where.isActive = false;

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: {
          roles: { include: { role: true } },
          screenAccess: true,
        },
        orderBy: { [safeSort]: order },
        skip:    (page - 1) * limit,
        take:    limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(data.map(u => this.sanitize(u)), total, page, limit);
  }

  async findOne(id: string, callerTenantId?: string | null) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
        screenAccess: true,
      },
    });
    if (!user) throw new NotFoundException(`User ${id} tidak ditemukan`);
    if (callerTenantId && user.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    return this.sanitize(user);
  }

  async update(id: string, body: UpdateUserDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(id, callerTenantId);
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(body.displayName !== undefined && { displayName: body.displayName }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
      include: { roles: { include: { role: true } }, screenAccess: true },
    });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'user.update',
      entityType: 'User',
      entityId: id,
      before: { displayName: existing.displayName, isActive: existing.isActive },
      after: { displayName: updated.displayName, isActive: updated.isActive },
    });

    return this.sanitize(updated);
  }

  async softDelete(id: string, callerTenantId: string | null, actorUserId?: string) {
    return this.update(id, { isActive: false }, callerTenantId, actorUserId);
  }

  async assignRoles(userId: string, roleIds: string[], callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(userId, callerTenantId);
    const beforeRoles = existing.roles.map((ur: any) => ur.roleId);

    await this.prisma.userRole.deleteMany({ where: { userId } });
    if (roleIds.length) {
      await this.prisma.userRole.createMany({
        data: roleIds.map(roleId => ({ userId, roleId })),
      });
    }

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'user.roles.assign',
      entityType: 'User',
      entityId: userId,
      before: { roleIds: beforeRoles },
      after: { roleIds },
    });

    return this.findOne(userId, callerTenantId);
  }

  async setScreenAccess(
    userId: string,
    items: ScreenAccessItemDto[],
    callerTenantId: string | null,
    actorUserId?: string,
  ) {
    const existing = await this.findOne(userId, callerTenantId);
    await this.prisma.userScreenAccess.deleteMany({ where: { userId } });
    if (items.length) {
      await this.prisma.userScreenAccess.createMany({
        data: items.map(i => ({ userId, scopeType: i.scopeType, targetId: i.targetId })),
        skipDuplicates: true,
      });
    }
    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'user.screens.assign',
      entityType: 'User',
      entityId: userId,
      before: { items: existing.screenAccess },
      after: { items },
    });
    return this.findOne(userId, callerTenantId);
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException();
    const valid = await argon2.verify(user.passwordHash, oldPassword);
    if (!valid) throw new BadRequestException('Password lama tidak benar');
    const passwordHash = await argon2.hash(newPassword);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });

    await this.audit.log({
      tenantId: user.tenantId,
      userId,
      action: 'user.password.change',
      entityType: 'User',
      entityId: userId,
    });
  }

  async adminResetPassword(userId: string, callerTenantId: string | null, actorUserId?: string): Promise<string> {
    const existing = await this.findOne(userId, callerTenantId);
    const tempPassword = crypto.randomBytes(8).toString('hex');
    const passwordHash = await argon2.hash(tempPassword);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });

    await this.audit.log({
      tenantId: existing.tenantId,
      userId: actorUserId,
      action: 'user.password.reset',
      entityType: 'User',
      entityId: userId,
    });

    return tempPassword;
  }

  private sanitize(user: any) {
    const { passwordHash, ...rest } = user;
    return rest;
  }
}

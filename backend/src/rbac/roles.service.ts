import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { PaginationDto, paginate } from '../common/pagination.dto';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'name'];

@Injectable()
export class RolesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async findAll(tenantId: string | null, query: PaginationDto & { search?: string }) {
    const { page, limit, sort, order, search } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = tenantId
      ? { OR: [{ tenantId }, { tenantId: null }] }
      : {};
    if (search) {
      where.name = { contains: search };
    }
    const [data, total] = await Promise.all([
      this.prisma.role.findMany({
        where,
        include: { permissions: { include: { permission: true } } },
        orderBy: { [safeSort]: order },
        skip:    (page - 1) * limit,
        take:    limit,
      }),
      this.prisma.role.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string, callerTenantId?: string | null) {
    const role = await this.prisma.role.findUnique({
      where:   { id },
      include: { permissions: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException(`Role ${id} tidak ditemukan`);
    if (callerTenantId && role.tenantId !== null && role.tenantId !== callerTenantId) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    return role;
  }

  async create(tenantId: string | null, body: CreateRoleDto, actorUserId?: string) {
    const existing = await this.prisma.role.findFirst({
      where: { tenantId: tenantId ?? null, name: body.name.trim() },
    });
    if (existing) throw new ConflictException(`Role '${body.name}' sudah ada`);

    const created = await this.prisma.role.create({
      data: { tenantId, name: body.name.trim(), description: body.description || '' },
      include: { permissions: { include: { permission: true } } },
    });
    await this.audit.log({
      tenantId,
      userId: actorUserId,
      action: 'role.create',
      entityType: 'Role',
      entityId: created.id,
      after: { name: created.name, description: created.description },
    });
    return created;
  }

  async update(id: string, body: UpdateRoleDto, callerTenantId: string | null, actorUserId?: string) {
    const role = await this.findOne(id, callerTenantId);
    if (role.isSystem) throw new BadRequestException('System roles cannot be modified');
    if (callerTenantId && role.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot modify role outside your tenant');
    }

    const updated = await this.prisma.role.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.description !== undefined && { description: body.description }),
      },
      include: { permissions: { include: { permission: true } } },
    });
    await this.audit.log({
      tenantId: role.tenantId,
      userId: actorUserId,
      action: 'role.update',
      entityType: 'Role',
      entityId: id,
      before: { name: role.name, description: role.description },
      after: { name: updated.name, description: updated.description },
    });
    return updated;
  }

  async delete(id: string, callerTenantId: string | null, actorUserId?: string) {
    const role = await this.findOne(id, callerTenantId);
    if (role.isSystem) throw new BadRequestException('System roles cannot be deleted');
    if (callerTenantId && role.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot delete role outside your tenant');
    }

    await this.prisma.role.delete({ where: { id } });
    await this.audit.log({
      tenantId: role.tenantId,
      userId: actorUserId,
      action: 'role.delete',
      entityType: 'Role',
      entityId: id,
      before: { name: role.name },
    });
    return { message: 'Role deleted', id };
  }

  async setPermissions(
    roleId: string,
    permissionKeys: string[],
    callerTenantId: string | null,
    actorUserId?: string,
  ) {
    const role = await this.findOne(roleId, callerTenantId);
    if (role.isSystem) throw new BadRequestException('System roles cannot be modified');
    if (callerTenantId && role.tenantId !== callerTenantId) {
      throw new ForbiddenException('Cannot modify role outside your tenant');
    }

    const beforeKeys = role.permissions.map(rp => rp.permission.key);
    const permissions = await this.prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
    });

    await this.prisma.rolePermission.deleteMany({ where: { roleId } });
    if (permissions.length) {
      await this.prisma.rolePermission.createMany({
        data: permissions.map(p => ({ roleId, permissionId: p.id })),
      });
    }

    const updated = await this.findOne(roleId);
    await this.audit.log({
      tenantId: role.tenantId,
      userId: actorUserId,
      action: 'role.permissions.update',
      entityType: 'Role',
      entityId: roleId,
      before: { permissionKeys: beforeKeys },
      after: { permissionKeys: updated.permissions.map(rp => rp.permission.key) },
    });
    return updated;
  }
}

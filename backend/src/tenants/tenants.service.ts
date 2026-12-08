import {
  Injectable, NotFoundException, ForbiddenException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import { paginate } from '../common/pagination.dto';
import { CreateTenantDto, TenantQueryDto, UpdateTenantDto } from './dto/tenant.dto';

const ALLOWED_SORTS = ['createdAt', 'updatedAt', 'name', 'id'];

@Injectable()
export class TenantsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async findAll(callerTenantId: string | null, query: TenantQueryDto) {
    const { page, limit, sort, order, search } = query;
    const safeSort = ALLOWED_SORTS.includes(sort) ? sort : 'createdAt';
    const where: any = callerTenantId ? { id: callerTenantId } : {};
    if (search) {
      where.OR = [
        { id: { contains: search } },
        { name: { contains: search } },
        { slug: { contains: search } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        orderBy: { [safeSort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.tenant.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string, callerTenantId: string | null) {
    if (callerTenantId && callerTenantId !== id) {
      throw new ForbiddenException('Access across tenant boundary is forbidden');
    }
    const tenant = await this.prisma.tenant.findFirst({
      where: { OR: [{ id }, { slug: id.toLowerCase() }] },
    });
    if (!tenant) throw new NotFoundException(`Tenant ${id} tidak ditemukan`);
    return tenant;
  }

  async create(body: CreateTenantDto, callerTenantId: string | null, actorUserId?: string) {
    if (callerTenantId !== null) {
      throw new ForbiddenException('Only Super Admin can create new tenants');
    }
    const existing = await this.prisma.tenant.findUnique({ where: { id: body.id } });
    if (existing) throw new ConflictException(`Tenant ${body.id} sudah ada`);

    const name = body.name || body.description || body.id;
    const slug = (body.slug || body.id).toLowerCase();
    const tenant = await this.prisma.tenant.create({
      data: { id: body.id, name, slug, isActive: true },
    });

    // Provision default content & queue slots for the new tenant
    await this.prisma.signageContent.create({
      data: {
        tenantId: tenant.id,
        videoUrls: JSON.stringify([]),
        slideUrls: JSON.stringify([]),
        runningText: name,
        scheduleTable: JSON.stringify([]),
        backgroundUrl: '',
        layoutConfig: JSON.stringify({}),
        clinicName: name,
        themeColor: '#dc2626',
        status: 'PUBLISHED',
      },
    });
    for (let i = 1; i <= 5; i++) {
      await this.prisma.queueSlot.create({
        data: { tenantId: tenant.id, slotNumber: i, loketName: `Loket ${i}`, currentNumber: '000' },
      });
    }

    await this.audit.log({
      tenantId: tenant.id,
      userId: actorUserId,
      action: 'tenant.create',
      entityType: 'Tenant',
      entityId: tenant.id,
      after: tenant,
    });

    return tenant;
  }

  async update(id: string, body: UpdateTenantDto, callerTenantId: string | null, actorUserId?: string) {
    const existing = await this.findOne(id, callerTenantId);
    const updated = await this.prisma.tenant.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
    });

    await this.audit.log({
      tenantId: existing.id,
      userId: actorUserId,
      action: 'tenant.update',
      entityType: 'Tenant',
      entityId: existing.id,
      before: existing,
      after: updated,
    });

    return updated;
  }
}

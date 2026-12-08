import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { PaginationDto, paginate } from '../common/pagination.dto';

export interface AuditParams {
  tenantId?:   string | null;
  userId?:     string | null;
  action:      string;
  entityType?: string;
  entityId?:   string;
  ipAddress?:  string;
  userAgent?:  string;
  before?:     any;
  after?:      any;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(params: AuditParams): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        tenantId:   params.tenantId   ?? null,
        userId:     params.userId     ?? null,
        action:     params.action,
        entityType: params.entityType ?? null,
        entityId:   params.entityId   ?? null,
        ipAddress:  params.ipAddress  ?? null,
        userAgent:  params.userAgent  ?? null,
        before:     params.before ? JSON.stringify(params.before) : null,
        after:      params.after  ? JSON.stringify(params.after)  : null,
      },
    }).catch(() => {}); // never throw from audit log
  }

  async findAll(query: PaginationDto & {
    tenantId?: string; action?: string; userId?: string;
    from?: string; to?: string;
  }) {
    const { page, limit, order, tenantId, action, userId, from, to } = query;
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (action)   where.action   = { contains: action };
    if (userId)   where.userId   = userId;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to)   where.createdAt.lte = new Date(to);
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { user: { select: { email: true, displayName: true } } },
        orderBy: { createdAt: order },
        skip:    (page - 1) * limit,
        take:    limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginate(data, total, page, limit);
  }
}

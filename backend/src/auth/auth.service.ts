import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../audit/audit.service';
import * as argon2 from 'argon2';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { JwtPayload } from '../common/decorators/current-user.decorator';

const logger = new Logger('AuthService');
const BCRYPT_ROUNDS = 10;
const REFRESH_EXPIRY_DAYS = 7;

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function generateRawPassword(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz';
  let r = '';
  for (let i = 0; i < length; i++) r += chars[Math.floor(Math.random() * chars.length)];
  return r.slice(0, 4) + '-' + r.slice(4);
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private audit: AuditService,
  ) {}

  async login(email: string, password: string, ip?: string, ua?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Kredensial tidak valid');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Kredensial tidak valid');

    const { accessToken, refreshToken, refreshExpiry } = await this.issueTokens(user);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: sha256(refreshToken),
        userId:    user.id,
        expiresAt: refreshExpiry,
      },
    });

    await this.audit.log({
      userId: user.id,
      tenantId: user.tenantId,
      action: 'auth.login',
      entityType: 'User',
      entityId: user.id,
      ipAddress: ip,
      userAgent: ua,
      after: { email: user.email },
    });

    return { accessToken, refreshToken, user: this.publicUser(user) };
  }

  async refresh(rawRefreshToken: string) {
    const hash = sha256(rawRefreshToken);
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });

    if (!record || record.revokedAt || record.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token tidak valid atau sudah kadaluarsa');
    }

    await this.prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: record.userId },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });
    if (!user || !user.isActive) throw new UnauthorizedException();

    const { accessToken, refreshToken, refreshExpiry } = await this.issueTokens(user);
    await this.prisma.refreshToken.create({
      data: { tokenHash: sha256(refreshToken), userId: user.id, expiresAt: refreshExpiry },
    });

    return { accessToken, refreshToken, user: this.publicUser(user) };
  }

  async logout(rawRefreshToken: string, user?: JwtPayload, ip?: string, ua?: string) {
    if (rawRefreshToken) {
      const hash = sha256(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: hash },
        data:  { revokedAt: new Date() },
      });
    }
    if (user?.sub) {
      await this.audit.log({
        userId: user.sub,
        tenantId: user.tenantId,
        action: 'auth.logout',
        entityType: 'User',
        entityId: user.sub,
        ipAddress: ip,
        userAgent: ua,
      });
    }
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });
    if (!user || !user.isActive) throw new UnauthorizedException();
    return this.publicUser(user);
  }

  async verifyCmsPassword(candidate: string): Promise<boolean> {
    const record = await this.prisma.cmsPassword.findFirst({ orderBy: { createdAt: 'desc' } });
    if (!record) return false;

    if (!record.password.startsWith('$2b$') && !record.password.startsWith('$2a$')) {
      logger.warn('Plain-text CMS password detected — auto-upgrading to bcrypt');
      if (candidate.trim() === record.password) {
        const hash = await bcrypt.hash(candidate.trim(), BCRYPT_ROUNDS);
        await this.prisma.cmsPassword.update({ where: { id: record.id }, data: { password: hash } });
        return true;
      }
      return false;
    }
    return bcrypt.compare(candidate.trim(), record.password);
  }

  async generateCmsPassword(): Promise<{ plaintext: string; createdAt: Date }> {
    const plaintext = generateRawPassword();
    const hash = await bcrypt.hash(plaintext, BCRYPT_ROUNDS);
    await this.prisma.cmsPassword.deleteMany({});
    const r = await this.prisma.cmsPassword.create({ data: { password: hash } });
    logger.log('CMS password rotated');
    return { plaintext, createdAt: r.createdAt };
  }

  async getCmsPasswordRecord(): Promise<{ createdAt: Date } | null> {
    return this.prisma.cmsPassword.findFirst({ orderBy: { createdAt: 'desc' } });
  }

  private async issueTokens(user: any) {
    const permissions = this.extractPermissions(user);
    const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub:         user.id,
      email:       user.email,
      displayName: user.displayName,
      tenantId:    user.tenantId,
      roles:       user.roles.map((ur: any) => ur.role.name),
      permissions,
    };
    const accessToken   = this.jwt.sign(payload);
    const rawRefresh    = crypto.randomBytes(48).toString('hex');
    const refreshExpiry = new Date(Date.now() + REFRESH_EXPIRY_DAYS * 86400 * 1000);
    return { accessToken, refreshToken: rawRefresh, refreshExpiry };
  }

  private extractPermissions(user: any): string[] {
    const perms = new Set<string>();
    for (const ur of user.roles) {
      for (const rp of ur.role.permissions) {
        perms.add(rp.permission.key);
      }
    }
    return [...perms];
  }

  private publicUser(user: any) {
    return {
      id:          user.id,
      email:       user.email,
      displayName: user.displayName,
      tenantId:    user.tenantId,
      isActive:    user.isActive,
      roles:       user.roles.map((ur: any) => ur.role.name),
      permissions: this.extractPermissions(user),
    };
  }
}

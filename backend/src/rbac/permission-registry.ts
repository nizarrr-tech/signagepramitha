import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

export interface PermissionDef {
  key:         string;
  description: string;
  module:      string;
}

@Injectable()
export class PermissionRegistry implements OnApplicationBootstrap {
  private readonly logger = new Logger('PermissionRegistry');
  private readonly definitions = new Map<string, PermissionDef>();

  constructor(private prisma: PrismaService) {}

  /** Called by each module's onModuleInit to declare its permission keys */
  declare(perms: PermissionDef[]) {
    for (const p of perms) {
      this.definitions.set(p.key, p);
    }
  }

  getAll(): PermissionDef[] {
    return [...this.definitions.values()];
  }

  /** Sync all declared permissions to the DB (upsert — never deletes) */
  async onApplicationBootstrap() {
    const defs = this.getAll();
    if (!defs.length) return;

    for (const def of defs) {
      await this.prisma.permission.upsert({
        where:  { key: def.key },
        update: { description: def.description, module: def.module },
        create: { key: def.key, description: def.description, module: def.module },
      });
    }
    this.logger.log(`Synced ${defs.length} permission keys to DB`);
  }
}

import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthGuard, Roles } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';

function parseDate(value: string | undefined, name: string): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`${name} must be an ISO date`);
  return d;
}

@Controller('reports')
@UseGuards(AuthGuard)
@Roles(Role.ADMIN)
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  /** Failure counts from FAIL timeline events, optionally within [from, to]. */
  @Get('failures')
  async failures(@Query('from') from?: string, @Query('to') to?: string) {
    const where = {
      type: 'FAIL',
      createdAt: { gte: parseDate(from, 'from'), lte: parseDate(to, 'to') },
    };
    const [byReason, byActor] = await Promise.all([
      this.prisma.orderEvent.groupBy({ by: ['reason'], where, _count: { _all: true } }),
      this.prisma.orderEvent.groupBy({ by: ['actorId'], where, _count: { _all: true } }),
    ]);
    const ids = byActor.map((r) => r.actorId).filter((id): id is string => !!id);
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
    const nameOf = new Map(users.map((x) => [x.id, x.name]));

    return {
      byReason: byReason
        .filter((r) => r.reason)
        .map((r) => ({ reason: r.reason, count: r._count._all }))
        .sort((a, b) => b.count - a.count),
      byDriver: byActor
        .filter((r) => r.actorId)
        .map((r) => ({ driverId: r.actorId, driverName: nameOf.get(r.actorId!) ?? 'Unknown', count: r._count._all }))
        .sort((a, b) => b.count - a.count),
    };
  }
}

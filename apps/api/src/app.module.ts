import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { InvalidTransitionFilter } from './common/http-exception.filter';
import { AppConfigModule } from './config.module';
import { HealthController } from './health.controller';
import { OrdersModule } from './orders/orders.module';
import { PrismaModule } from './prisma/prisma.service';

@Module({
  imports: [AppConfigModule, PrismaModule, AuthModule, OrdersModule],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: InvalidTransitionFilter }],
})
export class AppModule {}

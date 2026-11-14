import { FailureReason } from '@prisma/client';
import { IsEnum, IsLatitude, IsLongitude, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export const E164 = /^\+[1-9]\d{7,14}$/;

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  customerName!: string;

  @Matches(E164, { message: 'customerPhone must be E.164, e.g. +966511111111' })
  customerPhone!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @IsLatitude()
  lat?: number;

  @IsOptional()
  @IsLongitude()
  lng?: number;
}

export class AssignDto {
  @IsString()
  @IsNotEmpty()
  driverId!: string;
}

export class FailDto {
  @IsEnum(FailureReason)
  reason!: FailureReason;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

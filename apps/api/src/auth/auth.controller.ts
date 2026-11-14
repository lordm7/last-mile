import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { IsString, Matches, MinLength } from 'class-validator';
import { AuthService } from './auth.service';

class LoginDto {
  @Matches(/^\+[1-9]\d{7,14}$/, { message: 'phone must be E.164, e.g. +966500000001' })
  phone!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.phone, dto.password);
  }
}

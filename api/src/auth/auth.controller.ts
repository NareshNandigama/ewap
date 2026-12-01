import { RateLimitGuard } from '../rate-limit/rate-limit.guard.js';
import { Body, Controller, Get, Header, Post, UseGuards } from '@nestjs/common';

import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

import { AuthService } from './auth.service.js';
import { GoogleOAuthService } from './google-oauth.service.js';
import {
  GoogleOAuthExchangeDto,
  GoogleOAuthStartDto,
} from './dto/google-oauth.dto.js';

@Controller('auth')
@UseGuards(RateLimitGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly googleOAuth: GoogleOAuthService,
  ) {}

  @Get('google')
  @Header('Cache-Control', 'no-store')
  googleStatus() {
    return { enabled: this.googleOAuth.enabled };
  }

  @Post('google/start')
  @Header('Cache-Control', 'no-store')
  googleStart(@Body() dto: GoogleOAuthStartDto) {
    return this.googleOAuth.start(dto);
  }

  @Post('google/exchange')
  @Header('Cache-Control', 'no-store')
  googleExchange(@Body() dto: GoogleOAuthExchangeDto) {
    return this.googleOAuth.exchange(dto);
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.email, loginDto.password);
  }

  @Post('demo')
  demoLogin() {
    return this.authService.demoLogin();
  }
}

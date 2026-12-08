import {
  Controller, Post, Get, Body, Req, Res, UnauthorizedException,
  Headers, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response, CookieOptions } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LegacyVerifyDto } from './dto/legacy-verify.dto';
import { LoginResponseDto, RefreshResponseDto } from './dto/token-response.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, JwtPayload } from '../common/decorators/current-user.decorator';

const COOKIE_NAME = 'refreshToken';

function getCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure:   isProd,
    sameSite: isProd ? 'none' : 'lax',
    path:     '/api/auth',
    maxAge:   7 * 24 * 60 * 60 * 1000,
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
}

@ApiTags('Auth')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiOkResponse({ type: LoginResponseDto })
  async login(@Body() body: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = req.ip || req.socket?.remoteAddress;
    const ua = req.headers['user-agent'];
    const result = await this.authService.login(body.email, body.password, ip, ua);

    res.cookie(COOKIE_NAME, result.refreshToken, getCookieOptions());
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  @ApiOkResponse({ type: RefreshResponseDto })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawToken = req.cookies?.[COOKIE_NAME];
    if (!rawToken) throw new UnauthorizedException('No refresh token');

    const result = await this.authService.refresh(rawToken);
    res.cookie(COOKIE_NAME, result.refreshToken, getCookieOptions());
    return { accessToken: result.accessToken, user: result.user };
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: JwtPayload,
  ) {
    const rawToken = req.cookies?.[COOKIE_NAME];
    const ip = req.ip || req.socket?.remoteAddress;
    const ua = req.headers['user-agent'];
    await this.authService.logout(rawToken, user, ip, ua);
    res.clearCookie(COOKIE_NAME, { ...getCookieOptions(), maxAge: 0 });
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() user: JwtPayload) {
    return this.authService.me(user.sub);
  }

  /** @deprecated Use JWT login instead */
  @Public()
  @Post('verify')
  async verify(@Body() body: LegacyVerifyDto) {
    const ok = await this.authService.verifyCmsPassword(body.password);
    if (!ok) throw new UnauthorizedException('Password salah');
    return { ok: true, message: 'Akses diberikan' };
  }

  /** @deprecated Admin secret endpoint */
  @Public()
  @Get('password')
  async getPassword(@Headers('x-admin-secret') secret: string) {
    this.checkAdminSecret(secret);
    const r = await this.authService.getCmsPasswordRecord();
    if (!r) return { password: null, message: 'Belum ada password — gunakan /generate' };
    return { createdAt: r.createdAt, message: 'Password ada di DB (hashed)' };
  }

  /** @deprecated */
  @Public()
  @Post('generate')
  async generate(@Headers('x-admin-secret') secret: string) {
    this.checkAdminSecret(secret);
    const r = await this.authService.generateCmsPassword();
    return { password: r.plaintext, createdAt: r.createdAt, message: 'Password baru dibuat' };
  }

  private checkAdminSecret(secret: string) {
    const expected = process.env.ADMIN_SECRET;
    if (!expected || secret !== expected) throw new UnauthorizedException('Akses ditolak');
  }
}

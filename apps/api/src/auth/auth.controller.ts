import { ApiTags } from '@nestjs/swagger';
import { Doc } from '../common/doc';
import { TokenDto, UserDto } from '../common/responses';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Public } from './auth.decorators';
import { LoginDto, RefreshDto, RegisterDto } from './auth.dto';
import { AuthService } from './auth.service';

@ApiTags('Contas')
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('auth/register')
  @Doc('Cadastrar aluno', { ok: UserDto, status: 201, errors: [400, 403, 409, 429], description: 'Cria sempre um aluno. Desativado na demonstração.' })
  register(@Body() body: RegisterDto) {
    return this.auth.register(body);
  }

  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/login')
  @Doc('Entrar', { ok: TokenDto, errors: [400, 401, 429], description: 'Devolve um token válido por 1 hora.' })
  login(@Body() body: LoginDto) {
    return this.auth.login(body);
  }

  @Public()
  @HttpCode(200)
  @Post('auth/refresh')
  @Doc('Renovar a sessão', { ok: TokenDto, errors: [400, 401, 429], description: 'Troca o token de renovação por um novo par. A sessão dura 7 dias.' })
  refresh(@Body() body: RefreshDto) {
    return this.auth.refresh(body.refreshToken);
  }

  @Public()
  @HttpCode(204)
  @Post('auth/logout')
  @Doc('Sair', { status: 204, errors: [400, 429] })
  logout(@Body() body: RefreshDto) {
    return this.auth.logout(body.refreshToken);
  }

  @Get('me')
  @Doc('Meu perfil', { ok: UserDto, role: 'ANY' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}

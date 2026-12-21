import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Env, ENV } from '../common/env';
import { hash, verify } from 'argon2';
import { eq } from 'drizzle-orm';
import { AppError } from '../common/errors';
import { Db, DB } from '../db/db';
import { isUniqueViolation } from '../db/errors';
import { users } from '../db/schema';
import { Clock } from '../common/clock';
import { createSession, revokeSession, rotateSession } from './sessions';
import { LoginDto, RegisterDto } from './auth.dto';

const profile = { id: users.id, name: users.name, email: users.email, role: users.role };
// usado quando o e-mail não existe, para a resposta levar o mesmo tempo
const dummyHash = hash('senha-que-ninguem-usa');

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  async register({ name, email, password }: RegisterDto) {
    // na demonstração nada de visitante é guardado nem aparece na caixa de saída
    if (this.env.DEMO_MODE) {
      throw new AppError(403, 'REGISTRATION_DISABLED', 'Cadastro desativado na demonstração.');
    }
    try {
      const [user] = await this.db
        .insert(users)
        .values({ name, email, passwordHash: await hash(password) })
        .returning(profile);
      return user;
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, 'EMAIL_TAKEN', 'E-mail já cadastrado.');
      throw error;
    }
  }

  async login({ email, password }: LoginDto) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    const valid = await verify(user?.passwordHash ?? (await dummyHash), password);
    if (!user || !valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
    }
    const refreshToken = await createSession(this.db, user.id, this.clock.now());
    return { accessToken: await this.accessToken(user.id, user.role), refreshToken };
  }

  async refresh(token: string) {
    const { userId, role, refreshToken } = await rotateSession(this.db, token, this.clock.now());
    return { accessToken: await this.accessToken(userId, role), refreshToken };
  }

  logout(token: string) {
    return revokeSession(this.db, token, this.clock.now());
  }

  private accessToken(sub: string, role: string) {
    return this.jwt.signAsync({ sub, role });
  }

  async me(id: string) {
    const [user] = await this.db.select(profile).from(users).where(eq(users.id, id));
    if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Usuário não existe mais.');
    return user;
  }
}

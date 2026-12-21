export const ACCESS = 'tombo_access';
export const REFRESH = 'tombo_refresh';
export type Tokens = { accessToken: string; refreshToken: string };

const base = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};
// o token de acesso vale 1 h: o cookie vence antes, para a renovação acontecer a tempo
export const ACCESS_OPTIONS = { ...base, maxAge: 55 * 60 };
export const REFRESH_OPTIONS = { ...base, maxAge: 7 * 24 * 60 * 60 };

export const clientIp = (headers: Headers) =>
  headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim();

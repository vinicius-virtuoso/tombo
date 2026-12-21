import { NextRequest, NextResponse } from 'next/server';
import { ACCESS, ACCESS_OPTIONS, clientIp, REFRESH, REFRESH_OPTIONS, Tokens } from '@/lib/cookies';
import { request as api } from '@/lib/http';

/** Renova a sessão antes da página: Server Components não podem gravar cookies. */
export async function proxy(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH)?.value;
  if (request.cookies.has(ACCESS) || !refreshToken) return NextResponse.next();

  const res = await api<Tokens>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
    clientIp: clientIp(request.headers),
  });

  if (res.ok) {
    // a página desta mesma requisição já precisa enxergar o token novo
    request.cookies.set(ACCESS, res.data.accessToken);
    request.cookies.set(REFRESH, res.data.refreshToken);
    const response = NextResponse.next({ request });
    response.cookies.set(ACCESS, res.data.accessToken, ACCESS_OPTIONS);
    response.cookies.set(REFRESH, res.data.refreshToken, REFRESH_OPTIONS);
    return response;
  }

  const response = NextResponse.next();
  // só a API pode encerrar a sessão; falha de rede não desloga
  if (res.status === 401) response.cookies.delete(REFRESH);
  return response;
}

export const config = { matcher: ['/aluno/:path*', '/biblioteca/:path*', '/entrar'] };

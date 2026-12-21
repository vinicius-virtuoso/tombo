# Tombo Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Landing comercial para bibliotecas escolares e telas de aluno e bibliotecário, com login por cookie no servidor.

**Architecture:** `apps/web` (Next.js) é um BFF: o navegador fala só com ele, e ele chama a API com o token guardado em cookie `httpOnly`. A API ganha renovação de sessão, busca e o IP do visitante vindo de um proxy confiável.

**Tech Stack:** o que já existe, mais Next.js 16, Tailwind 4, openapi-typescript 7, Vitest, Playwright 1.

**Spec:** `docs/superpowers/specs/2026-12-20-tombo-frontend-design.md`

## Global Constraints

- **Identidade:** nada do portfólio (nem Inter, nem JetBrains Mono, nem seus botões, animações ou destaques). Fundo `#fdfdfb` com pautas `#cfe0f5`, texto `#1c2b6b`, marca-texto `#ffe45c`, alerta `#e5383b`. Gochi Hand só na landing e em títulos; Lexend no resto. Só tema claro.
- Referência visual: direção D em `docs/design/direcoes-visuais.html`.
- A landing não inventa clientes, depoimentos, números ou preços.
- Tokens nunca chegam ao JavaScript do navegador: cookies `httpOnly`, `SameSite=Lax`, `Secure` em produção.
- Erros mostram a `message` da API; o `code` decide o comportamento. Atraso nunca indicado só por cor.
- Funciona em 375 px e por teclado; respeita `prefers-reduced-motion`.
- Antes de codar no Next, ler o guia em `node_modules/next/dist/docs/`. Usar as skills `frontend-design`, `accessibility`, `react-patterns`, `transitions-dev` e o registro React Bits quando houver componente animado.
- Valem as restrições do plano da API (TDD, `Clock`, erros `{code,message}`, commits sem coautoria, nada publicado sem pedido).

## Review Focus

- Clique duplo em pedir, entregar ou devolver: botão desabilitado; um segundo pedido mostra a mensagem de 409. (Tasks 5 e 6)
- Demonstração reiniciada com a pessoa logada: volta para `/entrar`, sem laço de redirecionamento. (Task 4)
- Várias requisições renovando a sessão ao mesmo tempo: ninguém é deslogado. (Task 1)
- Aluno abrindo `/biblioteca`, ou o contrário: redirecionado. (Task 4)
- API dormindo ou fora do ar: aviso legível, não tela de erro do framework. (Task 4)

---

### Task 1: Renovação de sessão (API)

**Files:** Create `apps/api/src/auth/sessions.ts`, migration; Modify `db/schema.ts`, `auth/{service,controller,dto}`, `demo/demo.service.ts`, `jobs/sweep.service.ts`, `common/responses.ts`; Test `test/sessions.e2e-spec.ts`.

**Interfaces (Produces):** tabela `sessions(id, userId → users ON DELETE CASCADE, tokenHash único, expiresAt, replacedAt?, revokedAt?)`. `POST /auth/login` → `{ accessToken, refreshToken }`; `POST /auth/refresh {refreshToken}` → o mesmo formato; `POST /auth/logout {refreshToken}` → 204. Token opaco de 32 bytes, guardado como SHA-256, validade de 7 dias.

- [x] Testes: refresh devolve par novo que abre `/me`; o token antigo ainda funciona aos 30 s e dá 401 `SESSION_EXPIRED` aos 31 s; duas chamadas em paralelo → duas 200; expirado aos 7 dias; depois do logout → 401; banco não contém o token em claro; o papel vem do banco no refresh; a varredura apaga sessões vencidas; o reset da demo apaga as sessões.
- [x] Falha; implementar; `pnpm db:generate`; passa; `pnpm openapi`.
- [x] Commit `feat: renovação de sessão com rotação de token`.

### Task 2: Busca de livros (API)

**Files:** Modify `books/{dto,service}`; Test `test/books.e2e-spec.ts`.

**Interfaces:** `GET /books?q=&limit=&offset=`; `q` até 100 caracteres, casa título ou autor com `ILIKE`; `total` considera o filtro.

- [x] Testes: acha por trecho do título e do autor em outra caixa; `%` e `_` são texto literal; `q` vazio lista tudo; `total` filtrado.
- [x] Falha; implementar; passa; `pnpm openapi`. Commit `feat: busca de livros`.

### Task 3: IP do visitante atrás do Next.js (API)

**Files:** Modify `common/env.ts`, `auth/throttle.guard.ts`, `.env.example`, `render.yaml`; Test `test/proxy.e2e-spec.ts`.

**Interfaces:** env `PROXY_SECRET` (opcional, mín. 32). Cabeçalhos `x-proxy-secret` e `x-client-ip`. Chave do limite: usuário logado; senão `x-client-ip` se o segredo conferir (`timingSafeEqual`); senão `req.ip`.

- [x] Testes: 11 logins do mesmo IP repassado → 429; outro IP repassado passa; sem segredo ou com segredo errado, o cabeçalho é ignorado.
- [x] Falha; implementar; passa. Commit `feat: limite por visitante atrás do proxy`.

### Task 4: App web, identidade e sessão

**Files:** Create `apps/web/**` (porta 3001): `app/layout.tsx`, `app/globals.css`, `components/ui/{Button,Field,Notice}.tsx`, `lib/{api.ts,session.ts,api-types.ts}`, `proxy.ts`, `app/entrar/`, `app/{aluno,biblioteca}/layout.tsx`, `app/error.tsx`; Modify `turbo.json`, `.env.example`, `ci.yml`; Test `lib/*.test.ts`.

**Interfaces (Produces):**
- env `API_URL`, `PROXY_SECRET`.
- `pnpm --filter web types` gera `lib/api-types.ts` de `../api/openapi.json`; o CI falha se divergir.
- `api<T>(path, init?): Promise<{ ok: true; data: T } | { ok: false; status: number; code: string; message: string }>`, só no servidor; anexa token e cabeçalhos de proxy; falha de rede vira `code: 'API_OFFLINE'`.
- `session.ts`: cookies `tombo_access` (vida de 55 min) e `tombo_refresh` (7 dias); `getUser(): Promise<User | null>`, `requireRole(role): Promise<User>`, `signIn(email, password)`, `signOut()`.
- `proxy.ts`: sem `tombo_access` e com `tombo_refresh`, chama `/auth/refresh` e grava os cookies na requisição e na resposta; se falhar, apaga os dois. Matcher só em `/aluno`, `/biblioteca`, `/entrar`.
- `<Button variant="primary|secondary" pending>`: contorno irregular, preenchimento de marca-texto; `pending` desabilita.

- [x] Testes (Vitest, `fetch` falso): `api` devolve `code`/`message` do erro e `API_OFFLINE`; envia os cabeçalhos de proxy; `proxy` renova, apaga cookies no 401 e não age com acesso válido.
- [x] Falha; implementar; passa.
- [x] Manual: entrar "como aluno" e "como bibliotecária"; papel errado redireciona; reiniciar a demo leva a `/entrar`; API desligada mostra aviso.
- [x] Commit `feat: app web com identidade Caderno e sessão por cookie`.

### Task 5: Telas do aluno

**Files:** Create `apps/web/app/aluno/{page.tsx,livros/[id]/page.tsx,meus-livros/page.tsx,actions.ts}`, `components/{BookList,DueDate}.tsx`; Test `lib/dates.test.ts`.

**Interfaces:** Consumes `api`, `requireRole('STUDENT')`, `Button`. Produces `reserve(bookId)`, `cancelReservation(id)` (Server Actions que devolvem `{ message?: string }`); `<DueDate on="YYYY-MM-DD">` (data circulada; atrasada ganha o texto "atrasado"); `isLate(dueOn, now)` no fuso de São Paulo.

- [x] Testes: `isLate` no dia do vencimento é falso e no seguinte é verdadeiro, na virada de `02:00Z`.
- [x] Implementar: catálogo com busca pela URL (`?q=`), livro (pedir ou entrar na fila, mostrando a posição), meus livros (prontas, na fila, emprestados); estados vazios com o próximo passo.
- [x] Manual em 375 px e teclado. Commit `feat: telas do aluno`.

### Task 6: Telas da biblioteca

**Files:** Create `apps/web/app/biblioteca/{page.tsx,acervo/page.tsx,actions.ts}`.

**Interfaces:** Consumes `GET /reservations`, `GET /loans?open=true`, `requireRole('LIBRARIAN')`, `DueDate`. Produces `pickup(reservationId)`, `giveBack(loanId, condition)`, `saveBook`, `addCopy`, `setCopyState`.

- [x] Implementar o balcão (retiradas; devoluções com "danificado ou perdido" pedindo confirmação; atrasados primeiro) e o acervo (busca, cadastro, edição, exemplares). Cada ação confirma o que aconteceu numa região `aria-live`.
- [x] Manual: ciclo completo entre as duas contas. Commit `feat: balcão e acervo da biblioteca`.

### Task 7: Landing

**Files:** Create `apps/web/app/page.tsx`, `components/landing/*`.

- [x] Seções do spec §7: título com a nota e a data circulada; os passos (pedir, retirar, devolver, fila); a disputa rodando de verdade (Server Action: `/demo/runs` + 10 pedidos em paralelo, só em modo demonstração); o que a biblioteca ganha; "Testar a demonstração"; rodapé de projeto de portfólio com links do código e da documentação.
- [x] Página estática fora a simulação; `pnpm build` mostra `/` como prerenderizada.
- [x] Capturas em 375 px e desktop, conferidas contra a direção D; movimento reduzido sem animação. Commit `feat: landing do Tombo`.

### Task 8: Ponta a ponta e acabamento

**Files:** Create `apps/web/e2e/*.spec.ts`, `playwright.config.ts`; Modify `ci.yml`, `README.md`, `docs/redis.md` se preciso.

- [x] Playwright contra a API em `DEMO_MODE` num banco próprio: (1) aluno busca, pede e vê "pronto para retirada"; bibliotecária entrega; aluno vê o prazo; bibliotecária recebe. (2) dois alunos no mesmo livro de um exemplar: o segundo vê posição 1 e passa a pronto após a devolução.
- [x] CI roda os e2e (instala só o Chromium).
- [x] README: como rodar os três apps, variáveis, publicação (`apps/web` em `tombo.`, `apps/docs` em `docs.tombo.`, ainda não feita).
- [x] `pnpm lint typecheck test build` num clone limpo. Commit `test: fluxos de ponta a ponta do frontend`.

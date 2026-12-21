# Tombo

Biblioteca escolar com **fila de reserva**: app de aluno e bibliotecário, API e documentação própria que executa chamadas reais.

**No ar:** [app](https://tombo.viniciusvirtuoso.com) · [documentação](https://docs.tombo.viniciusvirtuoso.com)

Na tela de entrada há dois botões para testar sem senha, como aluno ou como bibliotecária. Os dados voltam ao início de hora em hora, e o primeiro acesso depois de um tempo parado pode levar cerca de 1 minuto.

![CI](https://github.com/vinicius-virtuoso/tombo/actions/workflows/ci.yml/badge.svg)
![NestJS](https://img.shields.io/badge/NestJS-11-e0234e) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1) ![BullMQ](https://img.shields.io/badge/BullMQ-5-ff6b6b) ![Next.js](https://img.shields.io/badge/Next.js-16-black)

É a segunda versão da [BibliotecaAPI](https://github.com/vinicius-virtuoso/BibliotecaAPI) (2023), reescrita para corrigir problemas reais da primeira:

| Na v1 | Aqui |
|---|---|
| Dois pedidos podiam levar o último exemplar | Transação que bloqueia o livro |
| A devolução apagava o empréstimo | O histórico fica |
| E-mails repetidos toda noite | Um aviso por acontecimento |
| O cadastro aceitava `is_staff` do próprio usuário | Cadastro cria sempre aluno |

## Como funciona

```
pedir ─┬─ há exemplar livre ─→ reserva pronta (48 h) ─→ retirada ─→ empréstimo ─→ devolução
       └─ não há ───────────→ fila ─→ chega a vez ─→ reserva pronta
```

`apps/api` (NestJS, Drizzle, PostgreSQL, BullMQ, zod), `apps/web` (Next.js, o app e a landing) e `apps/docs` (Next.js, gerado estaticamente do `openapi.json`), com pnpm e Turborepo.

## Decisões

- **Bloqueio por livro.** Pedir, cancelar, retirar, devolver, expirar e mexer em exemplar rodam numa transação que faz `SELECT ... FOR UPDATE` na linha do livro. `SKIP LOCKED` no exemplar não bastaria: uma devolução e um pedido simultâneos poderiam deixar um exemplar livre com alguém na fila. Sem o bloqueio, três testes de concorrência falham.
- **Índices únicos parciais** como segunda barreira (uma reserva ativa por aluno e livro, um empréstimo aberto por exemplar).
- **O banco é a verdade.** Um job do BullMQ por minuto expira reservas, promove a fila, cria avisos de atraso e envia a outbox. Se o Redis perder tudo, o agendamento é recriado na reconexão.
- **Outbox de e-mail** com `dedupe_key` única. A entrega é *pelo menos uma vez*: se o processo cair entre enviar e gravar, a mensagem pode repetir.
- **Datas em `America/Sao_Paulo`**, com relógio injetável para testar prazos.
- **Sessão em cookie `httpOnly`.** O navegador fala só com o Next.js; o token de renovação é trocado a cada uso, e o banco guarda apenas o hash.
- **Limite de requisições atrás do Next.** Ele repassa o IP do visitante com um segredo (`PROXY_SECRET`); sem o segredo, o cabeçalho é ignorado.

## Rodar localmente

Requisitos: Node 24, pnpm 10 e Docker.

```bash
pnpm install
docker compose up -d
cp .env.example apps/api/.env   # defina SEED_LIBRARIAN_EMAIL e SEED_LIBRARIAN_PASSWORD
printf 'API_URL=http://localhost:3333\nPROXY_SECRET=segredo-de-desenvolvimento-entre-web-e-api\nNEXT_PUBLIC_DOCS_URL=http://localhost:3000\n' > apps/web/.env.local
pnpm db:migrate && pnpm db:seed
pnpm dev                        # app em :3001, API em :3333, documentação em :3000
```

E-mails de desenvolvimento aparecem no Mailpit: http://localhost:8025.

Para a demonstração local, mude para `DEMO_MODE=true` em `apps/api/.env` (passar a variável antes de `pnpm dev` não funciona: o Turborepo a filtra). **Atenção: esse modo apaga o banco na subida e a cada hora.** Na primeira vez ele se recusa a apagar um banco com contas fora de `tombo.local`.

## Testes

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm openapi   # regenera apps/api/openapi.json; o CI falha se estiver desatualizado
pnpm --filter web types   # regenera os tipos do app a partir do openapi.json
pnpm --filter web exec playwright install --with-deps chromium
pnpm --filter web e2e     # fluxos no navegador; recria o banco tombo_e2e
```

Os testes da API usam PostgreSQL e Redis reais; o banco `tombo_test` é recriado a cada execução.

## Deploy

1. Criar o banco no [Neon](https://neon.com), região Oregon, a mesma do Render.
2. No Render, criar um Blueprint a partir de `render.yaml` e informar `DATABASE_URL` e `PROXY_SECRET`. O Redis (Key Value) é criado junto; o porquê está em [`docs/redis.md`](docs/redis.md).
3. Na Vercel, um projeto com *Root Directory* `apps/web` e as variáveis `API_URL`, `PROXY_SECRET` (o mesmo do Render) e `NEXT_PUBLIC_DOCS_URL`.
4. Outro projeto com *Root Directory* `apps/docs` e `NEXT_PUBLIC_API_URL`.
5. CNAMEs `tombo` (app) e `docs.tombo` (documentação) para a Vercel.

No Render, `TRUST_PROXY=3`: há o Cloudflare e dois proxies antes da API. Com 1, o limite de requisições contava o IP de um proxy.

## Limites conhecidos

- A API gratuita [dorme após 15 minutos sem acesso](https://render.com/docs/free); a varredura para junto e recupera o atraso ao acordar.
- Na demonstração nenhum e-mail é enviado e o cadastro é desativado.
- Sem multas, recuperação de senha, verificação de e-mail ou gestão de alunos.

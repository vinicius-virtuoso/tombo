# Tombo

API de empréstimo de livros com **fila de reserva**, exemplares individuais e documentação própria que executa chamadas reais.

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

`apps/api` (NestJS, Drizzle, PostgreSQL, BullMQ, zod) e `apps/docs` (Next.js, gerado estaticamente do `openapi.json`), com pnpm e Turborepo.

## Decisões

- **Bloqueio por livro.** Pedir, cancelar, retirar, devolver, expirar e mexer em exemplar rodam numa transação que faz `SELECT ... FOR UPDATE` na linha do livro. `SKIP LOCKED` no exemplar não bastaria: uma devolução e um pedido simultâneos poderiam deixar um exemplar livre com alguém na fila. Sem o bloqueio, três testes de concorrência falham.
- **Índices únicos parciais** como segunda barreira (uma reserva ativa por aluno e livro, um empréstimo aberto por exemplar).
- **O banco é a verdade.** Um job do BullMQ por minuto expira reservas, promove a fila, cria avisos de atraso e envia a outbox. Se o Redis perder tudo, o agendamento é recriado na reconexão.
- **Outbox de e-mail** com `dedupe_key` única. A entrega é *pelo menos uma vez*: se o processo cair entre enviar e gravar, a mensagem pode repetir.
- **Datas em `America/Sao_Paulo`**, com relógio injetável para testar prazos.

## Rodar localmente

Requisitos: Node 24, pnpm 10 e Docker.

```bash
pnpm install
docker compose up -d
cp .env.example apps/api/.env   # defina SEED_LIBRARIAN_EMAIL e SEED_LIBRARIAN_PASSWORD
pnpm db:migrate && pnpm db:seed
pnpm dev                        # API em :3333, documentação em :3000
```

E-mails de desenvolvimento aparecem no Mailpit: http://localhost:8025.

Para a demonstração local, mude para `DEMO_MODE=true` em `apps/api/.env` (passar a variável antes de `pnpm dev` não funciona: o Turborepo a filtra). **Atenção: esse modo apaga o banco na subida e a cada hora.**

## Testes

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm openapi   # regenera apps/api/openapi.json; o CI falha se estiver desatualizado
```

Os testes da API usam PostgreSQL e Redis reais; o banco `tombo_test` é recriado a cada execução.

## Deploy

1. Criar o banco no [Neon](https://neon.com) e o Redis (ver [`docs/redis.md`](docs/redis.md)).
2. No Render, criar um Blueprint a partir de `render.yaml` e informar `DATABASE_URL` e `REDIS_URL`.
3. Na Vercel, importar o repositório com *Root Directory* `apps/docs` e a variável `NEXT_PUBLIC_API_URL` apontando para a API.
4. Apontar o CNAME `tombo` para a Vercel.

## Limites conhecidos

- A API gratuita [dorme após 15 minutos sem acesso](https://render.com/docs/free); a varredura para junto e recupera o atraso ao acordar.
- Na demonstração nenhum e-mail é enviado e o cadastro é desativado.
- Sem multas, recuperação de senha, verificação de e-mail ou frontend de uso do sistema (planejado para depois).

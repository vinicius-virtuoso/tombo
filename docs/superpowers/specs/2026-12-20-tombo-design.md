# Tombo: design

Data: 2026-12-20. Estado: **aprovado** em 2026-12-20.

Marcação usada: **[aprovado]** = escolhido ou confirmado pelo Vinicius na conversa; **[proposta]** = definido ao escrever, ainda sem confirmação; **[aberto]** = precisa de medição ou decisão.

## 1. Intenção

Reescrever a [BibliotecaAPI](https://github.com/vinicius-virtuoso/BibliotecaAPI) (2023; Express, TypeORM) como um projeto de portfólio que mostre trabalho de backend: concorrência, filas, jobs agendados, idempotência e testes de integração. Lumen e Stackmap já cobrem autenticação e CRUD. O Synapse (privado) já cobre outbox e BullMQ, então o diferencial do Tombo é concorrência, jobs agendados e documentação própria.

O nome vem do *registro de tombo*, o número que identifica cada exemplar de um acervo.

### O que a v1 faz de errado (lido no código, não reproduzido em execução)

| v1 | Correção na v2 |
|---|---|
| Lê a quantidade e desconta depois, sem transação: dois pedidos podem levar o último exemplar | Transação com bloqueio por livro |
| A devolução apaga o empréstimo | Histórico preservado |
| Cron diário recobra cada atrasado e avisa seguidores de livro indisponível | Um aviso por acontecimento |
| `/register` aceita `is_staff` do próprio usuário | Cadastro cria sempre aluno |
| A conta de fim de semana do prazo usa `setDate` de forma incorreta | Regra testada com relógio controlado |

## 2. Objetivos

- API pequena e finita para empréstimo de livros com exemplares individuais e fila de reserva.
- Provar com testes que requisições simultâneas não emprestam o mesmo exemplar e não furam a fila.
- Documentação própria, bonita, que executa chamadas reais e simula a disputa.
- Demonstração publicada usando planos gratuitos.

## 3. Fora de escopo

- **Frontend de uso do sistema:** planejado para depois **[aprovado]**. Nesta versão só existe o `openapi.json`, do qual ele poderá gerar um cliente.
- Multas, verificação de e-mail, recuperação de senha, várias bibliotecas, avisos que não sejam por e-mail, excluir livros ou exemplares.

**O que faria o projeto falhar mesmo funcionando:** a documentação parecer um Swagger UI; fingir que e-mails são enviados na demonstração; a concorrência não ser demonstrável; depender de serviço pago.

## 4. Abordagens

| Decisão | Alternativas e o que custam | Escolha |
|---|---|---|
| Exemplares | **Individuais:** mais tabelas, permite perdido/danificado. Contador por livro: bem mais simples, mostra menos | Individuais **[aprovado]** |
| Livro sem exemplar livre | **Fila de reserva:** justa, um estado a mais. Avisar todos: menor, quem esperou pode ficar sem | Fila **[aprovado]** |
| Documentação | **App Next.js no monorepo:** independe da API no ar, segundo app para manter. Rota `/docs` na API: um deploy, depende da API. HTML gerado por script: leve, navegação escrita à mão. Scalar pronto: rápido, mas não é próprio | App Next.js **[aprovado]** |
| Interatividade | **Executar e simular:** exige API publicada, limite e reset. Só leitura: muito menor, prova fica só nos testes | Executar e simular **[aprovado]** |
| Empréstimo | **Pedido + balcão:** realista, um papel a mais. Autoatendimento (v1): menos rotas, devolução sem conferência | Pedido + balcão **[aprovado]** |
| Jobs | **Varredura periódica:** banco é a verdade, erro de até 1 min. Job agendado por reserva: exato, exige cancelar e ainda pede varredura. Só PostgreSQL, sem Redis: descartado porque BullMQ faz parte do que se quer mostrar | Varredura **[aprovado]** |

## 5. Regras de negócio

### Papéis
- `STUDENT`: cadastra-se, pede livros, cancela e consulta as próprias reservas e empréstimos.
- `LIBRARIAN`: cadastra livros e exemplares, confirma retiradas e devoluções. Criado só por seed/script.

### Fluxo **[aprovado]**

```
pedir ─┬─ há exemplar livre → reserva ready (48 h) → retirada → empréstimo → devolução
       └─ não há → reserva waiting (fila) → chega a vez → ready
ready não retirada no prazo → expired → passa ao próximo
```

- Pedido direto e fila são a mesma entidade, a **reserva**.
- Fila por livro, em ordem de chegada.
- Um aluno tem no máximo uma reserva ativa ou empréstimo aberto por livro.
- Com empréstimo atrasado, o aluno não pede; depois de devolver atrasado, espera 2 dias. Calculado a partir dos empréstimos, sem flags no usuário.
- Aluno bloqueado é pulado na fila e não perde o lugar.
- Prazo do empréstimo: 3 dias; se cair em sábado ou domingo, vai para a segunda.

### Detalhes **[proposta]**
- Atraso: a data de hoje em `America/Sao_Paulo` é posterior a `due_on`.
- Bloqueio após atraso: vale até `returned_at + 2 dias`.
- O aviso de atraso é enviado **uma vez por empréstimo** (a v1 mandava todo dia).
- Aluno que ficou bloqueado depois de a reserva ficar pronta não consegue retirar (403); a reserva expira normalmente.
- Só exemplar `available` pode ser marcado como `unavailable`. Um exemplar perdido enquanto emprestado é encerrado na devolução com `condition: "unavailable"`, que fecha o empréstimo e retira o exemplar.
- Os dois prazos (48 h e 3 dias) são configuráveis por variável de ambiente. Não há modo acelerado na demonstração: retirada, atraso e expiração são provados nos testes.

## 6. Dados **[proposta]**

| Tabela | Campos principais |
|---|---|
| `users` | id, name, email (único), password_hash, role |
| `books` | id, title, author, synopsis, language, pages, release_date |
| `copies` | id, book_id, code (tombo, único), state: `available` \| `reserved` \| `loaned` \| `unavailable` |
| `reservations` | id, user_id, book_id, copy_id?, status: `waiting` \| `ready` \| `picked_up` \| `expired` \| `cancelled`, created_at, ready_at, expires_at |
| `loans` | id, reservation_id (único), user_id, copy_id, loaned_at, due_on, returned_at? |
| `outbox` | id, dedupe_key (único), recipient, subject, body, created_at, sent_at?, attempts, last_error |

Índices únicos parciais, como segunda barreira:
- `reservations (user_id, book_id)` onde status em `waiting`, `ready`;
- `reservations (copy_id)` onde status = `ready`;
- `loans (copy_id)` onde `returned_at` é nulo.

## 7. Concorrência **[proposta, muda o que foi dito na conversa]**

Na conversa a ideia era reservar o exemplar com `FOR UPDATE SKIP LOCKED`. Com a fila, isso não basta: se uma devolução e um pedido rodam ao mesmo tempo, o pedido pode não ver exemplar livre e entrar na fila enquanto a devolução não vê ninguém esperando. O exemplar fica livre com alguém na fila.

**Proposta:** toda operação que muda a fila ou o estado de um exemplar (pedir, cancelar, retirar, devolver, expirar, adicionar ou alterar exemplar) abre uma transação e primeiro bloqueia a linha do livro (`SELECT ... FOR UPDATE`). Operações no mesmo livro passam uma de cada vez; livros diferentes não se atrapalham. É mais simples de explicar e de testar. O `SKIP LOCKED` continua sendo usado para consumir a outbox.

Liberar um exemplar (devolução, expiração, cancelamento, exemplar novo ou recuperado) entrega-o, na mesma transação, ao primeiro elegível da fila e grava o aviso na outbox. A promoção não depende de job.

## 8. Jobs e e-mails

Um job scheduler do BullMQ roda a cada minuto **[aprovado: varredura]** e:
1. expira reservas `ready` vencidas e promove o próximo;
2. promove quem deixou de estar bloqueado, se houver exemplar livre;
3. cria os avisos de atraso (`dedupe_key = overdue:{loanId}`);
4. envia o que está pendente na outbox;
5. no modo demonstração, restaura os dados se o último reset tem mais de 1 h.

Cada passo é idempotente; rodar duas vezes ou atrasado não duplica nada. Aviso de reserva pronta usa `dedupe_key = ready:{reservationId}`.

Entrega de e-mail **pelo menos uma vez**: se o processo cair entre enviar e marcar `sent_at`, o e-mail pode repetir. Após 5 tentativas a linha fica como falha.

- Desenvolvimento: SMTP para o Mailpit.
- Demonstração: nada é enviado; a documentação mostra a outbox como "caixa de saída".

## 9. API **[proposta]**

| Método e rota | Quem |
|---|---|
| `POST /auth/register`, `POST /auth/login`, `GET /me` | público / autenticado |
| `GET /books`, `GET /books/:id` (com disponibilidade e tamanho da fila) | público |
| `POST /books`, `PATCH /books/:id` | bibliotecário |
| `POST /books/:id/copies`, `PATCH /copies/:id` | bibliotecário |
| `POST /books/:id/reservations` → 201 `{status, position}` | aluno |
| `GET /me/reservations`, `DELETE /reservations/:id` | dono |
| `GET /reservations?status=ready` | bibliotecário |
| `POST /reservations/:id/pickup` | bibliotecário |
| `GET /me/loans`, `GET /loans` | dono / bibliotecário |
| `POST /loans/:id/return` | bibliotecário |
| `GET /demo/outbox`, `POST /demo/runs` | só no modo demonstração |
| `GET /health` | público |

Erros no formato `{ code, message }`. Listas com `limit`/`offset`. JWT de acesso de 1 h, sem refresh token. Senhas com **Argon2** **[aprovado]** (v1 usava bcrypt).

## 10. Demonstração **[proposta]**

`DEMO_MODE` (desligado por padrão) habilita o que segue.

- **Simulação:** `POST /demo/runs` cria um livro novo com um único exemplar e devolve o id e 10 tokens curtos de alunos de demonstração. O navegador dispara 10 pedidos reais ao mesmo tempo. Resultado esperado: **1 `ready` e 9 `waiting`, posições 1 a 9** (não são erros 409, como o esboço da conversa sugeria). Cada execução usa seu próprio livro, então um visitante não atrapalha o outro.
- **Limite de requisições:** por usuário autenticado; sem token, por IP (atrás do proxy do Render). Assim os 10 pedidos da simulação não são barrados.
- **Privacidade [aprovado]:** cadastro desabilitado na demonstração, para nenhum dado real de visitante ser guardado ou exibido. A rota continua documentada e responde 403 ali.
- **Contas públicas:** alunos e um bibliotecário de demonstração. Os dados voltam ao seed de hora em hora, com ids fixos.
- **CORS:** só a origem da documentação (configurável, para o futuro frontend).

## 11. Arquitetura e documentação

Monorepo pnpm + Turborepo, TypeScript strict **[aprovado]**:

```
apps/api    NestJS 11, Drizzle, PostgreSQL, Redis + BullMQ, zod
apps/docs   Next.js
```

- A especificação OpenAPI é gerada a partir do código e dos schemas, sem interface Swagger. O `openapi.json` é **versionado no repositório**, e o CI falha se estiver desatualizado. Assim o build da documentação não precisa subir a API.
- A documentação é gerada estaticamente desse arquivo: páginas por recurso, exemplos, painel "Executar", simulação e caixa de saída. Visual: fundo grafite como o do portfólio e destaque âmbar `#ffb454` **[aprovado: cores de destaque diferentes das do portfólio; o tom é proposta]**, fonte mono, tema escuro. Acessível por teclado.

## 12. Testes e CI

Jest com PostgreSQL e Redis reais (Docker local; services no GitHub Actions), relógio injetável. CI: lint, typecheck, test, build, checagem do `openapi.json` (modelo: `Lumen/.github/workflows/ci.yml`).

Casos obrigatórios:
- 10 pedidos simultâneos para 1 exemplar → 1 `ready`, 9 `waiting` sem posições repetidas;
- devolução e pedido simultâneos nunca deixam exemplar livre com alguém elegível na fila;
- o mesmo aluno pedindo duas vezes ao mesmo tempo → uma reserva;
- varredura executada duas vezes → nenhum aviso duplicado;
- expiração passa a vez; bloqueado é pulado e mantém o lugar;
- prazo que cai no fim de semana, na virada do dia em `America/Sao_Paulo`;
- aluno não acessa rotas de bibliotecário nem reservas de outro.

## 13. Hospedagem

| Parte | Serviço | Situação |
|---|---|---|
| API + worker no mesmo processo | Render gratuito | limites conferidos em 2026-12-20 |
| Documentação | Vercel, `tombo.viniciusvirtuoso.com` | limites a conferir; subdomínio **[proposta]** |
| PostgreSQL | Neon | limites a conferir |
| Redis | a definir | **[aberto]** |

Render gratuito: [dorme após 15 minutos sem tráfego](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts), [750 horas por mês divididas pelo workspace](https://render.com/docs/free) (o Stackmap usa o mesmo) e [bloqueia SMTP](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports).

Consequência: **com a API dormindo, varredura e reset param.** Ao acordar, a primeira rodada recupera o que venceu. Não haverá ping para mantê-la acordada. A documentação avisa que a primeira chamada pode demorar.

**Redis [aberto]:** a [Upstash gratuita tem 500 mil comandos por mês](https://upstash.com/docs/redis/overall/billing), e não se sabe quanto o BullMQ consome parado. Antes de escolher: rodar o worker uma hora contra Redis local, medir com `INFO commandstats` e comparar com os limites da Upstash e do Key Value do Render.

## 14. Pendências do Vinicius

1. Cadastro desabilitado na demonstração: **[aprovado]**.
2. Redis: decidir depois da medição.

## 15. Fica a cargo da implementação

Bibliotecas de apoio (geração do OpenAPI, rate limit), organização dos módulos, textos dos e-mails, layout detalhado da documentação.

## 16. Depois de pronto

README no padrão dos outros projetos, estudo de caso em `content/projetos/tombo.mdx` no `Portfolio` e card no README do perfil.

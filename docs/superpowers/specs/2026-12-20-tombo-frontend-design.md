# Tombo: design do frontend

Data: 2026-12-20. Estado: **aprovado** em 2026-12-20. Implementado no branch `feat/web`, não publicado.

Marcação: **[aprovado]** = dito ou confirmado pelo Vinicius; **[proposta]** = definido ao escrever, sem confirmação; **[aberto]** = a decidir.

## 1. Intenção

Dar ao Tombo uma cara de produto: uma landing comercial para bibliotecas escolares e as telas de uso de aluno e bibliotecário, consumindo a API que já existe.

## 2. Requisitos

- **Atende aluno e bibliotecário** [aprovado].
- **Identidade própria, sem parecer com o portfólio** [aprovado]: fonte, botões, animações e cores de destaque diferentes. O fundo grafite seria a única repetição permitida.
- **Landing page de produto comercial** [aprovado].
- **Público: bibliotecas escolares** [aprovado].

**O que faria o frontend falhar mesmo funcionando:** lembrar o portfólio; parecer um painel genérico; inventar clientes, depoimentos, números ou preços; ser ruim no celular.

## 3. Fora de escopo [aprovado]

Cadastro na tela, recuperação de senha, gestão de alunos, multas, notificações além do e-mail.

## 4. Abordagens

| Decisão | Alternativas e o que custam | Escolha |
|---|---|---|
| Aparência | A Carimbo, B Estante, C Fila, D Caderno, E Painel ([rascunhos](../../design/direcoes-visuais.html)) | D, com A de reserva [aprovado] |
| Login | **Cookie no servidor:** mais seguro, exige servidor e renovação de sessão. Token no navegador: simples, legível por script malicioso | Cookie no servidor [aprovado] |
| Onde vive | **App próprio `apps/web`:** identidade isolada, mais um deploy. Junto da documentação: um deploy, mas o export estático não permite cookie no servidor | `apps/web` [aprovado] |

## 5. Telas [aprovado]

```
/ (landing)
/entrar
/aluno               catálogo com busca e exemplares livres
/aluno/livros/[id]   pedir ou entrar na fila
/aluno/meus-livros   reservas, posição na fila, prazos; cancelar
/biblioteca          balcão: retiradas, devoluções, atrasos
/biblioteca/acervo   cadastrar e editar livros e exemplares
```

Os caminhos são [proposta]. Atraso é calculado na tela a partir de `dueOn` dos empréstimos abertos. Cada lista tem estado vazio com o próximo passo, e os erros mostram a `message` da API; o `code` decide o comportamento.

## 6. Identidade: Caderno

| Item | Valor |
|---|---|
| Fundo | papel claro `#fdfdfb` com pautas `#cfe0f5` |
| Texto e contornos | azul de caneta `#1c2b6b` |
| Destaque | marca-texto `#ffe45c` |
| Alerta e atraso | vermelho de correção; aprovado `#e5383b`, implementado `#b9222a` (o aprovado fica abaixo de 4,5:1 de contraste em texto pequeno) [proposta, a confirmar] |
| Títulos | Gochi Hand, **só na landing e em títulos** [proposta] |
| Texto e dados | Lexend |
| Botões | contorno irregular; preenchem como marca-texto |
| Animação principal | a data sendo circulada |

- As animações respondem a uma ação (pedir, entregar, devolver) e respeitam `prefers-reduced-motion` [proposta].
- Atraso nunca é indicado só pela cor [proposta].
- Tema claro apenas [proposta].

## 7. Landing [proposta]

Título e nota de empréstimo com a data circulada; como funciona (pedir, retirar, devolver, fila) numa sequência; a disputa pelo último exemplar rodando de verdade na demonstração; o que a biblioteca ganha; "Testar a demonstração". Um rodapé diz que é um projeto de portfólio e aponta para o código e a documentação.

## 8. Arquitetura

- Next.js 16 em `apps/web`, TypeScript, Tailwind 4.
- O navegador fala só com o Next.js [aprovado]. Os tokens ficam em cookies `httpOnly`, `Secure`, `SameSite=Lax`.
- Leituras em Server Components; ações em Server Actions [proposta].
- Os tipos das respostas são gerados do `apps/api/openapi.json` [proposta].
- Na demonstração, `/entrar` tem "como aluno" e "como bibliotecária"; a senha de demonstração fica no servidor.

## 9. O que muda na API

### Renovação de sessão [aprovado como necessidade; desenho é proposta]
- `POST /auth/login` passa a devolver também `refreshToken` (7 dias).
- `POST /auth/refresh` troca o refresh token por um novo par; o banco guarda só o hash.
- O token trocado vale por mais 30 segundos, para duas requisições simultâneas não derrubarem a sessão.
- `POST /auth/logout` revoga.

### Busca [aprovado]
`GET /books?q=` por título ou autor, sem diferenciar maiúsculas.

### Limite de requisições atrás do Next.js [proposta, obrigatório]
Todos os pedidos do frontend saem dos servidores da Vercel. Sem tratar isso, todos os visitantes dividiriam o mesmo limite de 10 logins por minuto. O Next.js envia o IP do visitante num cabeçalho junto com um segredo compartilhado (`PROXY_SECRET`); a API só confia no IP quando o segredo confere.

### Demonstração [decidido na implementação]
A disputa usa dez contas próprias, em que ninguém consegue entrar, e os livros dela não aparecem no catálogo nem no balcão.

## 10. Testes [proposta]

- API: integração, como hoje, para renovação, logout, busca e o cabeçalho de IP (com e sem segredo).
- Web: Vitest para a lógica; Playwright para os dois fluxos completos (aluno pede; bibliotecária entrega e recebe).
- Conferir teclado e largura de 375 px.

## 11. Publicação

- `tombo.viniciusvirtuoso.com` passa a ser o `apps/web`; a documentação vai para `docs.tombo.viniciusvirtuoso.com` [proposta, muda o design da API, que previa a documentação no primeiro].

## 12. Em aberto

1. A documentação deve seguir a identidade do Caderno? (proposta: sim, depois do frontend)
2. O endereço da documentação (seção 11).

## 13. Fica a cargo da implementação

Organização dos componentes, textos das telas, layout detalhado, biblioteca de animação (skills `frontend-design`, `transitions-dev`, `accessibility`, `react-patterns` e React Bits).

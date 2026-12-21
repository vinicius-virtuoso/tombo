# Tombo: design do frontend

Data: 2026-12-20. Estado: **rascunho em discussão**. Nada implementado.

Marcação: **[aprovado]** = dito pelo Vinicius; **[proposta]** = sugerido, sem confirmação; **[aberto]** = a decidir.

## Requisitos já definidos

- **Atende aluno e bibliotecário** [aprovado].
- **Identidade própria, sem parecer com o portfólio** [aprovado]. O frontend não reaproveita do portfólio atual:
  - a fonte (hoje Inter + JetBrains Mono);
  - o estilo dos botões;
  - as animações;
  - as cores de destaque (o fundo grafite é a exceção permitida).
- **Landing page de produto comercial** [aprovado], além das telas de uso.
- **Público da landing: bibliotecas escolares** [aprovado].

## Direção visual

- **D, Caderno** [aprovado]. Se não agradar no futuro, a reserva é a **A, Carimbo** [aprovado]. As cinco direções estão em [docs/design/direcoes-visuais.html](../../design/direcoes-visuais.html).
- Papel pautado claro, azul de caneta #1c2b6b, marca-texto #ffe45c, vermelho de correção #e5383b. Fontes Gochi Hand (títulos) e Lexend (texto).
- Botões de contorno irregular que se preenchem como marca-texto; animação da data sendo circulada.
- Letra de mão só na landing e em títulos; telas com dados usam Lexend, para não cansar [proposta].

## Observações

- A documentação (`apps/docs`) ainda usa as mesmas fontes e uma linguagem visual próxima à do portfólio; só o destaque mudou para âmbar `#ffb454`. Se ela deve seguir a nova identidade do frontend: **[aberto]** (proposta: sim, depois que a identidade existir).
- A landing apresenta o Tombo como produto sem inventar clientes, depoimentos, números de uso ou preços [proposta].
- Ferramentas previstas para o desenho e as animações: skills `frontend-design`, `transitions-dev`, `accessibility`, `react-patterns` e React Bits [proposta, seguindo as ferramentas padrão dele].

## Em aberto

1. Onde o app vive no monorepo (proposta: `apps/web`, Next.js).
2. Lacunas da API para uso diário: sessão de 1 h sem renovação, sem busca de livros, sem lista de alunos.

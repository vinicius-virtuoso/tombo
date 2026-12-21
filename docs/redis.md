# Redis: consumo medido e opções

## Medição (2026-12-20)

API ociosa, com a varredura de 1 em 1 minuto, contra um Redis 7 local, por **10 minutos**
(`CONFIG RESETSTAT` e depois `INFO commandstats`). O plano previa 1 hora; como o padrão se repete
a cada minuto, a janela foi reduzida.

| Contagem | 10 min | Projeção em 30 dias, sempre acordada |
|---|---|---|
| Todos os comandos (`total_commands_processed`) | 1.195 | cerca de 5,2 milhões |
| Só `EVALSHA` e `BZPOPMIN` (piso) | 190 | cerca de 820 mil |

Não sei se a Upstash conta os comandos executados dentro dos scripts Lua; por isso há um teto e um piso.

A projeção supõe a API acordada o mês inteiro. No Render gratuito ela dorme sem tráfego, então o uso
real tende a ser bem menor.

## Opções

| Opção | Limite gratuito | Observação |
|---|---|---|
| [Render Key Value](https://render.com/docs/key-value) | 25 MB, 50 conexões, só em memória | Uma instância por workspace; pode reiniciar e perder os dados |
| [Upstash](https://upstash.com/docs/redis/overall/billing) | 500 mil comandos/mês | Mesmo o piso passa do limite se a API ficar sempre acordada |

Ao criar a instância, escolha a política de memória `noeviction`, que o BullMQ exige.

**Recomendação: Render Key Value.** A perda de dados não afeta o sistema: o banco é a verdade e o
agendamento é recriado na reconexão (há teste para isso). Declarada no `render.yaml`.

## Outros limites consultados

- [Neon gratuito](https://neon.com/docs/introduction/free-plan): 100 CU-horas por mês e 1 GB por projeto.
- [Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions): aceita Node 24.x e 26.x.
  Os termos do plano Hobby não foram conferidos.
- [Render](https://render.com/docs/free): 750 horas por mês divididas por todo o workspace.

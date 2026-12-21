const day = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** O atraso começa no dia seguinte ao vencimento, como na API. */
export const isLate = (dueOn: string, now: Date) => day.format(now) > dueOn;

export const formatDay = (date: string) => date.slice(0, 10).split('-').reverse().slice(0, 2).join('/');

export const formatInstant = (instant: string) => formatDay(day.format(new Date(instant)));

const hour = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });

/** A reserva vence num instante: só o dia faria o aluno chegar tarde. */
export const formatDeadline = (instant: string) => `${formatInstant(instant)} às ${hour.format(new Date(instant))}`;

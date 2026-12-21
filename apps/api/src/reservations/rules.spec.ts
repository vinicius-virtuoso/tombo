import { dueDate, today } from './rules';

const noon = (day: string) => new Date(`${day}T15:00:00Z`);

it.each([
  ['2026-12-16', '2026-12-21'], // quarta: cairia no sábado
  ['2026-12-17', '2026-12-21'], // quinta: cairia no domingo
  ['2026-12-21', '2026-12-24'], // segunda
])('empréstimo em %s vence em %s', (loaned, due) => {
  expect(dueDate(noon(loaned), 3)).toBe(due);
});

it('o dia vira no fuso de São Paulo, não em UTC', () => {
  expect(today(new Date('2026-12-21T02:00:00Z'))).toBe('2026-12-20');
});

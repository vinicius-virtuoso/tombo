import { expect, it } from 'vitest';
import { formatDay, formatDeadline, isLate } from './dates';

it('só atrasa no dia seguinte ao vencimento, no fuso de São Paulo', () => {
  expect(isLate('2026-12-21', new Date('2026-12-22T02:00:00Z'))).toBe(false);
  expect(isLate('2026-12-21', new Date('2026-12-22T03:00:00Z'))).toBe(true);
});

it('mostra o dia como na ficha', () => {
  expect(formatDay('2026-12-21')).toBe('21/12');
});

it('o prazo de retirada tem dia e hora de São Paulo', () => {
  expect(formatDeadline('2026-12-18T17:30:00Z')).toBe('18/12 às 14:30');
});

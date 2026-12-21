import { formatDay, isLate } from '@/lib/dates';

/** A data circulada à caneta. O atraso também é escrito, não só pintado. */
export function DueDate({ on }: { on: string }) {
  const late = isLate(on, new Date());
  return (
    <span className="whitespace-nowrap">
      <span className="relative inline-block px-3 py-1 font-semibold">
        {formatDay(on)}
        <svg className={`circle ${late ? 'text-red' : 'text-ink'}`} viewBox="0 0 120 50" preserveAspectRatio="none" aria-hidden="true">
          <path d="M62 4C20 2 3 14 6 27s30 21 62 19 50-12 47-25S84 3 44 8" />
        </svg>
      </span>
      {late && <span className="ml-2 font-semibold text-red">atrasado</span>}
    </span>
  );
}

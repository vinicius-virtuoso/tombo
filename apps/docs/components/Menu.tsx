'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

/** No celular o menu abre pelo botão; trocar de página o fecha. */
export function Menu({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  return (
    <nav
      aria-label="Seções"
      className="contents"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpenedOn(null);
        event.currentTarget.querySelector('button')?.focus();
      }}
    >
      <button
        type="button"
        className="btn-ghost col-start-2 row-span-2 row-start-1 self-center px-3! lg:hidden"
        aria-expanded={open}
        aria-controls="menu"
        aria-label="Menu"
        onClick={() => setOpenedOn(open ? null : pathname)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
        </svg>
      </button>
      {/* também fecha ao tocar no link da página atual */}
      <ul
        id="menu"
        className={`${open ? 'flex' : 'hidden'} card col-span-2 mt-3 flex-col gap-1 p-2! lg:mt-4 lg:flex lg:border-0 lg:bg-transparent lg:p-0! lg:shadow-none`}
        onClick={() => setOpenedOn(null)}
      >
        {children}
      </ul>
    </nav>
  );
}

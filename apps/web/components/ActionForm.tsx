'use client';

import { useActionState } from 'react';
import type { State } from '@/app/actions';

type Props = {
  action: (state: State, form: FormData) => Promise<State>;
  label: string;
  variant?: 'primary' | 'secondary';
  hidden?: Record<string, string>;
  children?: React.ReactNode;
  className?: string;
  /** Pede confirmação quando a caixa `field` está marcada. */
  confirmWhen?: { field: string; message: string };
};

/** Formulário de uma ação: trava o botão enquanto envia e mostra o erro da API. */
export function ActionForm({ action, label, variant = 'primary', hidden, children, className, confirmWhen }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      action={formAction}
      className={className ?? 'space-y-3'}
      onSubmit={(event) => {
        if (confirmWhen && new FormData(event.currentTarget).has(confirmWhen.field) && !window.confirm(confirmWhen.message)) {
          event.preventDefault();
        }
      }}
    >
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <button className={variant === 'primary' ? 'btn btn-primary' : 'btn'} disabled={pending}>
        {pending ? 'Um instante…' : label}
      </button>
      <p role="alert" className="text-sm font-semibold text-red empty:hidden">{state.message}</p>
    </form>
  );
}

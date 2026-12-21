import type { Metadata } from 'next';
import { Outbox } from '@/components/Outbox';
import { Simulation } from '@/components/Simulation';

export const metadata: Metadata = { title: 'Simulação' };

export default function Demo() {
  return (
    <>
      <div className="space-y-2">
        <h1 className="font-mono text-3xl font-bold">Simulação</h1>
        <p className="max-w-2xl text-sm text-muted">
          A API usa hospedagem gratuita: depois de um tempo parada, a primeira chamada pode levar cerca
          de 1 minuto. Os dados voltam ao estado inicial de hora em hora.
        </p>
      </div>
      <Simulation />
      <Outbox />
    </>
  );
}

import { hash } from 'argon2';
import { randomUUID } from 'node:crypto';
import { Tx } from '../db/db';
import { books, copies, users } from '../db/schema';

export const DEMO_DOMAIN = '@demo.tombo.local';
/** Pública de propósito: só existe no modo demonstração, cujos dados são apagados a cada hora. */
export const DEMO_PASSWORD = 'tombo-demo-2026';

const fixedId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const DEMO_STUDENTS = Array.from({ length: 10 }, (_, i) => ({
  id: fixedId(i + 1),
  name: `Aluno ${i + 1}`,
  email: `aluno${i + 1}${DEMO_DOMAIN}`,
  role: 'STUDENT' as const,
}));

/** Só disputam na simulação: ninguém entra com estas contas. */
export const DEMO_RIVALS = Array.from({ length: 10 }, (_, i) => ({
  id: fixedId(301 + i),
  name: `Disputa ${i + 1}`,
  email: `disputa${i + 1}${DEMO_DOMAIN}`,
  role: 'STUDENT' as const,
}));

export const DEMO_LIBRARIAN = {
  id: fixedId(100),
  name: 'Bibliotecária da demonstração',
  email: `biblioteca${DEMO_DOMAIN}`,
  role: 'LIBRARIAN' as const,
};

const CATALOG = [
  { title: 'Dom Casmurro', author: 'Machado de Assis', quantity: 3 },
  { title: 'O Cortiço', author: 'Aluísio Azevedo', quantity: 2 },
  { title: 'Iracema', author: 'José de Alencar', quantity: 1 },
];

export async function seedDemo(tx: Tx) {
  const passwordHash = await hash(DEMO_PASSWORD);
  await tx.insert(users).values([...DEMO_STUDENTS, DEMO_LIBRARIAN].map((u) => ({ ...u, passwordHash })));
  const unusable = await hash(randomUUID());
  await tx.insert(users).values(DEMO_RIVALS.map((u) => ({ ...u, passwordHash: unusable })));
  let code = 1;
  for (const [i, { quantity, ...book }] of CATALOG.entries()) {
    const bookId = fixedId(200 + i);
    await tx.insert(books).values({ id: bookId, ...book });
    for (let n = 0; n < quantity; n++) {
      await tx.insert(copies).values({ bookId, code: `DEMO-${String(code++).padStart(3, '0')}` });
    }
  }
}

import { eq } from 'drizzle-orm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AppError } from '../common/errors';
import { Db, Tx } from '../db/db';
import { sessions, users } from '../db/schema';

const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
// duas requisições podem renovar ao mesmo tempo com o mesmo token
const GRACE_MS = 30_000;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(
  db: Db | Tx,
  userId: string,
  now: Date,
  familyId: string = randomUUID(),
) {
  const token = randomBytes(32).toString('base64url');
  await db.insert(sessions).values({
    familyId,
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + LIFETIME_MS),
  });
  return token;
}

export function rotateSession(db: Db, token: string, now: Date) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ session: sessions, role: users.role })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, hashToken(token)))
      .for('update', { of: sessions });
    const s = row?.session;
    const stale = s?.replacedAt && now.getTime() - s.replacedAt.getTime() > GRACE_MS;
    if (!s || s.revokedAt || s.expiresAt <= now || stale) {
      throw new AppError(401, 'SESSION_EXPIRED', 'Sua sessão terminou. Entre novamente.');
    }
    if (!s.replacedAt) {
      await tx.update(sessions).set({ replacedAt: now }).where(eq(sessions.id, s.id));
    }
    const refreshToken = await createSession(tx, s.userId, now, s.familyId);
    return { userId: s.userId, role: row.role, refreshToken };
  });
}

export async function revokeSession(db: Db, token: string, now: Date) {
  const [s] = await db
    .select({ familyId: sessions.familyId })
    .from(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
  if (s) await db.update(sessions).set({ revokedAt: now }).where(eq(sessions.familyId, s.familyId));
}

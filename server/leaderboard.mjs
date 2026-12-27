import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';

export async function handler(event) {
  try {
    if (event.httpMethod === 'GET') {
      await requireUser(event);
      const snap = await db().collection('leaderboard').orderBy('score', 'desc').limit(100).get();
      return json(200, { entries: snap.docs.map(d => d.data()) });
    }
    if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
    const user = await requireUser(event);
    const b = readBody(event);
    const name = cleanName(b.name);
    const score = Number(b.score), correct = Number(b.correct), total = Number(b.totalQuestions);
    const accuracy = Number(b.accuracy);
    if (!name || !Number.isInteger(score) || score <= 0 || score > 1000000 || !Number.isInteger(total) || total < 1 || total > 1000 || !Number.isInteger(correct) || correct < 0 || correct > total || !Number.isFinite(accuracy) || accuracy !== Math.round(correct / total * 100) || !['easy', 'medium', 'hard', 'all'].includes(b.difficulty) || !['solo', 'online', 'survival'].includes(b.mode)) {
      return json(400, { error: 'Invalid score submission' });
    }
    // Per-user rate limit and idempotency. Client can submit only as its own Firebase UID.
    const runId = String(b.runId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
    if (runId.length < 8) return json(400, { error: 'Invalid game id' });
    const entryId = `lb_${user.uid}_${runId}`;
    const entryRef = db().collection('leaderboard').doc(entryId);
    const rateRef = db().collection('leaderboardRateLimits').doc(user.uid);
    await db().runTransaction(async tx => {
      const [existing, rate] = await Promise.all([tx.get(entryRef), tx.get(rateRef)]);
      if (existing.exists) return;
      const now = Date.now();
      const data = rate.exists ? rate.data() : {};
      const windowStart = Number(data.windowStart || 0);
      const count = windowStart > now - 60 * 60 * 1000 ? Number(data.count || 0) : 0;
      if (count >= 10) { const e = new Error('Έχεις υποβάλει πολλά αποτελέσματα. Δοκίμασε αργότερα.'); e.statusCode = 429; throw e; }
      tx.set(rateRef, { windowStart: count ? windowStart : now, count: count + 1 });
      tx.set(entryRef, { id: entryId, uid: user.uid, name, avatar: String(b.avatar || '🎯').slice(0, 8), score, correct, totalQuestions: total, accuracy, difficulty: b.difficulty, mode: b.mode, ts: now, verified: false, createdAt: FieldValue.serverTimestamp() });
    });
    return json(200, { ok: true, id: entryId, verified: false, note: 'Authenticated submission; score is not yet independently replay-verified.' });
  } catch (error) {
    return json(error.statusCode || 500, { error: error.message || 'Internal server error' });
  }
}

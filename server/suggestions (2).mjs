import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';

const MAX_TEXT = 500;
export async function handler(event) {
  try {
    const user = await requireUser(event);
    if (event.httpMethod === 'GET') {
      if (user.uid !== process.env.QUIZ_ADMIN_UID) return json(403, { error: 'Μόνο ο διαχειριστής μπορεί να δει τις προτάσεις.' });
      const snap = await db().collection('questionSuggestions').orderBy('createdAt', 'desc').limit(200).get();
      return json(200, { items: snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.()?.toISOString?.() || null })) });
    }
    if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
    const body = readBody(event);
    if (body.action !== 'submit') return json(400, { error: 'Unknown action' });
    const s = body.suggestion || {};
    const question = String(s.question || '').trim().slice(0, MAX_TEXT);
    const options = Array.isArray(s.options) ? s.options.slice(0, 4).map(x => String(x || '').trim().slice(0, 180)) : [];
    const correct = Number(s.correct);
    const reference = String(s.reference || '').trim().slice(0, 100);
    const categories = ['Βιβλικά Πρόσωπα','Βιβλία & Προφητείες','Βιβλικά Εδάφια & Αναφορές','Γεγονότα & Θαύματα','Γεωγραφία & Ιστορία','Παραβολές & Διδασκαλίες του Ιησού','Βιβλικές Αρχές & Χριστιανική Ζωή'];
    if (!question || options.length !== 4 || options.some(x => !x) || !reference || !Number.isInteger(correct) || correct < 0 || correct > 3 || !categories.includes(s.category)) return json(400, { error: 'Συμπλήρωσε ερώτηση, τέσσερις επιλογές, σωστή απάντηση, κατηγορία και βιβλική αναφορά.' });
    const difficulty = ['easy','medium','hard'].includes(s.difficulty) ? s.difficulty : 'medium';
    const ref = await db().collection('questionSuggestions').add({ question, options, correct, reference, category: s.category, difficulty, explanation: String(s.explanation || '').trim().slice(0, 500), submittedBy: user.uid, status: 'pending', createdAt: FieldValue.serverTimestamp() });
    return json(201, { ok: true, id: ref.id });
  } catch (error) { return json(error.statusCode || 500, { error: error.message || 'Internal server error' }); }
}

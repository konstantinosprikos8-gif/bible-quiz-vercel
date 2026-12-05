import { db, requireUser, readBody, json, FieldValue } from './_firebase.mjs';

const MAX_TITLE = 120;
const MAX_DETAILS = 3000;
const MAX_CONTACT = 120;
const REPORT_TYPES = new Set(['bug', 'wrong_question', 'suggestion', 'other']);
const REPORT_STATUSES = new Set(['open', 'reading', 'resolved']);

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLength);
}

function isAdmin(user) {
  return Boolean(process.env.QUIZ_ADMIN_UID) && user.uid === process.env.QUIZ_ADMIN_UID;
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});
  try {
    const user = await requireUser(event);
    const reports = db().collection('bugReports');

    if (event.httpMethod === 'GET') {
      if (!isAdmin(user)) {
        return json(403, { error: 'Μόνο ο διαχειριστής μπορεί να δει τις αναφορές.' });
      }
      const snap = await reports.orderBy('createdAt', 'desc').limit(200).get();
      const items = snap.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() || null
        };
      });
      return json(200, { items });
    }

    if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
    const body = readBody(event);

    if (body.action === 'submit') {
      const report = body.report || {};
      const title = cleanText(report.title, MAX_TITLE);
      const details = cleanText(report.details, MAX_DETAILS);
      const type = REPORT_TYPES.has(report.type) ? report.type : 'other';
      const contact = cleanText(report.contact, MAX_CONTACT);
      if (title.length < 4 || details.length < 10) {
        return json(400, { error: 'Συμπλήρωσε τίτλο και περιγραφή τουλάχιστον 10 χαρακτήρων.' });
      }

      const context = report.context && typeof report.context === 'object' ? report.context : {};
      const safeContext = {
        mode: cleanText(context.mode, 30),
        view: cleanText(context.view, 40),
        questionId: cleanText(context.questionId, 100),
        questionText: cleanText(context.questionText, 300),
        roomCode: /^\d{4}$/.test(String(context.roomCode || '')) ? String(context.roomCode) : ''
      };

      const ref = await reports.add({
        type,
        title,
        details,
        contact,
        context: safeContext,
        userAgent: cleanText(report.userAgent, 300),
        submittedBy: user.uid,
        status: 'open',
        createdAt: FieldValue.serverTimestamp()
      });
      return json(201, { ok: true, id: ref.id });
    }

    if (body.action === 'update') {
      if (!isAdmin(user)) return json(403, { error: 'Μόνο ο διαχειριστής μπορεί να αλλάξει την κατάσταση.' });
      const id = String(body.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      const status = String(body.status || '');
      if (!id || !REPORT_STATUSES.has(status)) return json(400, { error: 'Μη έγκυρη αναφορά ή κατάσταση.' });
      const ref = reports.doc(id);
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'Η αναφορά δεν βρέθηκε.' });
      await ref.update({ status, updatedAt: FieldValue.serverTimestamp(), reviewedBy: user.uid });
      return json(200, { ok: true });
    }

    return json(400, { error: 'Unknown action' });
  } catch (error) {
    return json(error.statusCode || 500, { error: error.message || 'Internal server error' });
  }
}

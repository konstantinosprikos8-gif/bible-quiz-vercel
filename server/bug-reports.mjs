import { db, requireUser, readBody, json, FieldValue } from './_firebase.mjs';

const MAX_TITLE = 120;
const MAX_DETAILS = 3000;
const MAX_CONTACT = 120;
const REPORT_TYPES = new Set(['bug', 'wrong_question', 'suggestion', 'other']);
const AUTO_MAX_PER_HOUR = 12;
const AUTO_WINDOW_MS = 60 * 60 * 1000;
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

    if (body.action === 'auto') {
      const report = body.report && typeof body.report === 'object' ? body.report : {};
      const title = cleanText(report.title || 'Αυτόματη αναφορά τεχνικού σφάλματος', MAX_TITLE);
      const details = cleanText(report.details, 1400);
      const fingerprint = cleanText(report.fingerprint, 100).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
      if (!fingerprint || details.length < 8) return json(400, { error: 'Η αυτόματη αναφορά δεν περιέχει επαρκή στοιχεία.' });

      const now = Date.now();
      const rateRef = db().collection('autoBugRateLimits').doc(user.uid);
      const allowed = await db().runTransaction(async transaction => {
        const snapshot = await transaction.get(rateRef);
        const saved = snapshot.exists ? snapshot.data() : {};
        let windowStartedAt = Number(saved.windowStartedAt) || now;
        let requests = Number(saved.requests) || 0;
        if (now - windowStartedAt >= AUTO_WINDOW_MS || windowStartedAt > now) {
          windowStartedAt = now;
          requests = 0;
        }
        if (requests >= AUTO_MAX_PER_HOUR) return false;
        transaction.set(rateRef, { windowStartedAt, requests: requests + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        return true;
      });
      if (!allowed) return json(429, { error: 'Έφτασες το προσωρινό όριο αυτόματων αναφορών.' });

      const dedupeRef = db().collection('autoBugFingerprints').doc(`${user.uid}_${fingerprint}`);
      const dedupe = await dedupeRef.get();
      if (dedupe.exists && now - (Number(dedupe.data().lastSeen) || 0) < 10 * 60 * 1000) {
        await dedupeRef.update({ lastSeen: now, occurrences: FieldValue.increment(1) });
        const existingReportId = cleanText(dedupe.data().reportId, 120);
        if (existingReportId) {
          await reports.doc(existingReportId).update({ occurrences: FieldValue.increment(1), lastSeen: now }).catch(() => {});
        }
        return json(202, { ok: true, deduplicated: true });
      }
      const context = report.context && typeof report.context === 'object' ? report.context : {};
      const reportRef = await reports.add({
        type: 'auto_bug', title, details,
        contact: '',
        context: {
          mode: cleanText(context.mode, 30),
          view: cleanText(context.view, 40),
          appVersion: cleanText(context.appVersion, 24),
          errorType: cleanText(context.errorType, 40),
          file: cleanText(context.file, 180),
          line: Math.max(0, Math.min(1_000_000, Number(context.line) || 0)),
          column: Math.max(0, Math.min(1_000_000, Number(context.column) || 0)),
          fingerprint
        },
        userAgent: cleanText(report.userAgent, 220),
        submittedBy: user.uid,
        status: 'open',
        occurrences: 1,
        lastSeen: now,
        createdAt: FieldValue.serverTimestamp()
      });
      await dedupeRef.set({ uid: user.uid, fingerprint, lastSeen: now, occurrences: 1, reportId: reportRef.id }, { merge: true });
      return json(201, { ok: true });
    }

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
        occurrences: 1,
        lastSeen: Date.now(),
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

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

function adminApp() {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT environment variable');
  let credentials;
  try { credentials = JSON.parse(raw); }
  catch { throw new Error('FIREBASE_SERVICE_ACCOUNT must be valid JSON'); }
  return initializeApp({ credential: cert(credentials), projectId: credentials.project_id });
}

export function db() { adminApp(); return getFirestore(); }
export async function requireUser(event) {
  adminApp();
  const header = event.headers.authorization || event.headers.Authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) { const e = new Error('Missing Firebase ID token'); e.statusCode = 401; throw e; }
  try { return await getAuth().verifyIdToken(match[1]); }
  catch { const e = new Error('Invalid or expired Firebase ID token'); e.statusCode = 401; throw e; }
}
export { FieldValue };
export function json(statusCode, body) {
  return { statusCode, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': process.env.ALLOWED_ORIGIN || '*' }, body: JSON.stringify(body) };
}
export function readBody(event) {
  try { return JSON.parse(event.body || '{}'); }
  catch { const e = new Error('Invalid JSON body'); e.statusCode = 400; throw e; }
}
export function cleanName(value) {
  return String(value || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24);
}

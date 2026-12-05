import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';

const CODE = /^\d{4}$/;
const MAX_PLAYERS = 12;
const allowedEvents = new Set(['JOIN_REQUEST', 'PLAYER_ANSWERED', 'NEXT_QUESTION', 'START_GAME', 'FINISH_GAME']);

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const user = await requireUser(event);
    const body = readBody(event);
    const action = String(body.action || '');
    const rooms = db().collection('rooms');

    if (action === 'create' || action === 'join') {
      const code = String(body.roomCode || '').replace(/\D/g, '').slice(0, 4);
      if (!CODE.test(code)) return json(400, { error: 'Invalid room code' });
      const name = cleanName(body.player?.name);
      if (!name) return json(400, { error: 'Player name is required' });
      const player = { id: String(body.player?.id || user.uid).slice(0, 80), uid: user.uid, name, avatar: String(body.player?.avatar || '🦁').slice(0, 8), score: 0, streak: 0, correct: 0, answeredQIdx: -1, isHost: action === 'create', lastSeen: Date.now() };
      const ref = rooms.doc(code);
      await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (action === 'create') {
          if (snap.exists) { const e = new Error('Το δωμάτιο υπάρχει ήδη. Δοκίμασε ξανά.'); e.statusCode = 409; throw e; }
          tx.set(ref, { code, hostUid: user.uid, status: 'lobby', players: { [user.uid]: player }, questionIds: [], currentQuestionIdx: 0, timeLimit: 25, difficulty: 'all', category: 'all', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
        } else {
          if (!snap.exists) { const e = new Error('Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.'); e.statusCode = 404; throw e; }
          const data = snap.data();
          if (data.status === 'finished') { const e = new Error('Το παιχνίδι έχει ολοκληρωθεί.'); e.statusCode = 409; throw e; }
          const players = data.players || {};
          if (!players[user.uid] && Object.keys(players).length >= MAX_PLAYERS) { const e = new Error('Το δωμάτιο είναι γεμάτο.'); e.statusCode = 409; throw e; }
          players[user.uid] = { ...player, isHost: data.hostUid === user.uid };
          tx.update(ref, { players, updatedAt: FieldValue.serverTimestamp() });
        }
      });
      return json(200, { ok: true, roomCode: code, uid: user.uid });
    }

    const code = String(body.roomCode || '');
    if (!CODE.test(code)) return json(400, { error: 'Invalid room code' });
    const ref = rooms.doc(code);
    const snap = await ref.get();
    if (!snap.exists) return json(404, { error: 'Room not found' });
    const room = snap.data();
    const isHost = room.hostUid === user.uid;

    if (action === 'presence') {
      const old = room.players?.[user.uid];
      if (!old) return json(403, { error: 'Join the room first' });
      const p = body.player || {};
      const player = { ...old, name: cleanName(p.name || old.name), avatar: String(p.avatar || old.avatar).slice(0, 8), score: Math.max(0, Math.min(1000000, Number(p.score) || 0)), streak: Math.max(0, Math.min(100, Number(p.streak) || 0)), correct: Math.max(0, Math.min(2000, Number(p.correct) || 0)), answeredQIdx: Math.max(-1, Math.min(2000, Number.isFinite(Number(p.answeredQIdx)) ? Number(p.answeredQIdx) : -1)), lastSeen: Date.now() };
      await ref.update({ [`players.${user.uid}`]: player, updatedAt: FieldValue.serverTimestamp() });
      return json(200, { ok: true });
    }

    if (action === 'state') {
      if (!isHost) return json(403, { error: 'Only the room host can change game state' });
      const p = body.payload || {};
      const status = ['lobby', 'playing', 'finished'].includes(p.status) ? p.status : room.status;
      const questionIds = Array.isArray(p.questionIds) ? p.questionIds.slice(0, 2000).map(String) : room.questionIds || [];
      const idx = Number.isInteger(p.currentQuestionIdx) ? Math.max(0, Math.min(2000, p.currentQuestionIdx)) : room.currentQuestionIdx || 0;
      const timeLimit = Number.isInteger(p.timeLimit) ? Math.max(5, Math.min(120, p.timeLimit)) : room.timeLimit || 25;
      const difficulty = ['all', 'easy', 'medium', 'hard'].includes(p.difficulty) ? p.difficulty : room.difficulty || 'all';
      const category = ['all', 'Βιβλικά Πρόσωπα', 'Βιβλία & Προφητείες', 'Γεγονότα & Θαύματα', 'Γεωγραφία & Ιστορία', 'Παραβολές & Διδασκαλίες του Ιησού', 'Βιβλικές Αρχές & Χριστιανική Ζωή'].includes(p.category) ? p.category : room.category || 'all';
      const roomUpdate = { status, questionIds, currentQuestionIdx: idx, timeLimit, difficulty, category, updatedAt: FieldValue.serverTimestamp() };
      // Starting a fresh round resets every persisted player's score and answer marker,
      // including players whose roster update has not yet reached the host browser.
      if (status === 'playing' && room.status !== 'playing') {
        for (const uid of Object.keys(room.players || {})) {
          roomUpdate[`players.${uid}.score`] = 0;
          roomUpdate[`players.${uid}.streak`] = 0;
          roomUpdate[`players.${uid}.correct`] = 0;
          roomUpdate[`players.${uid}.answeredQIdx`] = -1;
        }
      }
      await ref.update(roomUpdate);
      return json(200, { ok: true });
    }

    if (action === 'event') {
      const payload = body.payload || {};
      if (!allowedEvents.has(payload.type)) return json(400, { error: 'Unsupported room event' });
      if (['START_GAME', 'NEXT_QUESTION', 'FINISH_GAME'].includes(payload.type) && !isHost) return json(403, { error: 'Only host can send this event' });
      if (!room.players?.[user.uid]) return json(403, { error: 'Join the room first' });
      if (payload.type === 'NEXT_QUESTION' || payload.type === 'FINISH_GAME') {
        if (room.status !== 'playing') {
          return json(409, { error: 'Το δωμάτιο δεν βρίσκεται σε ενεργό παιχνίδι.' });
        }
        const activePlayers = Object.values(room.players || {}).filter(p => !p.lastSeen || Date.now() - Number(p.lastSeen) < 60000);
        const currentIdx = Math.max(0, Number(room.currentQuestionIdx) || 0);
        if (payload.type === 'NEXT_QUESTION') {
          const requestedIdx = Number(payload.qIdx);
          if (!Number.isInteger(requestedIdx) || requestedIdx !== currentIdx + 1) {
            return json(409, { error: 'Ο συγχρονισμός της ερώτησης άλλαξε. Λάβετε την τρέχουσα κατάσταση του δωματίου.' });
          }
        }
        if (!activePlayers.length || activePlayers.some(p => Number(p.answeredQIdx ?? -1) < currentIdx)) {
          return json(409, { error: 'Περίμενε να απαντήσουν όλοι οι ενεργοί παίκτες πριν προχωρήσει το παιχνίδι.' });
        }
      }
      const eventId = String(payload.msgId || `${user.uid}_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      const safePayload = { ...payload, msgId: eventId, senderUid: user.uid, senderId: room.players[user.uid].id, createdAt: FieldValue.serverTimestamp() };
      delete safePayload.players;
      if (safePayload.player) {
        safePayload.player = { ...safePayload.player, id: room.players[user.uid].id, name: room.players[user.uid].name, avatar: room.players[user.uid].avatar };
      } // authoritative player state is stored on the room document
      await ref.collection('events').doc(eventId).create(safePayload).catch(async err => {
        if (err.code !== 6) throw err; // ALREADY_EXISTS is an idempotent retry
      });
      return json(200, { ok: true, eventId });
    }

    if (action === 'leave') {
      await ref.update({ [`players.${user.uid}`]: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
      return json(200, { ok: true });
    }
    return json(400, { error: 'Unknown room action' });
  } catch (error) {
    return json(error.statusCode || 500, { error: error.message || 'Internal server error' });
  }
}

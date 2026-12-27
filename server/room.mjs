import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';

const CODE = /^\d{4}$/;
const MAX_PLAYERS = 50;
const PLAYER_STALE_AFTER_MS = 120_000;
const MAX_QUESTIONS = 2000;
// Heartbeats are sent every 20 seconds; after 60 seconds without one,
// a roster entry is treated as disconnected for the answer barrier.
const PLAYER_ACTIVE_WINDOW_MS = 60_000;
const allowedEvents = new Set(['JOIN_REQUEST', 'PLAYER_ANSWERED', 'NEXT_QUESTION', 'START_GAME', 'FINISH_GAME', 'START_AUDIO_BREAK', 'AUDIO_BREAK_ANSWERED', 'NEXT_AUDIO_BREAK_QUESTION', 'END_AUDIO_BREAK']);

function cleanAnswerSummary(value) {
  const summary = value && typeof value === 'object' ? value : {};
  const clean = (input, max) => String(input ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  return {
    question: clean(summary.question, 180),
    reference: clean(summary.reference, 90),
    selectedAnswer: clean(summary.selectedAnswer, 90),
    correctAnswer: clean(summary.correctAnswer, 90),
    isCorrect: summary.isCorrect === true
  };
}

function nextPlayerPerformance(player, summary, eventMarker) {
  const old = player?.performance && typeof player.performance === 'object' ? player.performance : {};
  if (String(old.lastEventMarker || '') === eventMarker) return null;
  const recentMistakes = Array.isArray(old.recentMistakes) ? old.recentMistakes.slice(-3) : [];
  if (!summary.isCorrect) recentMistakes.push(summary);
  return {
    totalAnswered: Math.min(MAX_QUESTIONS + 5, Math.max(0, Number(old.totalAnswered) || 0) + 1),
    recentMistakes: recentMistakes.slice(-3),
    lastEventMarker: eventMarker
  };
}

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
      const player = {
        id: String(body.player?.id || user.uid).slice(0, 80),
        uid: user.uid,
        name,
        avatar: String(body.player?.avatar || '🦁').slice(0, 8),
        language: body.player?.language === 'en' ? 'en' : 'el',
        score: 0,
        streak: 0,
        correct: 0,
        performance: { totalAnswered: 0, recentMistakes: [], lastEventMarker: '' },
        answeredQIdx: -1,
        isHost: action === 'create',
        lastSeen: Date.now(),
        connected: true
      };
      const ref = rooms.doc(code);
      const joined = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (action === 'create') {
          if (snap.exists) {
            const e = new Error('Το δωμάτιο υπάρχει ήδη. Δοκίμασε ξανά.');
            e.statusCode = 409;
            throw e;
          }
          tx.set(ref, {
            code,
            hostUid: user.uid,
            status: 'lobby',
            gameType: 'classic',
            teamsEnabled: false,
            teamCount: 0,
            round: 1,
            countdownUntil: 0,
            players: { [user.uid]: player },
            questionIds: [],
            currentQuestionIdx: 0,
            timeLimit: 25,
            difficulty: 'all',
            category: 'all',
            audioBreakUsed: false,
            audioBreak: null,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          });
          return { isHost: true };
        }
        if (!snap.exists) {
          const e = new Error('Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.');
          e.statusCode = 404;
          throw e;
        }
        const data = snap.data();
        // Remove abandoned records that no longer send heartbeats. Without this,
        // an old room could remain "full" forever after players close their tabs.
        const players = { ...(data.players || {}) };
        const now = Date.now();
        for (const [memberUid, member] of Object.entries(players)) {
          if (memberUid === user.uid) continue;
          const lastSeen = Number(member?.lastSeen) || 0;
          if (!lastSeen || now - lastSeen > PLAYER_STALE_AFTER_MS) delete players[memberUid];
        }
        const existing = players[user.uid] || null;
        // Existing members may reconnect. New members cannot enter a finished match.
        if (data.status === 'finished' && !existing) {
          const e = new Error('Το παιχνίδι έχει ολοκληρωθεί. Ο δημιουργός μπορεί να ανοίξει νέο γύρο.');
          e.statusCode = 409;
          throw e;
        }
        const activePlayersCount = Object.values(players).filter(member => {
          const lastSeen = Number(member?.lastSeen) || 0;
          return lastSeen > 0 && now - lastSeen <= PLAYER_STALE_AFTER_MS;
        }).length;
        if (!existing && activePlayersCount >= MAX_PLAYERS) {
          const e = new Error(`Το δωμάτιο είναι γεμάτο (μέχρι ${MAX_PLAYERS} ενεργοί παίκτες).`);
          e.statusCode = 409;
          throw e;
        }
        const isHost = data.hostUid === user.uid;
        if (data.audioBreak?.active && !existing) {
          const e = new Error('Έχει ξεκινήσει ο ηχητικός γύρος. Μπορείς να μπεις μόλις ολοκληρωθεί.');
          e.statusCode = 409;
          throw e;
        }
        players[user.uid] = {
          ...player,
          isHost,
          score: Number(existing?.score) || 0,
          streak: Number(existing?.streak) || 0,
          correct: Number(existing?.correct) || 0,
          performance: existing?.performance && typeof existing.performance === 'object' ? existing.performance : { totalAnswered: 0, recentMistakes: [], lastEventMarker: '' },
          answeredQIdx: Number.isInteger(existing?.answeredQIdx) ? existing.answeredQIdx : -1,
          lastSeen: now,
          connected: true
        };
        tx.update(ref, { players, updatedAt: FieldValue.serverTimestamp() });
        return { isHost };
      });
      return json(200, { ok: true, roomCode: code, uid: user.uid, isHost: !!joined?.isHost });
    }

    const code = String(body.roomCode || '');
    if (!CODE.test(code)) return json(400, { error: 'Invalid room code' });
    const ref = rooms.doc(code);
    const snap = await ref.get();
    if (!snap.exists) return json(404, { error: 'Room not found' });
    const room = snap.data();
    const isHost = room.hostUid === user.uid;

    if (action === 'rematch') {
      if (!isHost) return json(403, { error: 'Μόνο ο δημιουργός του δωματίου μπορεί να ξεκινήσει νέο γύρο.' });
      const result = await db().runTransaction(async tx => {
        const freshSnap = await tx.get(ref);
        if (!freshSnap.exists) {
          const e = new Error('Room not found');
          e.statusCode = 404;
          throw e;
        }
        const freshRoom = freshSnap.data();
        if (freshRoom.hostUid !== user.uid) {
          const e = new Error('Μόνο ο δημιουργός του δωματίου μπορεί να ξεκινήσει νέο γύρο.');
          e.statusCode = 403;
          throw e;
        }
        if (freshRoom.status === 'lobby') return { round: Number(freshRoom.round) || 1, alreadyLobby: true };
        if (freshRoom.status !== 'finished') {
          const e = new Error('Ο προηγούμενος online αγώνας δεν έχει ολοκληρωθεί ακόμη.');
          e.statusCode = 409;
          throw e;
        }
        const round = (Number(freshRoom.round) || 1) + 1;
        const update = {
          status: 'lobby',
          gameType: 'classic',
          teamsEnabled: false,
          teamCount: 0,
          round,
          countdownUntil: 0,
          questionIds: [],
          currentQuestionIdx: 0,
          audioBreakUsed: false,
          audioBreak: null,
          updatedAt: FieldValue.serverTimestamp()
        };
        for (const uid of Object.keys(freshRoom.players || {})) {
          update[`players.${uid}.score`] = 0;
          update[`players.${uid}.streak`] = 0;
          update[`players.${uid}.correct`] = 0;
          update[`players.${uid}.performance`] = { totalAnswered: 0, recentMistakes: [], lastEventMarker: '' };
          update[`players.${uid}.answeredQIdx`] = -1;
          update[`players.${uid}.teamId`] = null;
          update[`players.${uid}.lastSeen`] = Number(freshRoom.players[uid]?.lastSeen) || Date.now();
        }
        tx.update(ref, update);
        return { round, alreadyLobby: false };
      });
      return json(200, { ok: true, round: result.round, alreadyLobby: result.alreadyLobby });
    }

    if (action === 'presence') {
      const p = body.player || {};
      // Presence requests can be in flight while an answer is being submitted.
      // Use a transaction and preserve server-owned game progress so an older
      // heartbeat can never roll answeredQIdx (or the score) backwards.
      await db().runTransaction(async tx => {
        const freshSnap = await tx.get(ref);
        if (!freshSnap.exists) {
          const e = new Error('Room not found');
          e.statusCode = 404;
          throw e;
        }
        const freshRoom = freshSnap.data();
        const old = freshRoom.players?.[user.uid];
        if (!old) {
          const e = new Error('Join the room first');
          e.statusCode = 403;
          throw e;
        }
        const preserveGameStats = freshRoom.status === 'playing' || freshRoom.status === 'finished';
        const oldScore = Number(old.score);
        const oldStreak = Number(old.streak);
        const oldCorrect = Number(old.correct);
        const oldAnswered = Number(old.answeredQIdx);
        const player = {
          ...old,
          name: cleanName(p.name || old.name),
          avatar: String(p.avatar || old.avatar).slice(0, 8),
          language: p.language === 'en' ? 'en' : p.language === 'el' ? 'el' : (old.language === 'en' ? 'en' : 'el'),
          score: preserveGameStats
            ? Math.max(0, Math.min(1000000, Number.isFinite(oldScore) ? oldScore : 0))
            : Math.max(0, Math.min(1000000, Number(p.score) || 0)),
          streak: preserveGameStats
            ? Math.max(0, Math.min(100, Number.isFinite(oldStreak) ? oldStreak : 0))
            : Math.max(0, Math.min(100, Number(p.streak) || 0)),
          correct: preserveGameStats
            ? Math.max(0, Math.min(MAX_QUESTIONS, Number.isFinite(oldCorrect) ? oldCorrect : 0))
            : Math.max(0, Math.min(MAX_QUESTIONS, Number(p.correct) || 0)),
          // Never accept answeredQIdx from a heartbeat. Only PLAYER_ANSWERED
          // may advance this server-owned marker; a new game resets it to -1.
          answeredQIdx: Math.max(-1, Math.min(MAX_QUESTIONS, Number.isFinite(oldAnswered) ? oldAnswered : -1)),
          lastSeen: Date.now(),
          connected: true
        };
        tx.update(ref, { [`players.${user.uid}`]: player, updatedAt: FieldValue.serverTimestamp() });
      });
      return json(200, { ok: true });
    }

    if (action === 'state') {
      const p = body.payload || {};
      // Room state writes are transactional. Older lobby snapshots can arrive late
      // (for example after an in-flight JOIN_REQUEST) and must never roll a live
      // game back to lobby or rewind its question index. During play, only the
      // NEXT_QUESTION / FINISH_GAME event transactions may advance the game.
      const outcome = await db().runTransaction(async tx => {
        const freshSnap = await tx.get(ref);
        if (!freshSnap.exists) {
          const e = new Error('Room not found');
          e.statusCode = 404;
          throw e;
        }
        const freshRoom = freshSnap.data();
        if (freshRoom.hostUid !== user.uid) {
          const e = new Error('Only the room host can change game state');
          e.statusCode = 403;
          throw e;
        }

        // Ignore generic state snapshots once the game has started or finished.
        // The authoritative transitions are committed by the event handler.
        if (freshRoom.status === 'playing' || freshRoom.status === 'finished') {
          return { ignored: true, status: freshRoom.status };
        }

        const requestedStatus = ['lobby', 'playing'].includes(p.status) ? p.status : freshRoom.status;
        const status = freshRoom.status === 'lobby' && requestedStatus === 'playing' ? 'playing' : 'lobby';
        const questionIds = Array.isArray(p.questionIds)
          ? p.questionIds.slice(0, MAX_QUESTIONS).map(String)
          : freshRoom.questionIds || [];
        const idx = Number.isInteger(p.currentQuestionIdx)
          ? Math.max(0, Math.min(MAX_QUESTIONS, p.currentQuestionIdx))
          : freshRoom.currentQuestionIdx || 0;
        const timeLimit = Number.isInteger(p.timeLimit)
          ? Math.max(5, Math.min(120, p.timeLimit))
          : freshRoom.timeLimit || 25;
        const difficulty = ['all', 'easy', 'medium', 'hard'].includes(p.difficulty)
          ? p.difficulty
          : freshRoom.difficulty || 'all';
        const category = ['all', 'Βιβλικά Πρόσωπα', 'Βιβλία & Προφητείες', 'Γεγονότα & Θαύματα', 'Γεωγραφία & Ιστορία', 'Παραβολές & Διδασκαλίες του Ιησού', 'Βιβλικές Αρχές & Χριστιανική Ζωή', 'Βιβλικά Εδάφια & Αναφορές'].includes(p.category)
          ? p.category
          : freshRoom.category || 'all';
        const gameType = p.gameType === 'audio' ? 'audio' : 'classic';
        const roomUpdate = {
          status,
          gameType,
          questionIds,
          currentQuestionIdx: idx,
          timeLimit,
          difficulty,
          category,
          round: Number.isInteger(p.round) ? Math.max(1, Math.min(1000000, p.round)) : (Number(freshRoom.round) || 1),
          countdownUntil: Number.isFinite(Number(p.countdownUntil)) ? Math.max(0, Math.min(Date.now() + 15000, Number(p.countdownUntil))) : 0,
          updatedAt: FieldValue.serverTimestamp()
        };

        if (status === 'playing' && freshRoom.status !== 'playing') {
          for (const uid of Object.keys(freshRoom.players || {})) {
            roomUpdate[`players.${uid}.score`] = 0;
            roomUpdate[`players.${uid}.streak`] = 0;
            roomUpdate[`players.${uid}.correct`] = 0;
            roomUpdate[`players.${uid}.answeredQIdx`] = -1;
          }
        }
        tx.update(ref, roomUpdate);
        return { ignored: false, status };
      });
      return json(200, { ok: true, ignored: !!outcome.ignored, status: outcome.status });
    }

    if (action === 'event') {
      const payload = body.payload || {};
      if (!allowedEvents.has(payload.type)) return json(400, { error: 'Unsupported room event' });
      if (payload.type === 'START_GAME' && !['classic', 'audio'].includes(payload.gameType || 'classic')) {
        return json(400, { error: 'Unsupported game type' });
      }

      const rawEventId = String(payload.msgId || `${user.uid}_${Date.now()}`);
      const eventId = rawEventId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      if (!eventId) return json(400, { error: 'Invalid event id' });
      const eventRef = ref.collection('events').doc(eventId);

      // Read room + event and commit the event and authoritative room transition together.
      // A retry with the same msgId is idempotent and cannot advance the game twice.
      const outcome = await db().runTransaction(async tx => {
        const [roomSnap, eventSnap] = await Promise.all([tx.get(ref), tx.get(eventRef)]);
        if (!roomSnap.exists) {
          const e = new Error('Room not found');
          e.statusCode = 404;
          throw e;
        }
        if (eventSnap.exists) return { duplicate: true };

        const freshRoom = roomSnap.data();
        const hostOnly = ['START_GAME', 'NEXT_QUESTION', 'FINISH_GAME', 'START_AUDIO_BREAK', 'NEXT_AUDIO_BREAK_QUESTION', 'END_AUDIO_BREAK'].includes(payload.type);
        if (hostOnly && freshRoom.hostUid !== user.uid) {
          const e = new Error('Only the room host can send this event');
          e.statusCode = 403;
          throw e;
        }
        const player = freshRoom.players?.[user.uid];
        if (!player) {
          const e = new Error('Join the room first');
          e.statusCode = 403;
          throw e;
        }

        const roomUpdate = { updatedAt: FieldValue.serverTimestamp() };
        let answerPerformanceSnapshot = null;
        const currentIdx = Math.max(0, Number(freshRoom.currentQuestionIdx) || 0);

        // Starting a match commits the room state and START_GAME event together.
        // This replaces the old two-request sequence (writeRoom + publishRoomEvent)
        // and prevents guests from seeing an event without its retained room state.
        if (payload.type === 'START_GAME') {
          if (freshRoom.status !== 'lobby') {
            const e = new Error('Το δωμάτιο δεν βρίσκεται σε κατάσταση αναμονής.');
            e.statusCode = 409;
            throw e;
          }
          const questionIds = Array.isArray(payload.questionIds)
            ? payload.questionIds.slice(0, MAX_QUESTIONS).map(value => String(value).slice(0, 100))
            : [];
          if (!questionIds.length) {
            const e = new Error('Δεν βρέθηκαν ερωτήσεις για την έναρξη του αγώνα.');
            e.statusCode = 400;
            throw e;
          }
          const allowedCategories = ['all', 'Βιβλικά Πρόσωπα', 'Βιβλία & Προφητείες', 'Γεγονότα & Θαύματα', 'Γεωγραφία & Ιστορία', 'Παραβολές & Διδασκαλίες του Ιησού', 'Βιβλικές Αρχές & Χριστιανική Ζωή', 'Βιβλικά Εδάφια & Αναφορές'];
          roomUpdate.status = 'playing';
          roomUpdate.audioBreakUsed = false;
          roomUpdate.audioBreak = null;
          roomUpdate.gameType = payload.gameType === 'audio' ? 'audio' : 'classic';
          roomUpdate.questionIds = questionIds;
          roomUpdate.currentQuestionIdx = 0;
          roomUpdate.timeLimit = Math.max(5, Math.min(120, Number(payload.timeLimit) || 25));
          roomUpdate.difficulty = ['all', 'easy', 'medium', 'hard'].includes(payload.difficulty) ? payload.difficulty : 'all';
          roomUpdate.category = allowedCategories.includes(payload.category) ? payload.category : 'all';
          roomUpdate.round = Math.max(1, Math.min(1000000, Number(freshRoom.round) || 1));
          roomUpdate.countdownUntil = Number.isFinite(Number(payload.countdownUntil))
            ? Math.max(0, Math.min(Date.now() + 15000, Number(payload.countdownUntil)))
            : 0;
          roomUpdate.teamsEnabled = payload.gameType === 'audio' && payload.teamsEnabled === true;
          roomUpdate.teamCount = roomUpdate.teamsEnabled ? 2 : 0;
          const requestedAssignments = payload.teamAssignments && typeof payload.teamAssignments === 'object' && !Array.isArray(payload.teamAssignments)
            ? payload.teamAssignments
            : {};
          const activePlayerIds = new Set(Object.values(freshRoom.players || {}).map(member => String(member?.id || '')).filter(Boolean));
          const safeTeamAssignments = {};
          if (roomUpdate.teamsEnabled) {
            for (const playerId of activePlayerIds) {
              const teamId = requestedAssignments[playerId];
              if (teamId === 'A' || teamId === 'B') safeTeamAssignments[playerId] = teamId;
            }
          }
          for (const [uid, member] of Object.entries(freshRoom.players || {})) {
            roomUpdate[`players.${uid}.score`] = 0;
            roomUpdate[`players.${uid}.streak`] = 0;
            roomUpdate[`players.${uid}.correct`] = 0;
            roomUpdate[`players.${uid}.performance`] = { totalAnswered: 0, recentMistakes: [], lastEventMarker: '' };
            roomUpdate[`players.${uid}.answeredQIdx`] = -1;
            const assignedTeam = roomUpdate.teamsEnabled ? (safeTeamAssignments[String(member?.id || '')] || null) : null;
            roomUpdate[`players.${uid}.teamId`] = assignedTeam;
          }
          payload.teamAssignments = safeTeamAssignments;
        }

        // A host may start a short, individually scored audio mini-round during a classic match.
        // Each participant plays the shared clue on their own device and submits their own answer.
        if (payload.type === 'START_AUDIO_BREAK') {
          if (freshRoom.status !== 'playing' || (freshRoom.gameType || 'classic') !== 'classic' || freshRoom.audioBreak?.active || freshRoom.audioBreakUsed === true) {
            const e = new Error('Ο ηχητικός γύρος μπορεί να ξεκινήσει μόνο κατά τη διάρκεια ενεργού κανονικού αγώνα.');
            e.statusCode = 409;
            throw e;
          }
          const validAudioIds = new Set(['34', '32', '27', '22', '21', '17', '11', '2', '15', '13', '8', '35', '25', '5']);
          const totalMainQuestions = Array.isArray(freshRoom.questionIds) ? freshRoom.questionIds.length : 0;
          const resumeQuestionIdx = Number(payload.resumeQuestionIdx);
          if (totalMainQuestions < 1 || !Number.isInteger(resumeQuestionIdx) || resumeQuestionIdx !== currentIdx || resumeQuestionIdx < 0 || resumeQuestionIdx >= totalMainQuestions) {
            const e = new Error('Ο ηχητικός γύρος πρέπει να ξεκινήσει στην τρέχουσα ερώτηση του ενεργού αγώνα.');
            e.statusCode = 409;
            throw e;
          }
          const questionIds = Array.isArray(payload.questionIds)
            ? payload.questionIds.slice(0, 5).map(value => String(value).slice(0, 40))
            : [];
          if (questionIds.length !== 5 || new Set(questionIds).size !== 5 || questionIds.some(value => {
            const match = value.match(/^audio:(\d+)$/);
            return !match || !validAudioIds.has(match[1]);
          })) {
            const e = new Error('Ο ηχητικός γύρος πρέπει να περιλαμβάνει 5 διαφορετικά από τα 14 διαθέσιμα ηχητικά.');
            e.statusCode = 400;
            throw e;
          }
          const activeEntries = Object.entries(freshRoom.players || {}).filter(([, member]) => {
            const lastSeen = Number(member?.lastSeen) || 0;
            return lastSeen > 0 && Date.now() - lastSeen <= PLAYER_ACTIVE_WINDOW_MS;
          });
          if (!activeEntries.length) {
            const e = new Error('Δεν υπάρχουν ενεργοί παίκτες στο δωμάτιο.');
            e.statusCode = 409;
            throw e;
          }
          if (activeEntries.some(([, member]) => Number(member?.answeredQIdx ?? -1) >= currentIdx)) {
            const e = new Error('Ο ηχητικός γύρος πρέπει να ξεκινήσει πριν απαντήσει οποιοσδήποτε στην τρέχουσα ερώτηση.');
            e.statusCode = 409;
            throw e;
          }
          const breakId = String(payload.breakId || eventId).slice(0, 100);
          roomUpdate.audioBreakUsed = true;
          roomUpdate.audioBreak = {
            active: true,
            breakId,
            questionIds,
            currentQuestionIdx: 0,
            timeLimit: 25,
            resumeQuestionIdx,
            scoring: 'individual',
            startedAt: Date.now()
          };
          for (const uid of Object.keys(freshRoom.players || {})) {
            roomUpdate[`players.${uid}.audioBreakAnsweredQIdx`] = -1;
          }
          payload.breakId = breakId;
          payload.questionIds = questionIds;
          payload.currentQuestionIdx = 0;
          payload.timeLimit = 25;
          payload.resumeQuestionIdx = resumeQuestionIdx;
          payload.scoring = 'individual';
        }

        if (payload.type === 'AUDIO_BREAK_ANSWERED') {
          const audioBreak = freshRoom.audioBreak;
          if (freshRoom.status !== 'playing' || !audioBreak?.active) {
            const e = new Error('Δεν υπάρχει ενεργός ηχητικός γύρος.');
            e.statusCode = 409;
            throw e;
          }
          if (String(payload.breakId || '') !== String(audioBreak.breakId || '')) {
            const e = new Error('Ο ηχητικός γύρος έχει αλλάξει. Ανανεώστε την οθόνη.');
            e.statusCode = 409;
            throw e;
          }
          const reportedIdx = Number(payload.audioBreakQuestionIdx);
          const currentAudioIdx = Math.max(0, Number(audioBreak.currentQuestionIdx) || 0);
          if (!Number.isInteger(reportedIdx) || reportedIdx !== currentAudioIdx) {
            const e = new Error('Η απάντηση αφορά διαφορετικό ηχητικό στοιχείο.');
            e.statusCode = 409;
            throw e;
          }
          const oldMarker = Number(player.audioBreakAnsweredQIdx ?? -1);
          if (oldMarker >= currentAudioIdx) {
            const e = new Error('Η απάντηση σε αυτό το ηχητικό έχει ήδη καταχωριστεί.');
            e.statusCode = 409;
            throw e;
          }
          const answerPlayer = payload.player || {};
          const safeScore = Number(answerPlayer.score);
          const safeStreak = Number(answerPlayer.streak);
          const safeCorrect = Number(answerPlayer.correct);
          const summary = cleanAnswerSummary(payload.answerSummary);
          answerPerformanceSnapshot = nextPlayerPerformance(player, summary, `audio:${String(audioBreak.breakId)}:${currentAudioIdx}`);
          if (answerPerformanceSnapshot) roomUpdate[`players.${user.uid}.performance`] = answerPerformanceSnapshot;
          roomUpdate[`players.${user.uid}.audioBreakAnsweredQIdx`] = currentAudioIdx;
          roomUpdate[`players.${user.uid}.lastSeen`] = Date.now();
          if (Number.isFinite(safeScore)) roomUpdate[`players.${user.uid}.score`] = Math.max(0, Math.min(1000000, Math.trunc(safeScore)));
          if (Number.isFinite(safeStreak)) roomUpdate[`players.${user.uid}.streak`] = Math.max(0, Math.min(100, Math.trunc(safeStreak)));
          if (Number.isFinite(safeCorrect)) roomUpdate[`players.${user.uid}.correct`] = Math.max(0, Math.min(MAX_QUESTIONS, Math.trunc(safeCorrect)));
          payload.audioBreakQuestionIdx = currentAudioIdx;
        }

        if (payload.type === 'NEXT_AUDIO_BREAK_QUESTION' || payload.type === 'END_AUDIO_BREAK') {
          const audioBreak = freshRoom.audioBreak;
          if (freshRoom.status !== 'playing' || !audioBreak?.active) {
            const e = new Error('Δεν υπάρχει ενεργός ηχητικός γύρος.');
            e.statusCode = 409;
            throw e;
          }
          if (String(payload.breakId || '') !== String(audioBreak.breakId || '')) {
            const e = new Error('Ο ηχητικός γύρος έχει αλλάξει.');
            e.statusCode = 409;
            throw e;
          }
          const audioIdx = Math.max(0, Number(audioBreak.currentQuestionIdx) || 0);
          const now = Date.now();
          const activePlayers = Object.values(freshRoom.players || {}).filter(member => {
            const lastSeen = Number(member?.lastSeen) || 0;
            return lastSeen > 0 && now - lastSeen <= PLAYER_ACTIVE_WINDOW_MS;
          });
          if (!activePlayers.length || activePlayers.some(member => Number(member.audioBreakAnsweredQIdx ?? -1) !== audioIdx)) {
            const e = new Error('Περίμενε να απαντήσουν όλοι οι ενεργοί παίκτες στο ηχητικό στοιχείο.');
            e.statusCode = 409;
            throw e;
          }
          if (payload.type === 'NEXT_AUDIO_BREAK_QUESTION') {
            const requestedIdx = Number(payload.qIdx);
            const total = Array.isArray(audioBreak.questionIds) ? audioBreak.questionIds.length : 0;
            if (!Number.isInteger(requestedIdx) || requestedIdx !== audioIdx + 1 || requestedIdx >= total) {
              const e = new Error('Δεν είναι έγκυρη η επόμενη ηχητική ερώτηση.');
              e.statusCode = 400;
              throw e;
            }
            roomUpdate['audioBreak.currentQuestionIdx'] = requestedIdx;
            payload.qIdx = requestedIdx;
          } else {
            const totalMainQuestions = Array.isArray(freshRoom.questionIds) ? freshRoom.questionIds.length : 0;
            const requestedResume = Number(audioBreak.resumeQuestionIdx);
            roomUpdate.currentQuestionIdx = totalMainQuestions > 0 && Number.isInteger(requestedResume)
              ? Math.max(0, Math.min(totalMainQuestions - 1, requestedResume))
              : Math.max(0, Math.min(totalMainQuestions - 1, currentIdx));
            roomUpdate.audioBreak = null;
            payload.resumeQuestionIdx = roomUpdate.currentQuestionIdx;
            for (const uid of Object.keys(freshRoom.players || {})) {
              roomUpdate[`players.${uid}.audioBreakAnsweredQIdx`] = -1;
            }
          }
        }

        // Record a player's answer, answer index, score and heartbeat in the same
        // transaction as the event. This is the source of truth for the answer barrier.
        if (payload.type === 'PLAYER_ANSWERED') {
          if (freshRoom.status !== 'playing') {
            const e = new Error('Το δωμάτιο δεν βρίσκεται σε ενεργό παιχνίδι.');
            e.statusCode = 409;
            throw e;
          }
          const reportedIdx = Number(payload.player?.answeredQIdx);
          if (!Number.isInteger(reportedIdx) || reportedIdx !== currentIdx) {
            const e = new Error('Η απάντηση αφορά διαφορετική ερώτηση. Ανανεώστε την κατάσταση του δωματίου.');
            e.statusCode = 409;
            throw e;
          }
          const answerPlayer = payload.player || {};
          const safeScore = Number(answerPlayer.score);
          const safeStreak = Number(answerPlayer.streak);
          const safeCorrect = Number(answerPlayer.correct);
          const summary = cleanAnswerSummary(payload.answerSummary);
          answerPerformanceSnapshot = nextPlayerPerformance(player, summary, `main:${Number(freshRoom.round) || 1}:${currentIdx}`);
          if (answerPerformanceSnapshot) roomUpdate[`players.${user.uid}.performance`] = answerPerformanceSnapshot;
          roomUpdate[`players.${user.uid}.answeredQIdx`] = currentIdx;
          roomUpdate[`players.${user.uid}.lastSeen`] = Date.now();
          if (Number.isFinite(safeScore)) roomUpdate[`players.${user.uid}.score`] = Math.max(0, Math.min(1000000, Math.trunc(safeScore)));
          if (Number.isFinite(safeStreak)) roomUpdate[`players.${user.uid}.streak`] = Math.max(0, Math.min(100, Math.trunc(safeStreak)));
          if (Number.isFinite(safeCorrect)) roomUpdate[`players.${user.uid}.correct`] = Math.max(0, Math.min(MAX_QUESTIONS, Math.trunc(safeCorrect)));
        }

        if (payload.type === 'NEXT_QUESTION' || payload.type === 'FINISH_GAME') {
          if (freshRoom.audioBreak?.active) {
            const e = new Error('Ο ηχητικός mini-γύρος βρίσκεται σε εξέλιξη.');
            e.statusCode = 409;
            throw e;
          }
          if (freshRoom.status !== 'playing') {
            const e = new Error('Το δωμάτιο δεν βρίσκεται σε ενεργό παιχνίδι.');
            e.statusCode = 409;
            throw e;
          }

          // Only players with a recent heartbeat participate in the answer barrier.
          // Stale roster entries from closed tabs/devices must not block the room forever.
          const now = Date.now();
          const roomPlayers = Object.values(freshRoom.players || {}).filter(p => {
            const lastSeen = Number(p.lastSeen);
            return Number.isFinite(lastSeen) && lastSeen > 0 && now - lastSeen <= PLAYER_ACTIVE_WINDOW_MS;
          });
          if (!roomPlayers.length || roomPlayers.some(p => Number(p.answeredQIdx ?? -1) < currentIdx)) {
            const e = new Error('Περίμενε να απαντήσουν όλοι οι παίκτες πριν προχωρήσει το παιχνίδι.');
            e.statusCode = 409;
            throw e;
          }

          if (payload.type === 'NEXT_QUESTION') {
            const requestedIdx = Number(payload.qIdx);
            const totalQuestions = Array.isArray(freshRoom.questionIds) ? freshRoom.questionIds.length : 0;
            if (!Number.isInteger(requestedIdx) || requestedIdx !== currentIdx + 1 || requestedIdx >= totalQuestions) {
              const e = new Error('Ο συγχρονισμός της ερώτησης άλλαξε. Λάβετε την τρέχουσα κατάσταση του δωματίου.');
              e.statusCode = 409;
              throw e;
            }
            roomUpdate.currentQuestionIdx = requestedIdx;
          } else {
            roomUpdate.status = 'finished';
            roomUpdate.currentQuestionIdx = currentIdx + 1;
          }
        }

        const safePayload = {
          ...payload,
          ...(payload.type === 'START_GAME' ? {
            gameType: payload.gameType === 'audio' ? 'audio' : 'classic',
            teamsEnabled: payload.gameType === 'audio' && payload.teamsEnabled === true,
            teamCount: payload.gameType === 'audio' && payload.teamsEnabled === true ? 2 : 0,
            teamAssignments: payload.gameType === 'audio' && payload.teamsEnabled === true && payload.teamAssignments && typeof payload.teamAssignments === 'object' ? payload.teamAssignments : {}
          } : {}),
          msgId: eventId,
          senderUid: user.uid,
          senderId: player.id,
          createdAt: FieldValue.serverTimestamp()
        };
        if (payload.type === 'FINISH_GAME') {
          safePayload.players = Object.values(freshRoom.players || {}).map(p => ({
            id: String(p.id || ''),
            name: String(p.name || ''),
            avatar: String(p.avatar || '🎯'),
            score: Math.max(0, Number(p.score) || 0),
            streak: Math.max(0, Number(p.streak) || 0),
            correct: Math.max(0, Number(p.correct) || 0),
            totalAnswered: Math.max(0, Math.min(MAX_QUESTIONS + 5, Number(p.performance?.totalAnswered) || 0)),
            recentMistakes: Array.isArray(p.performance?.recentMistakes) ? p.performance.recentMistakes.slice(-3).map(cleanAnswerSummary) : [],
            answeredQIdx: Number.isInteger(p.answeredQIdx) ? p.answeredQIdx : -1,
            isHost: !!p.isHost,
            teamId: p.teamId === 'A' || p.teamId === 'B' ? p.teamId : null,
            lastSeen: Number(p.lastSeen) || 0
          }));
        } else {
          delete safePayload.players;
        }
        if (safePayload.player) {
          safePayload.player = {
            ...safePayload.player,
            id: player.id,
            name: player.name,
            avatar: player.avatar,
            teamId: player.teamId === 'A' || player.teamId === 'B' ? player.teamId : null,
            audioBreakAnsweredQIdx: payload.type === 'AUDIO_BREAK_ANSWERED'
              ? Math.max(-1, Math.min(5, Number(payload.audioBreakQuestionIdx) || 0))
              : Number.isInteger(player.audioBreakAnsweredQIdx) ? player.audioBreakAnsweredQIdx : -1,
            totalAnswered: answerPerformanceSnapshot?.totalAnswered ?? Math.max(0, Number(player.performance?.totalAnswered) || 0),
            recentMistakes: answerPerformanceSnapshot?.recentMistakes ?? (Array.isArray(player.performance?.recentMistakes) ? player.performance.recentMistakes.slice(-3) : [])
          };
        }
        if (payload.type === 'START_AUDIO_BREAK') {
          safePayload.breakId = String(payload.breakId || '');
          safePayload.questionIds = Array.isArray(payload.questionIds) ? payload.questionIds.slice(0, 5) : [];
          safePayload.currentQuestionIdx = 0;
          safePayload.resumeQuestionIdx = Number.isInteger(Number(payload.resumeQuestionIdx)) ? Math.max(0, Math.min(MAX_QUESTIONS - 1, Number(payload.resumeQuestionIdx))) : 0;
          safePayload.timeLimit = 25;
          safePayload.scoring = 'individual';
        }
        if (payload.type === 'AUDIO_BREAK_ANSWERED') {
          safePayload.breakId = String(payload.breakId || '');
          safePayload.audioBreakQuestionIdx = Math.max(0, Math.min(4, Number(payload.audioBreakQuestionIdx) || 0));
        }
        if (payload.type === 'NEXT_AUDIO_BREAK_QUESTION') {
          safePayload.breakId = String(payload.breakId || '');
          safePayload.qIdx = Math.max(0, Math.min(4, Number(payload.qIdx) || 0));
        }
        if (payload.type === 'END_AUDIO_BREAK') {
          safePayload.breakId = String(payload.breakId || '');
          safePayload.resumeQuestionIdx = Number.isInteger(Number(payload.resumeQuestionIdx)) ? Math.max(0, Math.min(MAX_QUESTIONS - 1, Number(payload.resumeQuestionIdx))) : 0;
        }

        tx.update(ref, roomUpdate);
        tx.create(eventRef, safePayload);
        return { duplicate: false };
      });

      return json(200, { ok: true, eventId, duplicate: !!outcome.duplicate });
    }

    if (action === 'leave') {
      await db().runTransaction(async tx => {
        const freshSnap = await tx.get(ref);
        if (!freshSnap.exists) return;
        const freshRoom = freshSnap.data();
        const players = { ...(freshRoom.players || {}) };
        const old = players[user.uid];
        if (!old) return;

        players[user.uid] = { ...old, lastSeen: 0, connected: false };
        let nextHostUid = freshRoom.hostUid;

        // When the host explicitly leaves from the in-game back button, pass
        // host controls to the most recently active connected player. A refresh
        // does not request this transfer, so the original host can re-enter.
        if (body.transferHost === true && freshRoom.hostUid === user.uid) {
          const now = Date.now();
          const candidates = Object.entries(players)
            .filter(([memberUid, member]) => memberUid !== user.uid &&
              member?.connected !== false &&
              Number(member?.lastSeen) > 0 &&
              now - Number(member.lastSeen) <= PLAYER_STALE_AFTER_MS)
            .sort((a, b) => Number(b[1].lastSeen) - Number(a[1].lastSeen));
          if (candidates.length) {
            nextHostUid = candidates[0][0];
            players[user.uid] = { ...players[user.uid], isHost: false };
            players[nextHostUid] = { ...players[nextHostUid], isHost: true };
          }
        }

        tx.update(ref, {
          players,
          hostUid: nextHostUid,
          updatedAt: FieldValue.serverTimestamp()
        });
      });
      return json(200, { ok: true });
    }

    return json(400, { error: 'Unknown room action' });
  } catch (error) {
    return json(error.statusCode || 500, { error: error.message || 'Internal server error' });
  }
}

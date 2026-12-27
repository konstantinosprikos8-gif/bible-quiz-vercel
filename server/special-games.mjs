import { randomInt } from 'node:crypto';
import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';
import { MYSTERY_CASES, PALERMO_ROLES } from './special-game-data.mjs';
import { shuffled, mysteryPoints, buildPalermoRoleAssignments, resolvePalermoVictory, eliminatePalermoPlayer, chooseMajorityTarget, convertJudasToEvil } from './special-game-logic.mjs';

const CODE = /^\d{4}$/;
const MAX_PLAYERS = 16;
const ACTIVE_MS = 90_000;
const ROLE_IDS = new Set(Object.keys(PALERMO_ROLES));
const clean = (value, max = 160) => String(value ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });

function publicPlayers(players = {}) {
  return Object.entries(players).map(([uid, player]) => ({
    id: uid,
    name: clean(player.name, 24) || 'Παίκτης',
    avatar: clean(player.avatar, 8) || '📖',
    score: Math.max(0, Number(player.score) || 0),
    correct: Math.max(0, Number(player.correct) || 0),
    alive: player.alive !== false,
    ready: player.ready === true,
    connected: Number(player.lastSeen) > Date.now() - ACTIVE_MS
  }));
}

function currentMysteryCase(room) {
  const game = room.mystery || {};
  const id = game.caseOrder?.[Number(game.caseIndex) || 0];
  return MYSTERY_CASES.find(item => item.id === id) || null;
}

function safeRoomView(room, uid) {
  const players = publicPlayers(room.players || {});
  const base = {
    code: room.code,
    gameType: room.gameType,
    status: room.status,
    hostId: room.hostUid,
    players,
  };
  if (room.gameType === 'mystery') {
    const item = currentMysteryCase(room);
    const answers = room.mystery?.answers || {};
    base.mystery = {
      caseIndex: Number(room.mystery?.caseIndex) || 0,
      totalCases: Array.isArray(room.mystery?.caseOrder) ? room.mystery.caseOrder.length : 0,
      clueIndex: Math.max(0, Number(room.mystery?.clueIndex) || 0),
      answerCount: Object.keys(answers).length,
      currentCase: item ? {
        id: item.id,
        clues: item.clues.slice(0, Math.max(1, (Number(room.mystery?.clueIndex) || 0) + 1)),
        options: item.options
      } : null
    };
    base.myAnswer = room.mystery?.privateResults?.[uid] || null;
  }
  if (room.gameType === 'palermo') {
    if (room.status === 'finished') {
      base.finalRoles = Object.entries(room.privateRoles || {}).map(([playerId, privateRole]) => ({
        id: playerId,
        name: clean(room.players?.[playerId]?.name, 24),
        roleId: privateRole.roleId,
        title: PALERMO_ROLES[privateRole.roleId]?.title || 'Μαθητές του Ιησού',
        team: privateRole.team,
        hasDefected: privateRole.hasDefected === true,
        alive: room.players?.[playerId]?.alive !== false
      }));
    }
    base.palermo = {
      phase: room.palermo?.phase || 'lobby',
      day: Number(room.palermo?.day) || 0,
      message: clean(room.palermo?.message, 260),
      winner: room.palermo?.winner || null,
      independentWinners: Array.isArray(room.palermo?.independentWinners) ? room.palermo.independentWinners : [],
      voteCount: Object.keys(room.palermo?.votes || {}).length,
      livingCount: players.filter(player => player.alive).length,
      chat: (Array.isArray(room.palermo?.chat) ? room.palermo.chat : []).slice(-24).map(item => ({
        id: clean(item.id, 80),
        name: clean(item.name, 24),
        message: clean(item.message, 240),
        createdAt: Number(item.createdAt) || 0
      }))
    };
    const privateRole = room.privateRoles?.[uid] || null;
    if (privateRole) {
      const info = PALERMO_ROLES[privateRole.roleId] || PALERMO_ROLES.disciple;
      const teammates = privateRole.knowsKillers || [];
      const partnerId = privateRole.partnerUid || privateRole.friendUid;
      const partner = partnerId ? room.players?.[partnerId]?.name : '';
      const partnerLabel = privateRole.partnerUid ? 'Συνδεδεμένος σύντροφος' : privateRole.friendUid ? 'Πιστός φίλος' : '';
      base.myRole = {
        roleId: privateRole.roleId,
        title: info.title,
        team: privateRole.team,
        ability: info.ability || '',
        description: info.description,
        reference: info.reference,
        hasDefected: privateRole.hasDefected === true,
        abilityUsed: privateRole.abilityUsed === true,
        knownKillers: teammates.map(id => clean(room.players?.[id]?.name, 24)).filter(Boolean),
        knownKillerIds: teammates.slice(),
        partner: clean(partner, 24),
        partnerLabel,
        investigatorResult: room.palermo?.privateNotifications?.[uid] || null,
        myActionSubmitted: !!room.palermo?.nightActions?.[uid],
        myVoteSubmitted: !!room.palermo?.votes?.[uid]
      };
    }
  }
  return base;
}

async function getRoom(ref, uid) {
  const snap = await ref.get();
  if (!snap.exists) throw fail(404, 'Δεν βρέθηκε δωμάτιο με αυτόν τον κωδικό.');
  const room = snap.data();
  if (!room.players?.[uid]) throw fail(403, 'Δεν συμμετέχεις σε αυτό το δωμάτιο.');
  const now = Date.now();
  const patch = {};
  if (now - (Number(room.players[uid].lastSeen) || 0) > 20_000) {
    patch[`players.${uid}.lastSeen`] = now;
    room.players[uid].lastSeen = now;
  }
  const hostLastSeen = Number(room.players?.[room.hostUid]?.lastSeen) || 0;
  if (room.hostUid !== uid && now - hostLastSeen > ACTIVE_MS) {
    patch.hostUid = uid;
    room.hostUid = uid;
  }
  if (Object.keys(patch).length) {
    patch.updatedAt = FieldValue.serverTimestamp();
    await ref.update(patch);
  }
  return room;
}

function getGameRoom(body, uid) {
  const code = String(body.roomCode || '').replace(/\D/g, '').slice(0, 4);
  if (!CODE.test(code)) throw fail(400, 'Ο κωδικός δωματίου πρέπει να έχει 4 ψηφία.');
  return db().collection('specialGameRooms').doc(code);
}

function requireHost(room, uid) {
  if (room.hostUid !== uid) throw fail(403, 'Μόνο ο δημιουργός του δωματίου μπορεί να εκτελέσει αυτή την ενέργεια.');
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return json(204, {});
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  try {
    const user = await requireUser(event);
    const body = readBody(event);
    const action = String(body.action || '');
    const collection = db().collection('specialGameRooms');

    if (action === 'create') {
      const gameType = ['mystery', 'palermo'].includes(body.gameType) ? body.gameType : '';
      const name = cleanName(body.player?.name);
      if (!gameType || !name) throw fail(400, 'Συμπλήρωσε όνομα και τύπο παιχνιδιού.');
      let code = '';
      let ref = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        code = String(randomInt(1000, 10000));
        ref = collection.doc(code);
        const snap = await ref.get();
        if (!snap.exists) break;
        ref = null;
      }
      if (!ref) throw fail(503, 'Δεν βρέθηκε διαθέσιμος κωδικός δωματίου. Δοκίμασε ξανά.');
      const now = Date.now();
      const player = { name, avatar: clean(body.player?.avatar || '📖', 8), score: 0, alive: true, ready: false, lastSeen: now };
      const initial = {
        code, gameType, hostUid: user.uid, status: 'lobby', players: { [user.uid]: player },
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp()
      };
      await ref.create(initial);
      return json(201, { ok: true, room: safeRoomView({ ...initial, code }, user.uid), isHost: true });
    }

    const ref = getGameRoom(body, user.uid);
    if (action === 'join') {
      const name = cleanName(body.player?.name);
      if (!name) throw fail(400, 'Γράψε το όνομά σου.');
      const outcome = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw fail(404, 'Δεν βρέθηκε δωμάτιο.');
        const room = snap.data();
        if (room.status !== 'lobby' && !room.players?.[user.uid]) throw fail(409, 'Το παιχνίδι έχει ήδη ξεκινήσει.');
        const players = { ...(room.players || {}) };
        const active = Object.values(players).filter(p => Number(p.lastSeen) > Date.now() - ACTIVE_MS).length;
        if (!players[user.uid] && active >= MAX_PLAYERS) throw fail(409, 'Το δωμάτιο είναι γεμάτο.');
        players[user.uid] = {
          ...(players[user.uid] || {}),
          name,
          avatar: clean(body.player?.avatar || '📖', 8),
          score: Number(players[user.uid]?.score) || 0,
          alive: players[user.uid]?.alive !== false,
          ready: players[user.uid]?.ready === true,
          lastSeen: Date.now()
        };
        tx.update(ref, { players, updatedAt: FieldValue.serverTimestamp() });
        return { ...room, players };
      });
      return json(200, { ok: true, room: safeRoomView(outcome, user.uid), isHost: outcome.hostUid === user.uid });
    }

    if (action === 'get') {
      const room = await getRoom(ref, user.uid);
      return json(200, { ok: true, room: safeRoomView(room, user.uid), isHost: room.hostUid === user.uid });
    }

    if (action === 'leave') {
      const room = await getRoom(ref, user.uid);
      const player = room.players?.[user.uid];
      if (!player) return json(200, { ok: true });
      const players = { ...(room.players || {}) };
      if (room.status === 'lobby') delete players[user.uid];
      else players[user.uid] = { ...player, connected: false, lastSeen: 0 };
      let hostUid = room.hostUid;
      if (hostUid === user.uid && Object.keys(players).length) hostUid = Object.keys(players)[0];
      await ref.update({ players, hostUid, updatedAt: FieldValue.serverTimestamp() });
      return json(200, { ok: true });
    }

    if (action === 'mysteryStart' || action === 'mysteryReveal' || action === 'mysteryAnswer' || action === 'mysteryNext') {
      const result = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw fail(404, 'Δεν βρέθηκε το δωμάτιο.');
        const room = snap.data();
        if (room.gameType !== 'mystery') throw fail(409, 'Το δωμάτιο δεν είναι για τη Μυστική Ταυτότητα.');
        const member = room.players?.[user.uid];
        if (!member) throw fail(403, 'Δεν συμμετέχεις σε αυτό το δωμάτιο.');
        if (action !== 'mysteryAnswer') requireHost(room, user.uid);
        const update = { updatedAt: FieldValue.serverTimestamp() };
        let answerResult = null;
        if (action === 'mysteryStart') {
          if (room.status !== 'lobby') throw fail(409, 'Η παρτίδα έχει ήδη ξεκινήσει.');
          if (Object.keys(room.players || {}).length < 2) throw fail(409, 'Χρειάζονται τουλάχιστον δύο παίκτες.');
          const order = shuffled(MYSTERY_CASES.map(item => item.id)).slice(0, 5);
          update.status = 'playing';
          update.mystery = { caseOrder: order, caseIndex: 0, clueIndex: 0, answers: {}, privateResults: {}, finished: false };
        } else {
          if (room.status !== 'playing') throw fail(409, 'Δεν υπάρχει ενεργή παρτίδα.');
          const game = { ...(room.mystery || {}) };
          const item = currentMysteryCase(room);
          if (!item) throw fail(409, 'Δεν βρέθηκε η τρέχουσα μυστική ταυτότητα.');
          if (action === 'mysteryReveal') {
            game.clueIndex = Math.min(item.clues.length - 1, (Number(game.clueIndex) || 0) + 1);
            update.mystery = game;
          } else if (action === 'mysteryAnswer') {
            if (game.answers?.[user.uid]?.caseIndex === game.caseIndex) throw fail(409, 'Έχεις ήδη απαντήσει σε αυτή τη μυστική ταυτότητα.');
            const answer = clean(body.answer, 80);
            if (!item.options.includes(answer)) throw fail(400, 'Επίλεξε μία από τις διαθέσιμες απαντήσεις.');
            const correct = answer === item.answer;
            const points = mysteryPoints(correct, game.clueIndex);
            const players = { ...(room.players || {}) };
            players[user.uid] = { ...member, score: Math.max(0, Number(member.score) || 0) + points, correct: Math.max(0, Number(member.correct) || 0) + (correct ? 1 : 0), lastSeen: Date.now() };
            game.answers = { ...(game.answers || {}), [user.uid]: { caseIndex: game.caseIndex, correct } };
            game.privateResults = { ...(game.privateResults || {}), [user.uid]: { correct, points, answer: item.answer, reference: item.reference } };
            update.players = players;
            update.mystery = game;
            answerResult = { correct, points, answer: item.answer, reference: item.reference };
          } else if (action === 'mysteryNext') {
            const currentIndex = Number(game.caseIndex) || 0;
            if (currentIndex + 1 >= (game.caseOrder || []).length) {
              update.status = 'finished';
              game.finished = true;
            } else {
              game.caseIndex = currentIndex + 1;
              game.clueIndex = 0;
              game.answers = {};
              game.privateResults = {};
            }
            update.mystery = game;
          }
        }
        tx.update(ref, update);
        return { result: answerResult };
      });
      const room = await ref.get();
      return json(200, { ok: true, ...(result.result || {}), room: safeRoomView(room.data(), user.uid) });
    }

    if (action === 'palermoStart') {
      const result = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw fail(404, 'Δεν βρέθηκε το δωμάτιο.');
        const room = snap.data();
        requireHost(room, user.uid);
        if (room.gameType !== 'palermo' || room.status !== 'lobby') throw fail(409, 'Το δωμάτιο δεν βρίσκεται σε αναμονή για Παλέρμο.');
        const privateRoles = buildPalermoRoleAssignments(room.players, body.selectedRoles, PALERMO_ROLES);
        const players = Object.fromEntries(Object.entries(room.players || {}).map(([uid, player]) => [uid, { ...player, alive: true, ready: false, score: 0, lastSeen: Number(player.lastSeen) || Date.now() }]));
        tx.update(ref, {
          status: 'playing', players, privateRoles,
          palermo: { phase: 'role-reveal', day: 0, message: 'Κάθε παίκτης βλέπει μόνο τη δική του κάρτα ρόλου.', nightActions: {}, votes: {}, privateNotifications: {}, chat: [], independentWinners: [], winner: null },
          updatedAt: FieldValue.serverTimestamp()
        });
        return true;
      });
      const room = await ref.get();
      return json(200, { ok: true, room: safeRoomView(room.data(), user.uid) });
    }

    if (action.startsWith('palermo')) {
      const result = await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw fail(404, 'Δεν βρέθηκε το δωμάτιο.');
        const room = snap.data();
        if (room.gameType !== 'palermo' || room.status !== 'playing') throw fail(409, 'Δεν υπάρχει ενεργή παρτίδα Παλέρμο.');
        const player = room.players?.[user.uid];
        const ownRole = room.privateRoles?.[user.uid];
        if (!player || !ownRole) throw fail(403, 'Δεν συμμετέχεις σε αυτή την παρτίδα.');
        const game = { ...(room.palermo || {}) };
        const players = { ...(room.players || {}) };
        const privateRoles = { ...(room.privateRoles || {}) };
        const privateNotifications = { ...(game.privateNotifications || {}) };
        if (action === 'palermoReady') {
          if (game.phase !== 'role-reveal') throw fail(409, 'Η αποκάλυψη ρόλων έχει ολοκληρωθεί.');
          players[user.uid] = { ...player, ready: true, lastSeen: Date.now() };
          const allReady = Object.values(players).filter(p => Number(p.lastSeen) > Date.now() - ACTIVE_MS).every(p => p.ready === true);
          if (allReady) {
            game.phase = 'night';
            game.day = 1;
            game.message = 'Έπεσε η νύχτα. Οι ειδικοί ρόλοι εκτελούν τις μυστικές ενέργειές τους.';
          }
        } else if (action === 'palermoNightAction') {
          if (game.phase !== 'night' || player.alive === false) throw fail(409, 'Δεν μπορείς να εκτελέσεις νυχτερινή ενέργεια τώρα.');
          const type = String(body.type || '');
          const targetUid = String(body.targetUid || '');
          const target = players[targetUid];
          if (!target || target.alive === false || (targetUid === user.uid && type !== 'protect')) throw fail(400, type === 'protect' ? 'Επίλεξε έναν ζωντανό παίκτη για προστασία.' : 'Επίλεξε άλλον ζωντανό παίκτη.');
          const valid = (ownRole.roleId === 'cain' || ownRole.roleId === 'ahab') ? type === 'kill'
            : ownRole.roleId === 'luke' ? type === 'protect'
            : false;
          if (!valid) throw fail(403, 'Ο ρόλος σου δεν έχει αυτή τη νυχτερινή ενέργεια.');
          if (game.nightActions?.[user.uid]) throw fail(409, 'Η νυχτερινή σου ενέργεια έχει ήδη καταχωριστεί.');
          game.nightActions = { ...(game.nightActions || {}), [user.uid]: { type, targetUid } };
          players[user.uid] = { ...player, lastSeen: Date.now() };
          if (type === 'investigate') {
            const targetRole = privateRoles[targetUid];
            const isVisibleEvil = targetRole?.team === 'evil' && targetRole.roleId !== 'ahab';
            privateNotifications[user.uid] = {
              day: game.day,
              title: 'Αποτέλεσμα έρευνας',
              message: isVisibleEvil ? `${target.name} είναι στην ομάδα των κακών.` : `${target.name} δεν αναγνωρίστηκε ως μέλος της ομάδας των κακών από την έρευνά σου.`
            };
          }
        } else if (action === 'palermoJudasDefect') {
          if (game.phase !== 'day' || player.alive === false || ownRole.roleId !== 'judas' || ownRole.team !== 'good' || ownRole.hasDefected || ownRole.abilityUsed) throw fail(409, 'Η ιδιότητα του προδότη δεν είναι διαθέσιμη.');
          convertJudasToEvil(privateRoles, user.uid);
          privateNotifications[user.uid] = { day: game.day, title: 'Η προδοσία ολοκληρώθηκε', message: `Έχεις περάσει στους κακούς. Οι δολοφόνοι είναι: ${privateRoles[user.uid].knowsKillers.map(id => players[id]?.name || 'Άγνωστος').join(' και ')}.` };
          const winner = resolvePalermoVictory(players, privateRoles);
          if (winner) { game.winner = winner; game.phase = 'finished'; room.status = 'finished'; }
        } else if (action === 'palermoChat') {
          if (game.phase !== 'day' || player.alive === false) throw fail(409, 'Η συζήτηση είναι διαθέσιμη μόνο στους ζωντανούς παίκτες κατά τη διάρκεια της ημέρας.');
          const message = clean(body.message, 240);
          if (message.length < 1) throw fail(400, 'Γράψε πρώτα ένα μήνυμα.');
          if (Date.now() - (Number(player.lastChatAt) || 0) < 900) throw fail(429, 'Περίμενε λίγο πριν στείλεις άλλο μήνυμα.');
          players[user.uid] = { ...player, lastChatAt: Date.now(), lastSeen: Date.now() };
          game.chat = [...(Array.isArray(game.chat) ? game.chat : []), { id: `${user.uid}_${Date.now()}`, uid: user.uid, name: player.name, message, createdAt: Date.now() }].slice(-24);
        } else if (action === 'palermoVote') {
          if (game.phase !== 'day' || player.alive === false) throw fail(409, 'Η ψηφοφορία δεν είναι διαθέσιμη τώρα.');
          const targetUid = String(body.targetUid || '');
          if (!players[targetUid] || players[targetUid].alive === false || targetUid === user.uid) throw fail(400, 'Επίλεξε άλλον ζωντανό παίκτη.');
          if (game.votes?.[user.uid]) throw fail(409, 'Έχεις ήδη ψηφίσει.');
          game.votes = { ...(game.votes || {}), [user.uid]: targetUid };
        } else if (action === 'palermoResolveNight') {
          requireHost(room, user.uid);
          if (game.phase !== 'night') throw fail(409, 'Δεν είναι ώρα να λυθεί η νύχτα.');
          const livingIds = Object.keys(players).filter(id => players[id].alive !== false && Number(players[id].lastSeen) > Date.now() - ACTIVE_MS);
          const abilityOwners = livingIds.filter(id => ['cain', 'ahab', 'luke'].includes(privateRoles[id]?.roleId));
          if (abilityOwners.some(id => !game.nightActions?.[id])) throw fail(409, 'Περίμενε να ολοκληρώσουν τις νυχτερινές ενέργειες οι ειδικοί ρόλοι.');
          const killers = livingIds.filter(id => ['cain', 'ahab'].includes(privateRoles[id]?.roleId));
          const targets = killers.map(id => game.nightActions?.[id]?.targetUid).filter(Boolean);
          const nominatedTarget = chooseMajorityTarget(targets);
          const killTarget = nominatedTarget && privateRoles[nominatedTarget]?.team !== 'evil' ? nominatedTarget : null;
          const protectedTarget = livingIds.map(id => game.nightActions?.[id]).find(actionItem => actionItem?.type === 'protect')?.targetUid || null;
          const eliminated = killTarget && killTarget !== protectedTarget ? eliminatePalermoPlayer(players, privateRoles, killTarget, 'νυχτερινή επίθεση') : [];
          game.message = eliminated.length ? `Η νύχτα έφερε αναστάτωση: ${eliminated.map(item => item.name).join(' και ')} αποχώρησε/αποχώρησαν.` : 'Η πόλη ξύπνησε χωρίς αποχώρηση αυτή τη νύχτα.';
          game.lastEliminated = eliminated;
          game.phase = 'day';
          game.nightActions = {};
          game.votes = {};
          const winner = resolvePalermoVictory(players, privateRoles);
          if (winner) { game.winner = winner; room.status = 'finished'; }
        } else if (action === 'palermoResolveVote') {
          requireHost(room, user.uid);
          if (game.phase !== 'day') throw fail(409, 'Δεν είναι ώρα για καταμέτρηση ψήφων.');
          const livingIds = Object.keys(players).filter(id => players[id].alive !== false && Number(players[id].lastSeen) > Date.now() - ACTIVE_MS);
          if (livingIds.some(id => !game.votes?.[id])) throw fail(409, 'Περίμενε να ψηφίσουν όλοι οι ζωντανοί παίκτες.');
          const voteValues = Object.values(game.votes || {});
          const voteTarget = chooseMajorityTarget(voteValues);
          const tied = voteValues.length > 0 && !voteTarget;
          const eliminated = voteTarget ? eliminatePalermoPlayer(players, privateRoles, voteTarget, 'ψηφοφορία') : [];
          const independentWinners = [...(game.independentWinners || [])];
          for (const item of eliminated) if (privateRoles[item.id]?.roleId === 'jezebel') independentWinners.push(item.id);
          game.independentWinners = [...new Set(independentWinners)];
          game.lastEliminated = eliminated;
          game.message = tied ? 'Η ψηφοφορία έληξε ισόπαλη. Κανείς δεν αποχώρησε.' : eliminated.length ? `Η ψηφοφορία αποφάσισε την αποχώρηση: ${eliminated.map(item => item.name).join(' και ')}.${independentWinners.length ? ' Η Ιεζάβελ πέτυχε την προσωπική της νίκη.' : ''}` : 'Δεν υπήρξε απόφαση στην ψηφοφορία.';
          game.votes = {};
          const jesterVotedOut = eliminated.some(item => privateRoles[item.id]?.roleId === 'jezebel');
          const winner = jesterVotedOut ? 'independent' : resolvePalermoVictory(players, privateRoles);
          if (winner) { game.winner = winner; room.status = 'finished'; game.phase = 'finished'; }
          else { game.phase = 'night'; game.day = (Number(game.day) || 1) + 1; }
        } else {
          throw fail(400, 'Άγνωστη ενέργεια Παλέρμο.');
        }
        tx.update(ref, {
          players,
          privateRoles,
          palermo: { ...game, privateNotifications },
          status: room.status || 'playing',
          updatedAt: FieldValue.serverTimestamp()
        });
        return true;
      });
      const snap = await ref.get();
      return json(200, { ok: true, room: safeRoomView(snap.data(), user.uid) });
    }

    throw fail(400, 'Άγνωστη ενέργεια ειδικού παιχνιδιού.');
  } catch (error) {
    console.error('Special game API:', error?.statusCode || 500, clean(error?.message, 240));
    return json(error.statusCode || 500, { error: error.statusCode ? error.message : 'Παρουσιάστηκε πρόβλημα στο ειδικό παιχνίδι. Δοκίμασε ξανά.' });
  }
}

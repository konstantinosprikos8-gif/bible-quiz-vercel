import { randomInt } from 'node:crypto';
import { db, requireUser, readBody, json, FieldValue, cleanName } from './_firebase.mjs';
import { MYSTERY_CASES, PALERMO_ROLES } from './special-game-data.mjs';
import { shuffled, mysteryPoints, buildPalermoRoleAssignments, resolvePalermoVictory, eliminatePalermoPlayer, chooseMajorityTarget, convertJudasToEvil } from './special-game-logic.mjs';
import { analyzePalermoSetup } from '../public/assets/js/app/palermo-balance.v1.mjs';

const CODE = /^\d{4}$/;
const MAX_PLAYERS = 16;
const ACTIVE_MS = 90_000;
const ROLE_IDS = new Set(Object.keys(PALERMO_ROLES));
const NIGHT_ACTION_ROLES = new Set(['cain', 'ahab', 'luke', 'mordecai', 'gehazi', 'joseph']);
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

function activeLivingIds(players = {}, now = Date.now()) {
  return Object.keys(players).filter(uid => players[uid].alive !== false && Number(players[uid].lastSeen) > now - ACTIVE_MS);
}

function requiredNightActorIds(players, privateRoles, game, now = Date.now()) {
  const active = activeLivingIds(players, now);
  const gehaziUid = active.find(uid => privateRoles[uid]?.roleId === 'gehazi');
  const blockTargetUid = gehaziUid && game.nightActions?.[gehaziUid]?.type === 'block' ? game.nightActions[gehaziUid].targetUid : '';
  return active.filter(uid => {
    const role = privateRoles[uid];
    if (!role || !NIGHT_ACTION_ROLES.has(role.roleId) || uid === blockTargetUid) return false;
    return !PALERMO_ROLES[role.roleId]?.oncePerGame || role.abilityUsed !== true || !!game.nightActions?.[uid];
  });
}

function resolvePalermoNight(game, players, privateRoles, privateNotifications) {
  const livingIds = Object.keys(players).filter(uid => players[uid].alive !== false);
  const gehaziUid = livingIds.find(uid => privateRoles[uid]?.roleId === 'gehazi');
  const blockTargetUid = gehaziUid && game.nightActions?.[gehaziUid]?.type === 'block' ? game.nightActions[gehaziUid].targetUid : '';
  for (const [uid, action] of Object.entries(game.nightActions || {})) {
    if (uid === blockTargetUid) continue;
    const role = privateRoles[uid];
    if (role?.roleId === 'gehazi' && action.type === 'block') {
      privateRoles[uid] = { ...role, abilityUsed: true };
    } else if (role?.roleId === 'mordecai' && action.type === 'investigatePair') {
      const first = privateRoles[action.targetUid];
      const second = privateRoles[action.secondTargetUid];
      privateRoles[uid] = { ...role, abilityUsed: true };
      privateNotifications[uid] = {
        day: game.day,
        title: 'Μυστική έρευνα',
        message: `${players[action.targetUid]?.name || 'Ο πρώτος παίκτης'} και ${players[action.secondTargetUid]?.name || 'ο δεύτερος παίκτης'} ανήκουν ${first?.team === second?.team ? 'στην ίδια ομάδα' : 'σε διαφορετικές ομάδες'}. Κράτησε το στοιχείο μυστικό.`
      };
    } else if (role?.roleId === 'joseph' && action.type === 'dream') {
      const livingKillers = livingIds.filter(id => ['cain', 'ahab'].includes(privateRoles[id]?.roleId)).length;
      const clue = livingKillers === 2 ? 'Το όνειρο δείχνει δύο σκιές ακόμη ανάμεσα στους ζωντανούς.' : livingKillers === 1 ? 'Το όνειρο δείχνει πως μία σκιά έφυγε και μία παραμένει.' : 'Το όνειρο δείχνει πως η νύχτα δεν κρύβει πια δολοφόνο.';
      privateRoles[uid] = { ...role, team: action.targetUid, abilityUsed: true };
      privateNotifications[uid] = {
        day: game.day,
        title: 'Ερμηνεία ονείρου',
        message: `Επέλεξες να βοηθήσεις ${action.targetUid === 'good' ? 'τους καλούς' : 'τους κακούς'}. ${clue} Από εδώ και πέρα κερδίζεις μαζί τους.`
      };
    }
  }
  const killerIds = livingIds.filter(uid => ['cain', 'ahab'].includes(privateRoles[uid]?.roleId) && uid !== blockTargetUid);
  const killerTargets = killerIds.map(uid => game.nightActions?.[uid]).filter(item => item?.type === 'kill').map(item => item.targetUid);
  const nominatedTarget = chooseMajorityTarget(killerTargets);
  const killTarget = nominatedTarget && privateRoles[nominatedTarget]?.team !== 'evil' ? nominatedTarget : null;
  const doctorUid = livingIds.find(uid => privateRoles[uid]?.roleId === 'luke' && uid !== blockTargetUid);
  const protectedTarget = doctorUid && game.nightActions?.[doctorUid]?.type === 'protect' ? game.nightActions[doctorUid].targetUid : '';
  const eliminated = killTarget && killTarget !== protectedTarget ? eliminatePalermoPlayer(players, privateRoles, killTarget, 'νυχτερινή επίθεση') : [];
  game.message = eliminated.length ? `Η νύχτα έφερε αναστάτωση: ${eliminated.map(item => item.name).join(' και ')} αποχώρησε/αποχώρησαν.` : 'Η πόλη ξύπνησε χωρίς αποχώρηση αυτή τη νύχτα.';
  game.lastEliminated = eliminated;
  game.lastVoteTally = [];
  game.lastVoteEliminated = [];
  game.lastVoteWasRunoff = false;
  game.runoffCandidates = [];
  game.phase = 'day';
  game.nightActions = {};
  game.votes = {};
  game.bonusVotes = {};
  game.bonusVoteSkipped = {};
  const winner = resolvePalermoVictory(players, privateRoles);
  return winner;
}

function resolvePalermoVote(game, players, privateRoles) {
  const isRunoff = game.phase === 'runoff-vote';
  const votes = Object.values(game.votes || {});
  const bonusVotes = isRunoff ? [] : Object.values(game.bonusVotes || {});
  const candidateIds = isRunoff
    ? (Array.isArray(game.runoffCandidates) ? game.runoffCandidates : [])
    : activeLivingIds(players);
  const tally = new Map(candidateIds.map(uid => [uid, 0]));
  [...votes, ...bonusVotes].forEach(uid => { if (tally.has(uid)) tally.set(uid, tally.get(uid) + 1); });
  const highest = Math.max(0, ...tally.values());
  const leaders = highest ? [...tally.entries()].filter(([, count]) => count === highest).map(([uid]) => uid) : [];
  game.lastVoteTally = [...tally.entries()].map(([uid, count]) => ({ uid, votes: count }));
  game.lastVoteWasRunoff = isRunoff;
  game.lastVoteEliminated = [];
  const tied = leaders.length > 1;
  const voteTarget = leaders.length === 1 ? leaders[0] : '';
  game.votes = {};
  game.bonusVotes = {};
  game.bonusVoteSkipped = {};
  if (!isRunoff && tied) {
    game.runoffCandidates = leaders;
    game.phase = 'runoff-vote';
    game.message = `Ισοπαλία μεταξύ ${leaders.map(uid => players[uid]?.name || 'παίκτη').join(' και ')}. Ξεκινά επαναψηφοφορία μόνο ανάμεσά τους.`;
    return null;
  }
  game.runoffCandidates = [];
  if (voteTarget) {
    const abigailUid = Object.keys(players).find(uid => players[uid].alive !== false && privateRoles[uid]?.roleId === 'abigail' && !privateRoles[uid]?.abilityUsed);
    if (abigailUid) {
      game.pendingVoteTargetUid = voteTarget;
      game.voteResultAt = Date.now();
      game.message = `Η ψηφοφορία ανέδειξε τον/την ${players[voteTarget]?.name || 'παίκτη'}. Η Αβιγαία μπορεί να μεσολαβήσει πριν εφαρμοστεί η απομάκρυνση.`;
      game.phase = 'vote-result';
      return null;
    }
    const eliminated = eliminatePalermoPlayer(players, privateRoles, voteTarget, 'ψηφοφορία');
    const independentWinners = [...(game.independentWinners || [])];
    for (const item of eliminated) if (privateRoles[item.id]?.roleId === 'jezebel') independentWinners.push(item.id);
    game.independentWinners = [...new Set(independentWinners)];
    game.lastEliminated = eliminated;
    game.lastVoteEliminated = eliminated;
    game.message = eliminated.length ? `Η ψηφοφορία αποφάσισε την αποχώρηση: ${eliminated.map(item => item.name).join(' και ')}.` : 'Δεν υπήρξε απόφαση στην ψηφοφορία.';
    const jesterVotedOut = eliminated.some(item => privateRoles[item.id]?.roleId === 'jezebel');
    const winner = jesterVotedOut ? 'independent' : resolvePalermoVictory(players, privateRoles);
    if (winner) {
      game.winner = winner;
      game.phase = 'finished';
      return winner;
    }
  } else {
    game.message = tied ? 'Η επαναψηφοφορία έληξε ξανά ισόπαλη. Κανείς δεν αποχώρησε.' : 'Δεν υπήρξε απόφαση στην ψηφοφορία.';
  }
  game.isRunoff = false;
  game.phase = 'night';
  game.day = (Number(game.day) || 1) + 1;
  return null;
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
    const activeLiving = activeLivingIds(room.players || {});
    const allLiving = Object.keys(room.players || {}).filter(uid => room.players[uid].alive !== false);
    const activeGame = room.palermo || {};
    const liveVotePhase = ['day', 'runoff-vote'].includes(activeGame.phase);
    const voteCandidates = activeGame.phase === 'runoff-vote'
      ? (Array.isArray(activeGame.runoffCandidates) ? activeGame.runoffCandidates.filter(uid => allLiving.includes(uid)) : [])
      : allLiving;
    const liveVoteCounts = new Map(voteCandidates.map(uid => [uid, 0]));
    if (liveVotePhase) {
      const currentVotes = [...Object.values(activeGame.votes || {}), ...(activeGame.phase === 'runoff-vote' ? [] : Object.values(activeGame.bonusVotes || {}))];
      currentVotes.forEach(uid => { if (liveVoteCounts.has(uid)) liveVoteCounts.set(uid, liveVoteCounts.get(uid) + 1); });
    }
    const voteTally = liveVotePhase
      ? [...liveVoteCounts.entries()].map(([uid, votes]) => ({ uid, votes }))
      : (Array.isArray(activeGame.lastVoteTally) ? activeGame.lastVoteTally : []);
    const blockedByUid = activeLiving.find(playerId => room.privateRoles?.[playerId]?.roleId === 'gehazi' && room.palermo?.nightActions?.[playerId]?.type === 'block');
    const blockedUid = blockedByUid ? room.palermo.nightActions[blockedByUid].targetUid : '';
    if (room.status === 'finished') {
      base.finalRoles = Object.entries(room.privateRoles || {}).map(([playerId, privateRole]) => ({
        id: playerId,
        name: clean(room.players?.[playerId]?.name, 24),
        roleId: privateRole.roleId,
        title: PALERMO_ROLES[privateRole.roleId]?.title || 'Μαθητής του Ιησού',
        team: privateRole.team,
        hasDefected: privateRole.hasDefected === true,
        alive: room.players?.[playerId]?.alive !== false
      }));
    }
    base.palermo = {
      phase: room.palermo?.phase || 'lobby',
      day: Number(room.palermo?.day) || 0,
      selectedRoles: Array.isArray(room.palermo?.selectedRoles) ? room.palermo.selectedRoles : [],
      hasPaulInGame: Object.values(room.privateRoles || {}).some(role => role?.roleId === 'paul'),
      message: clean(room.palermo?.message, 260),
      winner: room.palermo?.winner || null,
      independentWinners: Array.isArray(room.palermo?.independentWinners) ? room.palermo.independentWinners : [],
      voteCount: Object.keys(room.palermo?.votes || {}).filter(playerId => activeLiving.includes(playerId)).length,
      livingCount: activeLiving.length,
      nightActionCount: Object.keys(room.palermo?.nightActions || {}).filter(playerId => activeLiving.includes(playerId)).length,
      nightRequiredCount: requiredNightActorIds(room.players || {}, room.privateRoles || {}, room.palermo || {}).length,
      recognitionCount: Object.keys(room.palermo?.recognitionReady || {}).filter(playerId => activeLiving.includes(playerId)).length,
      runoffCandidates: Array.isArray(room.palermo?.runoffCandidates) ? room.palermo.runoffCandidates : [],
      voteTally: voteTally.map(item => ({
        id: item.uid,
        name: clean(room.players?.[item.uid]?.name, 24),
        votes: Math.max(0, Number(item.votes) || 0)
      })),
      lastVoteEliminated: (Array.isArray(room.palermo?.lastVoteEliminated) ? room.palermo.lastVoteEliminated : []).map(item => {
        const role = room.privateRoles?.[item.id];
        return { id: item.id, name: clean(room.players?.[item.id]?.name || item.name, 24), title: PALERMO_ROLES[role?.roleId]?.title || 'Μαθητής του Ιησού', roleId: role?.roleId || 'disciple', team: role?.team || 'good' };
      }),
      pendingVoteTargetName: room.palermo?.pendingVoteTargetUid ? clean(room.players?.[room.palermo.pendingVoteTargetUid]?.name, 24) : '',
      voteResultAt: Number(room.palermo?.voteResultAt) || 0,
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
        myActionSubmitted: !!room.palermo?.nightActions?.[uid] || blockedUid === uid,
        myAbilityBlocked: blockedUid === uid,
        myRecognitionReady: room.palermo?.recognitionReady?.[uid] === true,
        hasPaulInGame: ['cain', 'ahab', 'paul'].includes(privateRole.roleId) && Object.values(room.privateRoles || {}).some(role => role?.roleId === 'paul'),
        mySelfProtectionUsed: privateRole.selfProtectionUsed === true,
        myVoteSubmitted: !!room.palermo?.votes?.[uid],
        myVoteTargetId: room.palermo?.votes?.[uid] || '',
        myBonusVoteSubmitted: !!room.palermo?.bonusVotes?.[uid],
        myBonusVoteSkipped: room.palermo?.bonusVoteSkipped?.[uid] === Number(room.palermo?.day),
        nightTargetIds: privateRole.roleId === 'gehazi'
          ? activeLiving.filter(playerId => playerId !== uid && NIGHT_ACTION_ROLES.has(room.privateRoles?.[playerId]?.roleId) && (!PALERMO_ROLES[room.privateRoles?.[playerId]?.roleId]?.oncePerGame || !room.privateRoles?.[playerId]?.abilityUsed))
          : []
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
        const isInitialLobby = room.status === 'lobby';
        const isRematchRoleSelection = room.status === 'playing' && room.palermo?.phase === 'role-selection';
        if (room.gameType !== 'palermo' || (!isInitialLobby && !isRematchRoleSelection)) throw fail(409, 'Το δωμάτιο δεν βρίσκεται σε επιλογή ρόλων για Παλέρμο.');
        const privateRoles = buildPalermoRoleAssignments(room.players, body.selectedRoles, PALERMO_ROLES);
        const players = Object.fromEntries(Object.entries(room.players || {}).map(([uid, player]) => [uid, { ...player, alive: true, ready: false, score: 0, lastSeen: Date.now() }]));
        tx.update(ref, {
          status: 'playing', players, privateRoles,
          palermo: { phase: 'role-reveal', day: 0, message: 'Κάθε παίκτης βλέπει μόνο τη δική του κάρτα ρόλου.', selectedRoles: Array.isArray(body.selectedRoles) ? [...new Set(body.selectedRoles.map(String))] : [], recognitionReady: {}, nightActions: {}, votes: {}, lastVoteTally: [], lastVoteEliminated: [], runoffCandidates: [], privateNotifications: {}, chat: [], independentWinners: [], winner: null },
          updatedAt: FieldValue.serverTimestamp()
        });
        return true;
      });
      const room = await ref.get();
      const balance = analyzePalermoSetup({
        playerCount: Object.keys(room.data()?.players || {}).length,
        selectedRoleIds: body.selectedRoles,
        roles: PALERMO_ROLES,
        includeSuggestions: false
      });
      return json(200, { ok: true, room: safeRoomView(room.data(), user.uid), balance });
    }

    if (action === 'palermoRestart') {
      await db().runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw fail(404, 'Δεν βρέθηκε το δωμάτιο.');
        const room = snap.data();
        requireHost(room, user.uid);
        if (room.gameType !== 'palermo' || room.status !== 'finished') throw fail(409, 'Η παρτίδα δεν έχει ολοκληρωθεί ακόμη.');
        const players = Object.fromEntries(Object.entries(room.players || {}).map(([uid, player]) => [uid, { ...player, alive: true, ready: false, lastSeen: Date.now() }]));
        tx.update(ref, {
          status: 'playing', players, privateRoles: {},
          palermo: { phase: 'role-selection', day: 0, message: 'Ο οικοδεσπότης επιλέγει ξανά τους ρόλους για την ίδια ομάδα.', selectedRoles: [], recognitionReady: {}, nightActions: {}, votes: {}, lastVoteTally: [], lastVoteEliminated: [], runoffCandidates: [], privateNotifications: {}, chat: [], independentWinners: [], winner: null },
          updatedAt: FieldValue.serverTimestamp()
        });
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
            game.phase = 'recognition';
            game.day = 0;
            game.recognitionReady = {};
            game.message = 'Πρώτη νύχτα γνωριμίας: οι δολοφόνοι αναγνωρίζονται, αλλά κανείς δεν χρησιμοποιεί ικανότητα.';
          }
        } else if (action === 'palermoRecognitionReady') {
          if (game.phase !== 'recognition' || player.alive === false) throw fail(409, 'Δεν είναι ώρα για τη νύχτα γνωριμίας.');
          game.recognitionReady = { ...(game.recognitionReady || {}), [user.uid]: true };
          players[user.uid] = { ...player, lastSeen: Date.now() };
          const activePlayers = activeLivingIds(players);
          if (activePlayers.every(id => game.recognitionReady?.[id] === true)) {
            game.phase = 'day';
            game.day = 1;
            game.message = 'Η πρώτη νύχτα ήταν μόνο γνωριμίας. Ξεκίνησε η 1η μέρα· οι νυχτερινές ικανότητες αρχίζουν μετά την πρώτη ψηφοφορία.';
          }
        } else if (action === 'palermoNightAction') {
          if (game.phase !== 'night' || player.alive === false) throw fail(409, 'Δεν μπορείς να εκτελέσεις νυχτερινή ενέργεια τώρα.');
          const type = String(body.type || '');
          const targetUid = String(body.targetUid || '');
          const secondTargetUid = String(body.secondTargetUid || '');
          const target = players[targetUid];
          const activeGehaziUid = activeLivingIds(players).find(id => privateRoles[id]?.roleId === 'gehazi');
          const blockedUid = activeGehaziUid && game.nightActions?.[activeGehaziUid]?.type === 'block' ? game.nightActions[activeGehaziUid].targetUid : '';
          if (blockedUid === user.uid) throw fail(403, 'Η ικανότητά σου μπλοκαρίστηκε για απόψε.');
          const roleAbility = PALERMO_ROLES[ownRole.roleId]?.ability;
          const valid = (['cain', 'ahab'].includes(ownRole.roleId) && type === 'kill')
            || (ownRole.roleId === 'luke' && type === 'protect')
            || (ownRole.roleId === 'gehazi' && type === 'block' && !ownRole.abilityUsed)
            || (ownRole.roleId === 'mordecai' && type === 'investigatePair' && !ownRole.abilityUsed)
            || (ownRole.roleId === 'joseph' && type === 'dream' && !ownRole.abilityUsed && ['good', 'evil'].includes(targetUid));
          if (!valid || !roleAbility) throw fail(403, 'Ο ρόλος σου δεν έχει αυτή τη νυχτερινή ενέργεια ή την έχει ήδη χρησιμοποιήσει.');
          if (game.nightActions?.[user.uid]) throw fail(409, 'Η νυχτερινή σου ενέργεια έχει ήδη καταχωριστεί.');
          players[user.uid] = { ...player, lastSeen: Date.now() };
          if (type === 'dream') {
            game.nightActions = { ...(game.nightActions || {}), [user.uid]: { type, targetUid } };
          } else {
            if (!target || target.alive === false || (targetUid === user.uid && type !== 'protect')) throw fail(400, type === 'protect' ? 'Επίλεξε έναν ζωντανό παίκτη για προστασία.' : 'Επίλεξε άλλον ζωντανό παίκτη.');
            if (type === 'protect' && targetUid === user.uid && ownRole.selfProtectionUsed) throw fail(409, 'Έχεις ήδη προστατεύσει τον εαυτό σου μία φορά. Μπορείς να προστατεύσεις άλλον παίκτη.');
            if (type === 'investigatePair') {
              const secondTarget = players[secondTargetUid];
              if (!secondTarget || secondTarget.alive === false || secondTargetUid === targetUid || targetUid === user.uid || secondTargetUid === user.uid) throw fail(400, 'Επίλεξε δύο διαφορετικούς ζωντανούς παίκτες.');
              game.nightActions = { ...(game.nightActions || {}), [user.uid]: { type, targetUid, secondTargetUid } };
            } else if (type === 'block') {
              const targetRole = privateRoles[targetUid];
              if (!NIGHT_ACTION_ROLES.has(targetRole?.roleId) || (PALERMO_ROLES[targetRole.roleId]?.oncePerGame && targetRole.abilityUsed)) throw fail(400, 'Επίλεξε ζωντανό ρόλο με διαθέσιμη νυχτερινή ικανότητα.');
              game.nightActions = { ...(game.nightActions || {}), [user.uid]: { type, targetUid } };
            } else {
              game.nightActions = { ...(game.nightActions || {}), [user.uid]: { type, targetUid } };
              if (type === 'protect' && targetUid === user.uid) privateRoles[user.uid] = { ...ownRole, selfProtectionUsed: true };
            }
          }
          const requiredActors = requiredNightActorIds(players, privateRoles, game);
          if (requiredActors.every(id => !!game.nightActions?.[id])) {
            const winner = resolvePalermoNight(game, players, privateRoles, privateNotifications);
            if (winner) { game.winner = winner; room.status = 'finished'; game.phase = 'finished'; }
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
        } else if (action === 'palermoBonusVote') {
          if (game.phase !== 'day' || player.alive === false || ownRole.roleId !== 'absalom' || ownRole.abilityUsed) throw fail(409, 'Η επιπλέον ψήφος δεν είναι διαθέσιμη.');
          if (game.bonusVoteSkipped?.[user.uid] === Number(game.day)) throw fail(409, 'Παρέλειψες ήδη την επιπλέον ψήφο για σήμερα.');
          const targetUid = String(body.targetUid || '');
          if (!players[targetUid] || players[targetUid].alive === false || targetUid === user.uid) throw fail(400, 'Επίλεξε άλλον ζωντανό παίκτη.');
          game.bonusVotes = { ...(game.bonusVotes || {}), [user.uid]: targetUid };
          players[user.uid] = { ...player, lastSeen: Date.now() };
          privateRoles[user.uid] = { ...ownRole, abilityUsed: true };
        } else if (action === 'palermoSkipBonusVote') {
          if (game.phase !== 'day' || player.alive === false || ownRole.roleId !== 'absalom' || ownRole.abilityUsed) throw fail(409, 'Δεν μπορείς να παραλείψεις αυτή την επιλογή τώρα.');
          game.bonusVoteSkipped = { ...(game.bonusVoteSkipped || {}), [user.uid]: Number(game.day) || 1 };
          players[user.uid] = { ...player, lastSeen: Date.now() };
        } else if (action === 'palermoVote') {
          const isRunoff = game.phase === 'runoff-vote';
          if (!['day', 'runoff-vote'].includes(game.phase) || player.alive === false) throw fail(409, 'Η ψηφοφορία δεν είναι διαθέσιμη τώρα.');
          if (!isRunoff && ownRole.roleId === 'absalom' && !ownRole.abilityUsed && game.bonusVoteSkipped?.[user.uid] !== Number(game.day)) throw fail(409, 'Διάλεξε πρώτα την επιπλέον ψήφο ή παράλειψέ την.');
          const targetUid = String(body.targetUid || '');
          const allowedTargets = isRunoff ? (Array.isArray(game.runoffCandidates) ? game.runoffCandidates : []) : [];
          if (!players[targetUid] || players[targetUid].alive === false || (isRunoff ? !allowedTargets.includes(targetUid) : targetUid === user.uid)) throw fail(400, isRunoff ? 'Επίλεξε έναν από τους παίκτες της επαναψηφοφορίας.' : 'Επίλεξε άλλον ζωντανό παίκτη.');
          game.votes = { ...(game.votes || {}), [user.uid]: targetUid };
          players[user.uid] = { ...player, lastSeen: Date.now() };
          const activeVoters = activeLivingIds(players);
          if (activeVoters.every(id => !!game.votes?.[id])) {
            const winner = resolvePalermoVote(game, players, privateRoles);
            if (winner) { game.winner = winner; room.status = 'finished'; }
          }
        } else if (action === 'palermoAbigailMediate') {
          if (game.phase !== 'vote-result' || !game.pendingVoteTargetUid || player.alive === false || ownRole.roleId !== 'abigail' || ownRole.abilityUsed) throw fail(409, 'Η μεσολάβηση της Αβιγαίας δεν είναι διαθέσιμη.');
          privateRoles[user.uid] = { ...ownRole, abilityUsed: true };
          game.pendingVoteTargetUid = '';
          game.voteResultAt = 0;
          game.lastVoteTally = [];
          game.lastVoteEliminated = [];
          game.lastVoteWasRunoff = false;
          game.runoffCandidates = [];
          game.phase = 'day';
          game.message = 'Η Αβιγαία ακύρωσε την απομάκρυνση. Η πόλη προχωρά σε νέα ψηφοφορία.';
          game.votes = {};
          game.bonusVotes = {};
          game.bonusVoteSkipped = {};
        } else if (action === 'palermoContinueVote') {
          if (game.phase !== 'vote-result' || !game.pendingVoteTargetUid) throw fail(409, 'Δεν υπάρχει αποτέλεσμα που χρειάζεται συνέχεια.');
          const abigailUid = Object.keys(players).find(id => players[id].alive !== false && privateRoles[id]?.roleId === 'abigail' && !privateRoles[id]?.abilityUsed);
          if (abigailUid && ownRole.roleId !== 'abigail' && Date.now() < (Number(game.voteResultAt) || 0) + 20_000) throw fail(409, 'Η Αβιγαία έχει λίγο χρόνο να αποφασίσει αν θα χρησιμοποιήσει τη μεσολάβησή της.');
          const eliminated = eliminatePalermoPlayer(players, privateRoles, game.pendingVoteTargetUid, 'ψηφοφορία');
          const independentWinners = [...(game.independentWinners || [])];
          for (const item of eliminated) if (privateRoles[item.id]?.roleId === 'jezebel') independentWinners.push(item.id);
          game.independentWinners = [...new Set(independentWinners)];
          game.lastEliminated = eliminated;
          game.lastVoteEliminated = eliminated;
          game.message = eliminated.length ? `Η ψηφοφορία αποφάσισε την αποχώρηση: ${eliminated.map(item => item.name).join(' και ')}.` : 'Δεν υπήρξε απόφαση στην ψηφοφορία.';
          game.pendingVoteTargetUid = '';
          game.voteResultAt = 0;
          const jesterVotedOut = eliminated.some(item => privateRoles[item.id]?.roleId === 'jezebel');
          const winner = jesterVotedOut ? 'independent' : resolvePalermoVictory(players, privateRoles);
          if (winner) { game.winner = winner; game.phase = 'finished'; room.status = 'finished'; }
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

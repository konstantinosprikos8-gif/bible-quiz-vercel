import { randomInt } from 'node:crypto';

export function shuffled(items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}


export function chooseMajorityTarget(votes) {
  const tally = new Map();
  for (const target of (Array.isArray(votes) ? votes : []).filter(Boolean)) tally.set(target, (tally.get(target) || 0) + 1);
  const sorted = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  if (!sorted.length || (sorted[1] && sorted[0][1] === sorted[1][1])) return null;
  return sorted[0][0];
}

export function mysteryPoints(correct, clueIndex) {
  if (!correct) return 0;
  return [100, 70, 40][Math.max(0, Math.min(2, Number(clueIndex) || 0))];
}

export function buildPalermoRoleAssignments(playersMap, selectedRoleIds, roleDefinitions) {
  const playerIds = Object.keys(playersMap || {});
  if (playerIds.length < 6 || playerIds.length > 16) throw new Error('Το Βιβλικό Παλέρμο χρειάζεται 6–16 παίκτες.');
  const selected = new Set(Array.isArray(selectedRoleIds) ? selectedRoleIds.map(String) : []);
  selected.add('cain');
  selected.add('ahab');
  for (const id of selected) if (!roleDefinitions[id] || id === 'disciple') throw new Error('Επιλέχθηκε μη έγκυρος ειδικός ρόλος.');
  for (const pair of [['aquila', 'priscilla'], ['david', 'jonathan']]) {
    if (selected.has(pair[0]) !== selected.has(pair[1])) throw new Error('Οι ρόλοι των ζευγαριών πρέπει να επιλέγονται και οι δύο μαζί.');
  }
  if (selected.size > playerIds.length) throw new Error(`Έχεις επιλέξει ${selected.size} ειδικούς ρόλους για ${playerIds.length} παίκτες. Αφαίρεσε κάποιους ρόλους ή πρόσθεσε παίκτες.`);

  const roleIds = [...selected];
  while (roleIds.length < playerIds.length) roleIds.push('disciple');
  const evilCount = roleIds.filter(roleId => roleDefinitions[roleId]?.team === 'evil').length;
  const goodCount = roleIds.filter(roleId => roleDefinitions[roleId]?.team === 'good').length;
  if (evilCount >= goodCount) throw new Error('Οι κακοί είναι ισάριθμοι ή περισσότεροι από τους καλούς στην αρχή. Αφαίρεσε έναν κακό ρόλο ή πρόσθεσε παίκτες.');
  const shuffledIds = shuffled(playerIds);
  const shuffledRoles = shuffled(roleIds);
  const result = {};
  shuffledIds.forEach((uid, index) => {
    result[uid] = {
      roleId: shuffledRoles[index],
      team: roleDefinitions[shuffledRoles[index]].team,
      hasDefected: false,
      abilityUsed: false,
      knowsKillers: [],
      partnerUid: null,
      friendUid: null
    };
  });
  const byRole = Object.fromEntries(Object.entries(result).map(([uid, data]) => [data.roleId, uid]));
  const hasPaulInGame = !!byRole.paul;
  Object.values(result).forEach(role => { role.hasPaulInGame = hasPaulInGame; });
  if (byRole.cain && byRole.ahab) {
    result[byRole.cain].knowsKillers = [byRole.ahab];
    result[byRole.ahab].knowsKillers = [byRole.cain];
  }
  // Palermo reference rule: the Police Officer knows the visible murderer from the start.
  if (byRole.paul && byRole.cain) result[byRole.paul].knowsKillers = [byRole.cain];
  if (byRole.delilah) result[byRole.delilah].knowsKillers = [byRole.cain, byRole.ahab].filter(Boolean);
  if (byRole.judas) result[byRole.judas].team = 'good';
  if (byRole.aquila && byRole.priscilla) {
    result[byRole.aquila].partnerUid = byRole.priscilla;
    result[byRole.priscilla].partnerUid = byRole.aquila;
  }
  if (byRole.david && byRole.jonathan) {
    result[byRole.david].friendUid = byRole.jonathan;
    result[byRole.jonathan].friendUid = byRole.david;
  }
  return result;
}


export function convertJudasToEvil(privateRoles, uid) {
  const ownRole = privateRoles?.[uid];
  if (!ownRole || ownRole.roleId !== 'judas' || ownRole.team !== 'good' || ownRole.hasDefected || ownRole.abilityUsed) {
    throw new Error('Η ιδιότητα του προδότη δεν είναι διαθέσιμη.');
  }
  const knownKillers = Object.keys(privateRoles).filter(id => ['cain', 'ahab'].includes(privateRoles[id]?.roleId));
  privateRoles[uid] = { ...ownRole, team: 'evil', hasDefected: true, abilityUsed: true, knowsKillers: knownKillers };
  return privateRoles[uid];
}

export function resolvePalermoVictory(players, privateRoles) {
  const living = Object.keys(players || {}).filter(uid => players[uid].alive !== false);
  const livingEvil = living.filter(uid => privateRoles?.[uid]?.team === 'evil').length;
  const livingGood = living.filter(uid => privateRoles?.[uid]?.team === 'good').length;
  if (livingEvil === 0) return 'good';
  if (livingEvil >= livingGood) return 'evil';
  return null;
}

export function eliminatePalermoPlayer(players, privateRoles, targetUid, cause) {
  const role = privateRoles?.[targetUid];
  const eliminated = [];
  if (players?.[targetUid]?.alive !== false) {
    players[targetUid].alive = false;
    eliminated.push(targetUid);
  }
  if (role?.partnerUid && players?.[role.partnerUid]?.alive !== false) {
    players[role.partnerUid].alive = false;
    eliminated.push(role.partnerUid);
  }
  return eliminated.map(uid => ({ id: uid, name: players[uid]?.name || 'Παίκτης', cause }));
}

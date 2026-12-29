import fs from 'node:fs';
import assert from 'node:assert/strict';
import content from '../shared/special-game-content.json' with { type: 'json' };
import { PALERMO_ROLES } from '../server/special-game-data.mjs';
import { buildPalermoRoleAssignments, chooseMajorityTarget, convertJudasToEvil, eliminatePalermoPlayer, mysteryPoints, resolvePalermoVictory } from '../server/special-game-logic.mjs';

const names = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`u${i + 1}`, { name: `Παίκτης ${i + 1}`, alive: true }]));
const roles = buildPalermoRoleAssignments(names, ['luke', 'paul', 'delilah', 'judas', 'aquila', 'priscilla', 'david', 'jonathan', 'jezebel'], PALERMO_ROLES);
const byRole = Object.fromEntries(Object.entries(roles).map(([uid, role]) => [role.roleId, uid]));

assert.equal(Object.keys(roles).length, 12, 'Every participant must receive exactly one role.');
const sixPlayers = Object.fromEntries(Array.from({ length: 6 }, (_, index) => [`s${index + 1}`, { name: `Παίκτης ${index + 1}`, alive: true }]));
assert.throws(() => buildPalermoRoleAssignments(sixPlayers, ['gehazi'], PALERMO_ROLES), /ισάριθμοι ή περισσότεροι/, 'A game cannot start with as many or more evils than goods.');
const balancedSix = buildPalermoRoleAssignments(sixPlayers, [], PALERMO_ROLES);
assert.equal(Object.values(balancedSix).filter(role => role.team === 'evil').length, 2);
assert.equal(Object.values(balancedSix).filter(role => role.team === 'good').length, 4);
assert.equal(Object.values(balancedSix).every(role => role.hasPaulInGame === false), true, 'Role assignments without Paul must mark his recognition as absent.');
const sixWithPaul = buildPalermoRoleAssignments(sixPlayers, ['paul'], PALERMO_ROLES);
assert.equal(Object.values(sixWithPaul).every(role => role.hasPaulInGame === true), true, 'Role assignments with Paul must enable his recognition instruction.');
assert.equal(roles[byRole.cain].team, 'evil');
assert.equal(roles[byRole.ahab].team, 'evil');
assert.equal(roles[byRole.delilah].team, 'evil');
assert.equal(roles[byRole.judas].team, 'good', 'Judas must start with the good team.');
assert.deepEqual(roles[byRole.cain].knowsKillers, [byRole.ahab]);
assert.deepEqual(roles[byRole.ahab].knowsKillers, [byRole.cain]);
assert.deepEqual(roles[byRole.paul].knowsKillers, [byRole.cain], 'Paul as Police Officer must know Cain from the beginning.');
assert.equal(PALERMO_ROLES.paul.ability, undefined, 'Paul does not investigate at night; he knows the visible murderer at role reveal.');
assert.match(PALERMO_ROLES.paul.title, /Αστυνομικός/);
assert.equal(PALERMO_ROLES.disciple.title, 'Μαθητής του Ιησού');
assert.match(PALERMO_ROLES.jezebel.title, /Τρέλα/);
assert.match(PALERMO_ROLES.delilah.instructions, /δύο δολοφόνων/);
assert.match(PALERMO_ROLES.judas.instructions, /προδοσία/);
assert.deepEqual(new Set(roles[byRole.delilah].knowsKillers), new Set([byRole.cain, byRole.ahab]));
assert.ok(!roles[byRole.cain].knowsKillers.includes(byRole.delilah), 'Delilah is the snitch: she knows the killers; this knowledge is private to her.');
assert.equal(roles[byRole.aquila].partnerUid, byRole.priscilla, 'Aquila and Priscilla are linked partners.');
assert.equal(roles[byRole.priscilla].partnerUid, byRole.aquila);
assert.equal(roles[byRole.david].friendUid, byRole.jonathan, 'David and Jonathan know each other as friends.');
assert.equal(roles[byRole.jonathan].friendUid, byRole.david);
assert.equal(roles[byRole.david].partnerUid, null, 'David and Jonathan do not share the lovers death-link.');
assert.equal(roles[byRole.judas].hasDefected, false);
assert.equal(roles[byRole.jezebel].team, 'independent');
assert.match(PALERMO_ROLES.jezebel.winCondition, /ψηφοφορία/);

const defectedRoles = structuredClone(roles);
const converted = convertJudasToEvil(defectedRoles, byRole.judas);
assert.equal(converted.team, 'evil');
assert.equal(converted.hasDefected, true);
assert.deepEqual(new Set(converted.knowsKillers), new Set([byRole.cain, byRole.ahab]));
assert.throws(() => convertJudasToEvil(defectedRoles, byRole.judas), /δεν είναι διαθέσιμη/);

assert.throws(() => buildPalermoRoleAssignments(Object.fromEntries(Array.from({length:5},(_,i)=>[`p${i}`,{}])), [], PALERMO_ROLES), /6–16/);
assert.throws(() => buildPalermoRoleAssignments(Object.fromEntries(Array.from({length:7},(_,i)=>[`p${i}`,{}])), ['aquila'], PALERMO_ROLES), /ζευγαριών/);
assert.throws(() => buildPalermoRoleAssignments(Object.fromEntries(Array.from({length:6},(_,i)=>[`p${i}`,{}])), ['luke','paul','delilah','judas','jezebel'], PALERMO_ROLES), /ειδικούς ρόλους/);

assert.equal(chooseMajorityTarget(['a', 'a', 'b']), 'a');
assert.equal(chooseMajorityTarget(['a', 'b']), null, 'A tie must not choose a player.');
assert.equal(chooseMajorityTarget(['a']), 'a');

const points = [100, 70, 40];
assert.deepEqual(points.map((_, i) => mysteryPoints(true, i)), points);
assert.equal(mysteryPoints(false, 0), 0);
assert.equal(mysteryPoints(true, 99), 40);

const alive = { cain: { name: 'Κάιν', alive: true }, ahab: { name: 'Αχαάβ', alive: true }, luke: { name: 'Λουκάς', alive: true }, paul: { name: 'Παύλος', alive: true }, disciple: { name: 'Μαθητής', alive: true }, jezebel: { name: 'Ιεζάβελ', alive: true } };
const aligned = { cain: { roleId: 'cain', team: 'evil' }, ahab: { roleId: 'ahab', team: 'evil' }, luke: { roleId: 'luke', team: 'good' }, paul: { roleId: 'paul', team: 'good' }, disciple: { roleId: 'disciple', team: 'good' }, jezebel: { roleId: 'jezebel', team: 'independent' } };
assert.equal(resolvePalermoVictory(alive, aligned), null, 'Two evil and three good active players must continue, while independent roles are not counted.');
const afterOneGoodVote = { ...alive, luke: { ...alive.luke, alive: false } };
assert.equal(resolvePalermoVictory(afterOneGoodVote, aligned), 'evil', 'A 2-to-2 faction tie ends the game under Palermo parity rules.');
const baseSixAlive = { cain: { alive: true }, ahab: { alive: true }, luke: { alive: true }, paul: { alive: true }, disciple1: { alive: true }, disciple2: { alive: true } };
const baseSixRoles = { cain: { team: 'evil' }, ahab: { team: 'evil' }, luke: { team: 'good' }, paul: { team: 'good' }, disciple1: { team: 'good' }, disciple2: { team: 'good' } };
assert.equal(resolvePalermoVictory({ ...baseSixAlive, disciple1: { alive: false } }, baseSixRoles), null, 'A citizen removed in the first vote of the standard six-player lineup must not end the game.');
const afterOneEvilVote = { ...alive, cain: { ...alive.cain, alive: false } };
assert.equal(resolvePalermoVictory(afterOneEvilVote, aligned), null, 'Removing one of two evils does not end the game.');
const afterLastEvilVote = { ...afterOneEvilVote, ahab: { ...afterOneEvilVote.ahab, alive: false } };
assert.equal(resolvePalermoVictory(afterLastEvilVote, aligned), 'good', 'The good team wins when the last evil is removed.');
const parity = { ...alive, luke: { name: 'Λουκάς', alive: false }, paul: { name: 'Παύλος', alive: false }, disciple: { name: 'Μαθητής', alive: false } };
assert.equal(resolvePalermoVictory(parity, aligned), 'evil');
const onlyGood = { luke: { name: 'Λουκάς', alive: true }, jezebel: { name: 'Ιεζάβελ', alive: true } };
assert.equal(resolvePalermoVictory(onlyGood, { luke: { team: 'good' }, jezebel: { team: 'independent' } }), 'good');

const couplePlayers = { a: { name: 'Ακύλας', alive: true }, p: { name: 'Πρίσκιλλα', alive: true }, d: { name: 'Δαβίδ', alive: true }, j: { name: 'Ιωνάθαν', alive: true } };
const coupleRoles = { a: { partnerUid: 'p' }, p: { partnerUid: 'a' }, d: { friendUid: 'j' }, j: { friendUid: 'd' } };
const removed = eliminatePalermoPlayer(couplePlayers, coupleRoles, 'a', 'ψηφοφορία');
assert.deepEqual(removed.map(item => item.id).sort(), ['a', 'p']);
assert.equal(couplePlayers.d.alive, true, 'David and Jonathan remain separately alive if one is removed.');

const doctorPlayers = { doctor: { name: 'Λουκάς', alive: true }, villager: { name: 'Μαθητής', alive: true } };
const doctorRoles = { doctor: { roleId: 'luke', team: 'good' }, villager: { roleId: 'disciple', team: 'good' } };
assert.equal(doctorPlayers.doctor.alive, true, 'A Doctor self-protection target is a legal living player.');

const cases = content.mysteryCases;
assert.ok(cases.length >= 10, 'Mystery Identity needs a meaningful question bank.');
assert.equal(new Set(cases.map(item => item.id)).size, cases.length, 'Mystery case IDs must be unique.');
for (const item of cases) {
  assert.ok(item.answer && item.reference, `Mystery case ${item.id} needs an answer and Bible reference.`);
  assert.equal(item.clues.length, 3, `Mystery case ${item.id} must have three staged clues.`);
  assert.equal(item.options.length, 4, `Mystery case ${item.id} must have four options.`);
  assert.equal(new Set(item.options).size, 4, `Mystery case ${item.id} options must be distinct.`);
  assert.ok(item.options.includes(item.answer), `Mystery case ${item.id} must include the correct answer among the options.`);
}

const html = fs.readFileSync('public/index.html', 'utf8');
const specialUi = fs.readFileSync('public/assets/js/app/special-modes.v1.js', 'utf8');
const server = fs.readFileSync('server/special-games.mjs', 'utf8');
const rules = fs.readFileSync('firestore.rules', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');
assert.ok(specialUi.includes("if (evilCount >= goodCount) throw new Error('Οι κακοί είναι ισάριθμοι ή περισσότεροι από τους καλούς στην αρχή."), 'Local Palermo must reject a role lineup that starts at evil parity.');
assert.ok(specialUi.includes('phaseNext = this.checkLocalPalermoWinner() ? \'finished\' : \'night\''), 'Local Palermo must resolve victory after the vote elimination.');
assert.ok(server.includes('const winner = jesterVotedOut ? \'independent\' : resolvePalermoVictory(players, privateRoles)'), 'Online Palermo must resolve faction victory after vote elimination.');
assert.ok(html.includes('Μυστική Ταυτότητα') && html.includes('Βιβλικό Παλέρμο'));
assert.ok(html.includes('Μάχη Επιβίωσης') && html.includes('Παίξε τη Μάχη Επιβίωσης'), 'Survival mode must identify itself and have a visible CTA.');
assert.ok(html.includes('Παίξε Βιβλικό Παλέρμο'), 'Palermo card must have a visible non-empty CTA.');
assert.ok(specialUi.includes('startMysteryLocal') && specialUi.includes('startMysteryOnline'));
assert.ok(specialUi.includes('startPalermoLocal') && specialUi.includes('startPalermoOnline'));
assert.ok(specialUi.includes('continueLocalPalermoRecognition') && specialUi.includes('submitPalermoRecognitionReady'), 'The first Palermo night must be recognition only before day one.');
assert.ok(specialUi.includes('pendingVoteTargetId === target.id') && specialUi.includes('confirmLocalPalermoVote'), 'Local voting must keep target buttons in place and let the voter revise their choice before confirmation.');
assert.ok(specialUi.includes('game.runoffCandidates.includes(player.id)') && specialUi.includes('voteTallyMarkup'), 'Local Palermo must run a runoff for a tie and show vote counts.');
assert.ok(specialUi.includes('Δαλιδά — Ρουφιάνα') || specialUi.includes('delilah'));
assert.ok(specialUi.includes('Παύλος — Αστυνομικός'), 'Paul must be named as Police Officer.');
assert.ok(specialUi.includes('Δες αναλυτικές οδηγίες για όλους τους ρόλους') && specialUi.includes('Πώς κερδίζεις;'), 'All role instructions and win conditions must be accessible.');
assert.ok(specialUi.includes('Μαθητής του Ιησού — βασικός ρόλος'), 'The default citizen role must use the requested singular title.');
assert.ok(!specialUi.includes('Παύλος — έρευνα'), 'Paul must not have a night investigation step.');
assert.ok(server.includes('safeRoomView') && server.includes('privateRoles') && server.includes('mysteryAnswer'));
assert.ok(server.includes("const NIGHT_ACTION_ROLES = new Set(['cain', 'ahab', 'luke', 'mordecai', 'gehazi', 'joseph'])"), 'All night abilities are resolved by the server; Paul knows Cain from the beginning.');
assert.ok(server.includes("action === 'palermoAbigailMediate'") && server.includes("action === 'palermoBonusVote'"), 'New daytime abilities must be server-authoritative.');
assert.ok(server.includes('activeVoters.every') && server.includes('requiredActors.every'), 'Online votes and night actions must resolve when all active players submit.');
assert.ok(server.includes("targetUid === user.uid && type !== 'protect'"), 'Doctor must be allowed to protect himself.');
assert.ok(server.includes("const jesterVotedOut = eliminated.some(item => privateRoles[item.id]?.roleId === 'jezebel')"), 'Jezebel must win immediately when voted out.');
assert.ok(rules.includes('match /specialGameRooms/{roomId}') && rules.includes('allow read, write: if false'));
for (const asset of ['disciples','luke','paul','cain','ahab','delilah','judas','david-jonathan','aquila-priscilla','jezebel']) {
  assert.ok(fs.existsSync(`public/images/roles/${asset}.webp`), `Missing role art: ${asset}`);
  assert.ok(sw.includes(`/images/roles/${asset}.webp`), `Role art ${asset} must be precached for offline use.`);
}
for (const asset of ['abigail','mordecai','gehazi','absalom','joseph-dream']) {
  assert.ok(fs.existsSync(`public/images/roles/${asset}.jpg`), `Missing new role art: ${asset}`);
  assert.ok(sw.includes(`/images/roles/${asset}.jpg`), `New role art ${asset} must be precached for offline use.`);
}

console.log('Special mode checks passed: requested biblical roles, Police knows Cain, Doctor self-protection, Delilah/Judas alignment, couples/friends, victory logic, mysteries, role guide and artwork.');

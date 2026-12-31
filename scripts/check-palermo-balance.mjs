// Automated coverage for the Palermo role-balance analyzer:
// every allowed player count (6-16), every valid role composition,
// and every team-count transition that can produce a winner.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as balance from '../public/assets/js/app/palermo-balance.v1.mjs';
import { PALERMO_ROLES } from '../server/special-game-data.mjs';
import { buildPalermoRoleAssignments } from '../server/special-game-logic.mjs';

const { analyzePalermoSetup, enumerateValidCompositions, countsWinner, MIN_PLAYERS, MAX_PLAYERS, SELECTABLE_UNITS } = balance;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const fakePlayers = count => Object.fromEntries(Array.from({ length: count }, (_, i) => [`p${i}`, { name: `P${i}` }]));

// 1. Analyzer API surface and canonical data parity with the server role table.
assert.equal(MIN_PLAYERS, 6);
assert.equal(MAX_PLAYERS, 16);
assert.equal(SELECTABLE_UNITS.length, 12);
for (const id of Object.keys(PALERMO_ROLES)) {
  assert.ok(balance.CANONICAL_TEAMS[id], `canonical team missing for ${id}`);
  assert.equal(balance.CANONICAL_TEAMS[id], PALERMO_ROLES[id].team, `team drift for ${id}`);
}
assert.ok(PALERMO_ROLES.judas, 'judas role missing');
assert.equal(PALERMO_ROLES.judas.team, 'good');
assert.equal(PALERMO_ROLES.jezebel.team, 'independent');
assert.equal(PALERMO_ROLES.joseph.team, 'independent');
assert.equal(PALERMO_ROLES.aquila.partner, 'priscilla');
assert.equal(PALERMO_ROLES.david.partner, 'jonathan');

// 2. Validation parity: analyzer verdict must match the server assignment builder.
for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n += 1) {
  const enumerated = enumerateValidCompositions(n, PALERMO_ROLES);
  assert.ok(enumerated.length > 0, `no valid compositions for ${n} players`);
  let checked = 0;
  for (const flat of enumerated.slice(0, 400)) {
    const analysis = analyzePalermoSetup({ playerCount: n, selectedRoleIds: flat, roles: PALERMO_ROLES, includeSuggestions: false });
    assert.equal(analysis.valid, true, `analyzer rejected valid composition @${n}: ${flat}`);
    assert.equal(analysis.composition.counts.total, n);
    assert.ok(analysis.composition.counts.evil < analysis.composition.counts.good, `evil>=good slipped through @${n}`);
    // Server must accept the same selection (pairs always arrive expanded).
    const serverFlat = flat.filter(id => !['cain', 'ahab'].includes(id));
    assert.doesNotThrow(() => buildPalermoRoleAssignments(fakePlayers(n), serverFlat, PALERMO_ROLES), `server rejected analyzer-valid composition @${n}: ${flat}`);
    checked += 1;
  }
  // Exhaustive transition audit for EVERY valid composition at this player count.
  for (const flat of enumerated) {
    const analysis = analyzePalermoSetup({ playerCount: n, selectedRoleIds: flat, roles: PALERMO_ROLES, includeSuggestions: false });
    const { counts } = analysis.composition;
    const has = id => flat.includes(id);
    // No composition may start with a winner already decided.
    assert.equal(countsWinner(counts.evil, counts.good), null, `immediate winner at start @${n}: ${flat}`);
    // Judas defection transition: good-1 -> evil.
    if (has('judas')) {
      const after = countsWinner(counts.evil + 1, counts.good - 1);
      const flagged = analysis.issues.some(i => i.code === 'JUDAS_DEFECT_WIN');
      assert.equal(flagged, after === 'evil', `judas transition mismatch @${n}: ${flat} -> ${after}`);
    }
    // Joseph dream transition: independent -> chosen team.
    if (has('joseph')) {
      const evilPick = countsWinner(counts.evil + 1, counts.good);
      const flagged = analysis.issues.some(i => i.code === 'JOSEPH_DREAM_WIN');
      assert.equal(flagged, evilPick === 'evil', `joseph->evil transition mismatch @${n}: ${flat} -> ${evilPick}`);
      const goodPick = countsWinner(counts.evil, counts.good + 1);
      assert.notEqual(goodPick, 'evil', `joseph->good must never help evil @${n}: ${flat}`);
    }
    // Margin consistency: thin-margin flags must match the count math.
    if (counts.margin <= 1) assert.ok(analysis.issues.some(i => i.code === 'THIN_MARGIN' && i.severity === 'critical'), `margin<=1 unflagged @${n}: ${flat}`);
    if (counts.margin === 2) assert.ok(analysis.issues.some(i => i.code === 'THIN_MARGIN' && i.severity === 'warning'), `margin==2 unflagged @${n}: ${flat}`);
    if (counts.margin >= 8) assert.ok(analysis.issues.some(i => i.code === 'GOOD_LANDSLIDE'), `landslide unflagged @${n}: ${flat}`);
    // Role-specific interaction flags.
    if (has('aquila') && has('priscilla')) assert.ok(analysis.issues.some(i => i.code === 'LOVER_LINK'), `lover link unflagged @${n}: ${flat}`);
    if (has('luke') && has('gehazi')) assert.ok(analysis.issues.some(i => i.code === 'DOCTOR_BLOCKABLE'), `doctor block unflagged @${n}: ${flat}`);
    if (!has('luke')) assert.ok(analysis.issues.some(i => i.code === 'NO_DOCTOR'), `missing doctor unflagged @${n}: ${flat}`);
    if (has('jezebel')) assert.ok(analysis.issues.some(i => i.code === 'JEZEBEL_PATH'), `jezebel path unflagged @${n}: ${flat}`);
  }
}

// 3. Invalid compositions must be rejected by both analyzer and server.
const invalidCases = [
  [6, ['aquila']],
  [6, ['david']],
  [6, ['delilah', 'gehazi', 'absalom']],
  [8, ['luke', 'paul', 'delilah', 'judas', 'abigail', 'mordecai', 'gehazi', 'absalom', 'joseph', 'aquila', 'david', 'jezebel']],
  [5, []],
  [17, []]
];
for (const [n, selected] of invalidCases) {
  const flat = ['cain', 'ahab', ...selected];
  const analysis = analyzePalermoSetup({ playerCount: n, selectedRoleIds: flat, roles: PALERMO_ROLES });
  assert.equal(analysis.valid, false, `invalid composition accepted @${n}: ${selected}`);
  assert.throws(() => buildPalermoRoleAssignments(fakePlayers(n), selected, PALERMO_ROLES), `server accepted invalid composition @${n}: ${selected}`);
}

// 4. Canonical dangerous examples must be flagged critical.
const criticalSamples = [
  { n: 10, units: ['judas', 'delilah', 'gehazi'], code: 'JUDAS_DEFECT_WIN' },   // margin 2
  { n: 8, units: ['joseph', 'delilah'], code: 'JOSEPH_DREAM_WIN' },              // margin 1
  { n: 9, units: ['delilah', 'absalom'], code: 'THIN_MARGIN' }                     // margin 1
];
for (const sample of criticalSamples) {
  const flat = balance.expandUnits(new Set(sample.units));
  const analysis = analyzePalermoSetup({ playerCount: sample.n, selectedRoleIds: flat, roles: PALERMO_ROLES });
  assert.equal(analysis.valid, true);
  assert.ok(analysis.issues.some(i => i.code === sample.code && i.severity === 'critical'), `missing ${sample.code} @${sample.n}: ${sample.units}`);
  assert.ok(analysis.suggestions.length > 0, `no alternative suggestions for ${sample.units}`);
  for (const suggestion of analysis.suggestions) {
    const alt = analyzePalermoSetup({ playerCount: sample.n, selectedRoleIds: suggestion.roleIds, roles: PALERMO_ROLES, includeSuggestions: false });
    assert.equal(alt.valid, true, `suggestion invalid: ${suggestion.units}`);
    assert.ok(alt.issues.filter(i => i.severity === 'critical').length <= analysis.issues.filter(i => i.severity === 'critical').length, `suggestion not better: ${suggestion.units}`);
  }
}

// 5. Balanced baseline: minimal composition produces no critical issues.
const baseline = analyzePalermoSetup({ playerCount: 8, selectedRoleIds: ['cain', 'ahab'], roles: PALERMO_ROLES });
assert.equal(baseline.valid, true);
assert.equal(baseline.issues.filter(i => i.severity === 'critical').length, 0);
assert.equal(baseline.composition.counts.evil, 2);
assert.equal(baseline.composition.counts.good, 6);

// 5b. Real UI input contract: readSelectedPalermoRoles() always emits the FLAT
// expanded list (aquila -> aquila+priscilla, david -> david+jonathan).
const uiFlat = ['cain', 'ahab', 'aquila', 'priscilla', 'david', 'jonathan'];
const uiAnalysis = analyzePalermoSetup({ playerCount: 10, selectedRoleIds: uiFlat, roles: PALERMO_ROLES });
assert.equal(uiAnalysis.valid, true, 'flat UI selection rejected');
assert.equal(uiAnalysis.composition.specialRoleIds.filter(id => ['aquila', 'priscilla', 'david', 'jonathan'].includes(id)).length, 4);
// Unexpanded unit-style input must be rejected exactly like the server does.
const unexpanded = analyzePalermoSetup({ playerCount: 10, selectedRoleIds: ['cain', 'ahab', 'aquila', 'david'], roles: PALERMO_ROLES });
assert.equal(unexpanded.valid, false, 'unexpanded pair units must be invalid');
assert.throws(() => buildPalermoRoleAssignments(fakePlayers(10), ['aquila', 'david'], PALERMO_ROLES), 'server accepted unexpanded pairs');
// Unit-style through the internal normalizer still maps to the same composition.
const viaUnits = analyzePalermoSetup({ playerCount: 10, selectedRoleIds: balance.expandUnits(new Set(['aquila', 'david'])), roles: PALERMO_ROLES });
assert.equal(viaUnits.valid, true);
assert.deepEqual(viaUnits.composition.counts, uiAnalysis.composition.counts, 'pair expansion counts differ');

// 5c. Unsupported role IDs can never pass validation nor vanish silently.
for (const bogus of [['cain', 'ahab', 'gandalf'], ['cain', 'ahab', 'disciple'], ['cain', 'ahab', 'priscilla']]) {
  const a = analyzePalermoSetup({ playerCount: 8, selectedRoleIds: bogus, roles: PALERMO_ROLES });
  assert.equal(a.valid, false, `bogus selection accepted: ${bogus}`);
  assert.ok(!a.composition.specialRoleIds.includes('gandalf'), 'bogus id leaked into composition');
  assert.throws(() => buildPalermoRoleAssignments(fakePlayers(8), bogus.filter(id => !['cain', 'ahab'].includes(id)), PALERMO_ROLES), `server accepted bogus: ${bogus}`);
}
// normalizeUnits alone would silently drop unknown ids — validation must run first.
assert.deepEqual(balance.normalizeUnits(['gandalf', 'luke']), new Set(['luke']), 'normalizeUnits should drop unknown ids');
assert.equal(analyzePalermoSetup({ playerCount: 8, selectedRoleIds: ['cain', 'ahab', 'gandalf'], roles: PALERMO_ROLES }).valid, false, 'validation must precede normalization');

// 5d. Ability coverage is declared honestly for every mechanic.
const coverage = uiAnalysis.abilityCoverage;
for (const [ability, klass] of Object.entries(coverage)) {
  assert.ok(['simulated', 'evaluated', 'informational'].includes(klass), `bad coverage class for ${ability}`);
}
assert.equal(coverage.judas, 'simulated');
assert.equal(coverage.joseph, 'simulated');
assert.equal(coverage.delilah, 'informational');
// Informational issues exist for the non-simulated specials when present.
const rich = analyzePalermoSetup({ playerCount: 14, selectedRoleIds: balance.expandUnits(new Set(['abigail', 'absalom', 'mordecai', 'david', 'paul', 'delilah'])), roles: PALERMO_ROLES });
for (const code of ['ABIGAIL_MEDIATION', 'ABSALOM_BONUS_VOTE', 'MORDECAI_INTEL', 'FRIEND_LINK']) {
  assert.ok(rich.issues.some(i => i.code === code && i.severity === 'info'), `missing info issue ${code}`);
}

// 5e. Local and Online share the exact same analyzer + gate.
const clientSrc = read('public/assets/js/app/special-modes.v1.js');
const serverSrc = read('server/special-games.mjs');
assert.ok(clientSrc.includes('gatePalermoStart(() => this.startPalermoLocal(true))'), 'local start bypasses balance gate');
assert.ok(clientSrc.includes('gatePalermoStart(() => this.startPalermoOnline(true))'), 'online start bypasses balance gate');
assert.ok(clientSrc.includes('PalermoRoleBalance.analyzePalermoSetup'), 'client does not call shared analyzer');
assert.ok(clientSrc.includes('Ο αναλυτής ισορροπίας ρόλων δεν φορτώθηκε'), 'missing visible warning when analyzer module is unavailable');
assert.ok(serverSrc.includes("from '../public/assets/js/app/palermo-balance.v1.mjs'"), 'server does not import shared analyzer');

// 6. Client/server wiring assertions.
const client = read('public/assets/js/app/special-modes.v1.js');
const html = read('public/index.html');
const sw = read('public/sw.js');
const server = read('server/special-games.mjs');
assert.ok(html.includes('/assets/js/app/palermo-balance.v1.mjs'), 'index.html missing analyzer script');
assert.ok(sw.includes('/assets/js/app/palermo-balance.v1.mjs'), 'sw.js missing analyzer precache');
assert.ok(client.includes('PalermoRoleBalance'), 'special-modes missing analyzer usage');
assert.ok(client.includes('showPalermoBalanceReport'), 'missing balance report UI');
assert.ok(client.includes('gatePalermoStart'), 'missing pre-start balance gate');
assert.ok(server.includes('analyzePalermoSetup'), 'server missing balance analysis');
assert.ok(server.includes('balance'), 'palermoStart response missing balance payload');

// 7. Report composition statistics for every player count.
for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n += 1) {
  const all = enumerateValidCompositions(n, PALERMO_ROLES);
  let critical = 0; let warningOnly = 0; let clean = 0;
  for (const flat of all) {
    const a = analyzePalermoSetup({ playerCount: n, selectedRoleIds: flat, roles: PALERMO_ROLES, includeSuggestions: false });
    if (a.issues.some(i => i.severity === 'critical')) critical += 1;
    else if (a.issues.some(i => i.severity === 'warning')) warningOnly += 1;
    else clean += 1;
  }
  console.log(`Palermo balance n=${n}: valid=${all.length} critical=${critical} warning=${warningOnly} clean=${clean}`);
}

console.log('Palermo role-balance analyzer checks passed.');

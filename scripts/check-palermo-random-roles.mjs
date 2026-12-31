// Tests for random/compatible Palermo role-composition generation.
// Uses the SAME analyzer + enumeration as the UI — no second algorithm.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as balance from '../public/assets/js/app/palermo-balance.v1.mjs';
import { PALERMO_ROLES } from '../server/special-game-data.mjs';

const { listCompatibleCompositions, pickRandomPalermoComposition, analyzePalermoSetup, buildComposition, MIN_PLAYERS, MAX_PLAYERS, SELECTABLE_UNITS } = balance;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const client = readFileSync(join(root, 'public/assets/js/app/special-modes.v1.js'), 'utf8');

const KNOWN = new Set(Object.keys(PALERMO_ROLES));
const seeded = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n += 1) {
  const { clean, warning, total } = listCompatibleCompositions(n, PALERMO_ROLES);
  assert.ok(total > 0, `no compatible compositions for ${n} players`);
  assert.equal(clean.length + warning.length, total);
  const seen = new Set();
  for (const section of [clean, warning]) {
    for (const item of section) {
      const key = item.roleIds.join(',');
      assert.ok(!seen.has(key), `duplicate composition @${n}: ${key}`);
      seen.add(key);
      // 2. No CRITICAL composition may appear in either list.
      const recheck = analyzePalermoSetup({ playerCount: n, selectedRoleIds: item.roleIds, roles: PALERMO_ROLES, includeSuggestions: false });
      assert.equal(recheck.valid, true);
      assert.ok(!recheck.issues.some(i => i.severity === 'critical'), `critical composition leaked @${n}: ${key}`);
      // 3. Exact player count after disciple padding.
      assert.equal(buildComposition(n, item.roleIds, PALERMO_ROLES).counts.total, n);
      assert.equal(item.counts.total, n);
      // 4. Mandatory pairs never split.
      const has = id => item.roleIds.includes(id);
      assert.equal(has('aquila'), has('priscilla'), `aquila/priscilla split @${n}: ${key}`);
      assert.equal(has('david'), has('jonathan'), `david/jonathan split @${n}: ${key}`);
      // 5. Cain and Ahav always present.
      assert.ok(has('cain') && has('ahab'), `missing mandatory killers @${n}: ${key}`);
      // 6. No duplicates or unknown roles in the selection.
      const unknown = item.roleIds.filter(id => !KNOWN.has(id));
      assert.equal(unknown.length, 0, `unknown role leaked @${n}: ${key}`);
      const specialIds = item.roleIds.filter(id => KNOWN.has(id));
      assert.equal(new Set(specialIds).size, specialIds.length, `duplicate special role @${n}: ${key}`);
      // units must be valid selectable units
      for (const unit of item.units) assert.ok(SELECTABLE_UNITS.includes(unit), `bad unit ${unit} @${n}`);
      // 10. WARNING items flagged, CLEAN items have zero warnings.
      if (section === clean) assert.equal(item.warnings, 0, `clean item has warnings @${n}: ${key}`);
      else assert.ok(item.warnings > 0, `warning item unflagged @${n}: ${key}`);
    }
  }
  // clean must come first structurally: lists are disjoint by construction.
  assert.equal(clean.filter(i => i.warnings > 0).length, 0, `warning inside clean list @${n}`);
  assert.equal(warning.filter(i => i.warnings === 0).length, 0, `clean inside warning list @${n}`);
}

// Both categories exist for mid-size games (sanity of the split).
const mid = listCompatibleCompositions(10, PALERMO_ROLES);
assert.ok(mid.clean.length > 0 && mid.warning.length > 0, 'expected both clean and warning compositions @10');

// 7. Random pick always returns a real member of the compatible pool.
for (const n of [6, 8, 10, 12, 16]) {
  const { clean, warning } = listCompatibleCompositions(n, PALERMO_ROLES);
  const poolKeys = new Set([...clean, ...warning].map(i => i.roleIds.join(',')));
  const rng = seeded(42 + n);
  for (let i = 0; i < 25; i += 1) {
    const pick = pickRandomPalermoComposition({ playerCount: n, roles: PALERMO_ROLES, rng });
    assert.ok(pick, `random pick failed @${n}`);
    assert.ok(poolKeys.has(pick.roleIds.join(',')), `random pick not in pool @${n}: ${pick.roleIds}`);
    assert.ok(!pick.roleIds.includes('disciple'), 'disciple must not be a selectable unit');
  }
}
// rng extremes stay in bounds.
assert.ok(pickRandomPalermoComposition({ playerCount: 8, roles: PALERMO_ROLES, rng: () => 0 }));
assert.ok(pickRandomPalermoComposition({ playerCount: 8, roles: PALERMO_ROLES, rng: () => 0.999999 }));

// 8/9. UI wiring: buttons exist in BOTH local and online templates, apply path updates checkboxes+state.
assert.ok(client.includes('randomPalermoComposition'), 'missing random button handler');
assert.ok(client.includes('showPalermoCompositions'), 'missing compositions button handler');
assert.ok(client.includes('palermo-compositions-overlay'), 'missing compositions overlay');
assert.ok((client.match(/🎲 Δώσε τυχαίους ρόλους/g) || []).length >= 2, 'random button must appear in local AND online templates');
assert.ok((client.match(/📋 Όλες οι συμβατές συνθέσεις/g) || []).length >= 2, 'compositions button must appear in local AND online templates');
assert.ok(client.includes('applyPalermoComposition'), 'missing composition apply function');
assert.ok(client.includes('input.checked = units.has'), 'apply must update checkboxes');
assert.ok(client.includes('this.specialGame.selectedRoles = selected'), 'apply must sync selectedRoles');
assert.ok(client.includes('updatePalermoBalanceHint'), 'apply must refresh balance hint');
assert.ok(!client.includes('startPalermoLocal()') || client.includes('gatePalermoStart'), 'start must remain gated');
// No auto-start: random/compositions handlers must not call start functions.
const randomFn = client.slice(client.indexOf('proto.randomPalermoComposition'), client.indexOf('proto.showPalermoCompositions'));
assert.ok(!/startPalermo(Local|Online)\(/.test(randomFn), 'random handler must not auto-start');
const listFn = client.slice(client.indexOf('proto.showPalermoCompositions'), client.indexOf('proto.gatePalermoStart'));
assert.ok(!/startPalermo(Local|Online)\(/.test(listFn), 'compositions handler must not auto-start');

// Regression: showPalermoCompositions must call listCompatibleCompositions with
// positional (playerCount, roles) — an object argument silently yields NaN/empty.
assert.ok(client.includes('api.listCompatibleCompositions(input.playerCount, ROLE_INFO)'), 'showPalermoCompositions must pass (playerCount, roles) positionally');
assert.ok(!client.includes('api.listCompatibleCompositions({'), 'object-arg call to listCompatibleCompositions is a bug');
// palermoBalanceInput must source playerCount correctly for Local and Online.
assert.ok(client.includes('playerCount: state.room.players?.length || 0'), 'online lobby must use room player count');
assert.ok(client.includes('playerCount: names.length'), 'local must use parsed names count');
// Functional check of the exact call the UI now makes, for a fixed player count.
const n = 10;
const direct = balance.listCompatibleCompositions(n, PALERMO_ROLES);
assert.ok(direct.clean.length > 0 && direct.warning.length > 0, 'expected clean+warning @10 via positional call');
for (const item of [...direct.clean, ...direct.warning]) {
  const recheck = analyzePalermoSetup({ playerCount: n, selectedRoleIds: item.roleIds, roles: PALERMO_ROLES, includeSuggestions: false });
  assert.equal(recheck.valid, true);
  assert.ok(!recheck.issues.some(i => i.severity === 'critical'));
}

console.log('Palermo random/compatible role-composition checks passed.');

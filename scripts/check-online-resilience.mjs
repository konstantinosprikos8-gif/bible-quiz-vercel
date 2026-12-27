import fs from 'node:fs';
import assert from 'node:assert/strict';

const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');

assert.ok(bridge.includes('const scheduleRetry = error =>'), 'Room listeners must have a retry path.');
assert.ok(bridge.includes('const delay = Math.min(30000, 1000 * (2 ** Math.min(retryAttempt, 5)))'), 'Reconnect retries must use bounded backoff.');
assert.ok(bridge.includes("window.addEventListener('online', onBrowserOnline)"), 'The browser online event must trigger room resubscription.');
assert.ok(bridge.includes("onStatus?.('reconnecting')"), 'The UI must report that a retry is underway.');
assert.ok(bridge.includes('senderId: null });'), 'Retained room snapshots must be applied as authoritative state.');
const roomSnapshotStart = bridge.indexOf("onData({ type: 'ROOM_STATE'");
const roomSnapshotEnd = bridge.indexOf('});', roomSnapshotStart);
assert.ok(roomSnapshotStart >= 0 && roomSnapshotEnd > roomSnapshotStart, 'The bridge must emit room state snapshots.');
assert.ok(!bridge.slice(roomSnapshotStart, roomSnapshotEnd).includes('msgId:'), 'Room state snapshots must not be deduped after reconnect.');
assert.ok(bridge.includes("window.removeEventListener('online', onBrowserOnline)") && bridge.includes("detach();"), 'Room listeners must be cleaned up on exit.');
assert.ok(multiplayer.includes("status === 'reconnecting'"), 'The lobby must show a reconnecting state.');
assert.ok(multiplayer.includes("this.gameMode = 'classic';"), 'Online games must not inherit the solo survival mode.');

console.log('Online resilience checks passed: listener retries, online-event resubscription, authoritative room-state reconciliation, and cleanup.');

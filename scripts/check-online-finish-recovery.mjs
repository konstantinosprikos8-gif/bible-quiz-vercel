import fs from 'node:fs';
import assert from 'node:assert/strict';

const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const finalBranch = gameplay.slice(gameplay.indexOf("if (nextIdx >= this.activeQuestions.length)"), gameplay.indexOf("// The server rejects the move"));
assert.ok(finalBranch.includes("type: 'FINISH_GAME'"), 'The host must request an authoritative finish event.');
assert.ok(finalBranch.includes('if (!accepted)'), 'The finalization response must be checked.');
assert.ok(finalBranch.includes('this.showOnlineFinishRecovery()'), 'A rejected finish request must expose a recovery action instead of silently waiting.');
assert.ok(gameplay.includes("button.textContent = '↻ Προσπάθησε ξανά να ολοκληρώσεις'"), 'The host must be able to retry finalization.');
assert.ok(gameplay.includes("this.online.status = 'finished'"), 'A confirmed finish must still transition the room to finished.');
console.log('Online final-question recovery checks passed: failed finish requests are visible and manually retryable.');

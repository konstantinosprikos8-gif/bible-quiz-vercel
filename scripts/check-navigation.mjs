import fs from 'node:fs';
import assert from 'node:assert/strict';

const core = fs.readFileSync('public/assets/js/app/core.v2.js', 'utf8');
const special = fs.readFileSync('public/assets/js/app/special-modes.v1.js', 'utf8');

assert.ok(core.includes("window.addEventListener('popstate'") && core.includes("bibleQuizView: viewName"), 'App view changes must participate in browser back navigation.');
assert.ok(core.includes("['game', 'audio-quiz', 'mystery', 'palermo'].includes(this.currentView)"), 'Browser back from an active game must use the app exit flow.');
assert.ok(core.includes('options.fromHistory') && core.includes('onCancel'), 'Back navigation must restore the prior view and keep the current game when exit is cancelled.');
assert.ok(special.includes('this.exitSpecialMode();') && special.includes('this.showView(\'home\')'), 'Leaving an active special game must close its room and return home.');

console.log('Navigation checks passed: browser back follows app views and exits active games through the home flow.');

import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const source = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const App = function BibleQuizApp() {};
App.prototype = {};
const sandbox = { window: { BibleQuizApp: App }, document: { getElementById: () => null }, console };
vm.runInNewContext(source, sandbox);
assert.equal(typeof App.prototype.useLifeline5050, 'function', 'The classic 50:50 action must be registered.');

function fakeButton() {
  const classes = new Set();
  const attributes = {};
  return {
    hidden: false,
    disabled: false,
    tabIndex: 0,
    style: { setProperty(name, value, priority) { this[name] = { value, priority }; } },
    classList: { add(name) { classes.add(name); } },
    setAttribute(name, value) { attributes[name] = value; },
    get _classes() { return classes; },
    get _attributes() { return attributes; }
  };
}

const buttons = new Map(Array.from({ length: 4 }, (_, i) => [`opt-btn-${i}`, fakeButton()]));
const lifelineButton = fakeButton();
const toasts = [];
const documentStub = { getElementById(id) { return buttons.get(id) || (id === 'lifeline-5050' ? lifelineButton : null); } };
sandbox.document = documentStub;
const app = {
  hasAnsweredCurrent: false,
  lifelines: { fifty: false },
  activeQuestions: [{ id: 'q1', correct: 2, options: ['A', 'B', 'C', 'D'] }],
  currentQuestionIdx: 0,
  getLocalizedQuestion(q) { return q; },
  shuffleArray(values) { return values.slice(); },
  sound: { playLifeline() {} },
  showToast(message) { toasts.push(message); },
  persistAppState() {}
};
App.prototype.useLifeline5050.call(app);
const visible = [...buttons.entries()].filter(([, button]) => !button.hidden && !button.disabled).map(([id]) => id);
const hidden = [...buttons.entries()].filter(([, button]) => button.hidden && button.disabled).map(([id]) => id);
assert.deepEqual(visible, ['opt-btn-2', 'opt-btn-3'], '50:50 must leave the correct answer and exactly one distractor visible.');
assert.equal(hidden.length, 2, '50:50 must hide two incorrect options.');
assert.equal(app.lifelines.fifty, true, 'A successful 50:50 must consume the lifeline.');
assert.equal(lifelineButton.disabled, true, 'The used 50:50 control must be disabled.');
assert.ok(hidden.every(id => buttons.get(id)._attributes['aria-hidden'] === 'true'), 'Hidden mobile options must be removed from accessibility focus.');

sandbox.document = { getElementById() { return null; } };
const missingApp = {
  hasAnsweredCurrent: false,
  lifelines: { fifty: false },
  activeQuestions: [{ id: 'q2', correct: 0, options: ['A', 'B', 'C', 'D'] }],
  currentQuestionIdx: 0,
  getLocalizedQuestion(q) { return q; },
  shuffleArray(values) { return values.slice(); },
  sound: { playLifeline() {} },
  showToast(message) { toasts.push(message); },
  persistAppState() {}
};
App.prototype.useLifeline5050.call(missingApp);
assert.equal(missingApp.lifelines.fifty, false, 'A missing/loading options grid must not consume the lifeline.');
assert.ok(toasts.length > 0, 'A missing/loading options grid must show a helpful notice.');
assert.ok(html.includes('min-h-[44px]') && html.includes('touch-manipulation'), 'The 50:50 target must be touch friendly on mobile.');

console.log('50:50 lifeline checks passed: correct option remains, two distractors hide, state is only consumed after successful rendering, and controls are touch friendly.');

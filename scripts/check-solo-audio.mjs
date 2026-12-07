import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');

assert.ok(html.includes('id="game-audio-break-control"'), 'The audio mini-round control must be inside the active game view.');
assert.ok(html.includes('onclick="app.startInGameAudioBreak()"'), 'The in-game control must dispatch by play mode.');
const homeStart = html.indexOf('id="view-home"');
const setupStart = html.indexOf('id="view-setup"', homeStart);
assert.ok(homeStart >= 0 && setupStart > homeStart && !html.slice(homeStart, setupStart).includes('app.startAudioQuiz()'), 'No separate audio round tile should appear on the home page.');
assert.ok(audio.includes('startSoloAudioBreak()'), 'Solo mode must be able to start the audio mini-round.');
assert.ok(audio.includes("this.mode === 'solo'"), 'The audio start control must be available in solo mode.');
assert.ok(audio.includes('captureSoloAudioBreakState()') && audio.includes('restoreSoloAudioBreak('), 'Solo mode must preserve and restore the active question.');
assert.ok(audio.includes('questions: Array.isArray(options.questions) && options.questions.length ? options.questions.slice() : shuffled(source)'), 'The solo mini-round must use the five selected audio clues.');
assert.ok(audio.includes('state.midGameBreak && !state.online'), 'Completing the solo audio round must resume the regular solo quiz.');
assert.ok(audio.includes('this.soloPlayer.score = (Number(this.soloPlayer.score) || 0) + points'), 'Solo audio points must be added to the personal game score.');
assert.ok(gameplay.includes('this.refreshInGameAudioBreakControl?.()'), 'The solo audio control must refresh when the active game renders.');
assert.ok(sw.includes('bible-quiz-shell-v21'), 'The service-worker cache must be bumped for the new solo audio control.');

console.log('Solo audio mini-round checks passed: active-game button, five random clues, paused/resumed solo game, and personal scoring.');

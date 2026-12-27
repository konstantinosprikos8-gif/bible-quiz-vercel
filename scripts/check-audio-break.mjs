import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const server = fs.readFileSync('server/room.mjs', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');

assert.ok(html.includes('id="game-audio-break-control"') && html.includes('id="btn-game-audio-break"'), 'The audio-round action must exist in the game toolbar.');
assert.ok(html.includes('onclick="app.startInGameAudioBreak()"'), 'The toolbar control must start the round in the current play mode.');
assert.ok(html.includes('id="lifeline-5050"') && html.includes('id="lifeline-hint"') && html.includes('id="lifeline-swap"'), 'The audio button must appear beside the three lifelines.');
const toolbar = html.slice(html.indexOf('id="lifeline-5050"') - 450, html.indexOf('id="btn-game-audio-break"') + 350);
assert.ok(toolbar.includes('flex-wrap') && toolbar.includes('touch-manipulation'), 'The toolbar must wrap on narrow mobile screens and retain touch hit targets.');
assert.ok(html.includes('id="audio-quiz-play"') && html.includes('onclick="app.playAudioQuizAudio()"'), 'The audio quiz needs a real user-gesture Play button.');
assert.ok(html.includes('id="audio-quiz-open-link"'), 'The player must offer a direct MP3 fallback link.');
assert.ok(html.includes('id="audio-quiz-options"'), 'Possible answers must be displayed.');
const audioPanelIndex = html.indexOf('id="audio-quiz-audio"');
const optionsPanelIndex = html.indexOf('id="audio-quiz-options"');
assert.ok(audioPanelIndex >= 0 && optionsPanelIndex > audioPanelIndex, 'Answer choices must appear below the audio player.');

assert.ok(audio.includes('async startOnlineAudioBreakAsHost({ resumeQuestionIdx = null } = {})'), 'The live mini-round start handler is missing.');
assert.ok(audio.includes('source.length < 5') && audio.includes('shuffled(source).slice(0, 5)'), 'The break must select five different available recordings.');
assert.ok(audio.includes('startSoloAudioBreak()') && audio.includes('startLocalAudioBreak()'), 'The toolbar control must support solo and local group play.');
assert.ok(audio.includes("const onlineVisible = this.mode === 'online'"), 'Every online participant should see the shared audio-round control.');
assert.ok(audio.includes('Only the room host can start the shared audio round.'), 'Only the host may start the online mini-round.');
assert.ok(audio.includes('captureOnlineAudioBreakState()') && audio.includes('restoreOnlineAudioBreak(resumeQuestionIdx = null)'), 'The classic question must pause and resume.');
assert.ok(audio.includes("type: 'START_AUDIO_BREAK'") && audio.includes("type: 'AUDIO_BREAK_ANSWERED'"), 'Start and answer events must be sent to the shared room.');
assert.ok(audio.includes("type: 'NEXT_AUDIO_BREAK_QUESTION'") && audio.includes("type: 'END_AUDIO_BREAK'"), 'The host must advance and end the mini-round.');
assert.ok(audio.includes("const AUDIO_ASSET_VERSION = '1.8.1'"), 'MP3 URLs must be versioned to avoid stale cached audio.');
assert.ok(audio.includes('audio.onerror = () =>') && audio.includes('audio-quiz-open-link'), 'MP3 failures must expose a retry/direct-open fallback.');
assert.ok(audio.includes('audio.volume = 1') && audio.includes('audio.muted = false') && audio.includes('await result'), 'Playback must explicitly unmute and await the media play promise.');
assert.ok(audio.includes("scoring: 'individual'"), 'The break must be individually scored.');
assert.ok(audio.includes('state.fiftyUsed = false'), 'The audio 50:50 lifeline must reset for each new clue.');
assert.ok(gameplay.includes("btn.style.setProperty('display', 'none', 'important')"), 'Classic 50:50 must robustly hide wrong choices on touch devices.');
assert.ok(multiplayer.includes("msg.type === 'START_AUDIO_BREAK'") && multiplayer.includes("msg.type === 'END_AUDIO_BREAK'"), 'Every room member must react to the audio-break events.');
assert.ok(multiplayer.includes('msg.audioBreak?.active === true') && multiplayer.includes('audioBreakUsed'), 'Firebase room snapshots must restore active/used audio-break state.');
assert.ok(bridge.includes('audioBreak: d.audioBreak?.active === true ? d.audioBreak : null') && bridge.includes('audioBreakUsed: d.audioBreakUsed === true'), 'Firebase snapshots must carry the mini-round state.');
assert.ok(server.includes('resumeQuestionIdx !== currentIdx') && server.includes('validAudioIds'), 'The server must validate the current question and known audio IDs.');
assert.ok(server.includes('questionIds.length !== 5') && server.includes('answeredQIdx ?? -1'), 'The server must require five distinct audio questions and ensure nobody answered the current question.');
assert.ok(server.includes('roomUpdate.currentQuestionIdx = totalMainQuestions > 0'), 'The server must resume the exact previously paused question.');
for (const event of ['START_AUDIO_BREAK', 'AUDIO_BREAK_ANSWERED', 'NEXT_AUDIO_BREAK_QUESTION', 'END_AUDIO_BREAK']) {
  assert.ok(server.includes(`'${event}'`), `The room API must accept ${event}.`);
}

const dataSource = fs.readFileSync('public/assets/js/app/audio-quiz-data.v1.js', 'utf8');
const audioSandbox = { window: {} };
vm.runInNewContext(dataSource, audioSandbox);
const questions = audioSandbox.window.BIBLE_QUIZ_AUDIO_QUESTIONS;
assert.equal(questions.length, 14, 'Exactly 14 audio clues must be available.');
const appStub = function BibleQuizApp() {};
appStub.prototype = {};
const moduleSandbox = { window: { BibleQuizApp: appStub, BIBLE_QUIZ_AUDIO_QUESTIONS: questions }, document: {}, URL, Math, Date, setTimeout, clearTimeout, console };
vm.runInNewContext(audio, moduleSandbox);
const buildChoices = appStub.prototype.getFourAudioChoices;
assert.equal(typeof buildChoices, 'function', 'The four-choice audio builder must be available.');
for (const q of questions) {
  const file = path.join('public/assets/audio-who', q.audio);
  assert.ok(fs.existsSync(file) && fs.statSync(file).size > 1000, `MP3 missing or empty: ${q.audio}`);
  const choices = buildChoices(q);
  assert.equal(choices.length, 4, `Audio question ${q.id} must have exactly four choices.`);
  assert.equal(new Set(choices.map(option => option.el)).size, 4, `Audio question ${q.id} must have four distinct Greek choices.`);
  assert.equal(choices.filter(option => option.correct).length, 1, `Audio question ${q.id} must have exactly one correct option.`);
}
assert.ok(sw.includes('bible-quiz-shell-v28'), 'The service-worker cache must be bumped for the updated game controls.');
for (const asset of ['/assets/js/firebase-bridge.v1.js', '/assets/js/app/core.v2.js', '/assets/js/app/gameplay.v2.js', '/assets/js/app/multiplayer.v2.js', '/assets/js/app/audio-quiz.v1.js']) {
  assert.ok(html.includes(`${asset}?v=1.8.1`) && sw.includes(`${asset}?v=1.8.1`), `Changed immutable asset must be versioned in the page and service worker: ${asset}`);
}

console.log('Audio round checks passed: visible toolbar control, 5-question solo/local/online break, 14 clips with exactly 4 unique choices each, touch-friendly controls, mobile audio fallback and synchronized game resume.');

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html = fs.readFileSync('public/index.html', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const server = fs.readFileSync('server/room.mjs', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');

assert.ok(html.includes('id="game-audio-break-control"'), 'The mini-round control must be inside the active game view.');
assert.ok(html.includes('onclick="app.startOnlineAudioBreakAsHost()"'), 'The host needs a live in-game start action.');
assert.ok(html.includes('id="audio-quiz-play"') && html.includes('onclick="app.playAudioQuizAudio()"'), 'The audio quiz needs a real user-gesture Play button.');
assert.ok(html.includes('id="audio-quiz-open-link"'), 'The player must offer a direct MP3 fallback link.');
assert.ok(!html.includes('id="online-audio-preview-button"'), 'Audio playback controls must not be part of the room lobby.');
assert.ok(audio.includes('async startOnlineAudioBreakAsHost()'), 'The live mini-round start handler is missing.');
assert.ok(audio.includes('captureOnlineAudioBreakState()') && audio.includes('restoreOnlineAudioBreak()'), 'The classic question must pause and resume.');
assert.ok(audio.includes('type: \'START_AUDIO_BREAK\'') && audio.includes('type: \'AUDIO_BREAK_ANSWERED\''), 'Start and answer events must be sent to the shared room.');
assert.ok(audio.includes('type: \'NEXT_AUDIO_BREAK_QUESTION\'') && audio.includes('type: \'END_AUDIO_BREAK\''), 'The host must advance and end the mini-round.');
assert.ok(audio.includes('audio.volume = 1') && audio.includes('audio.muted = false') && audio.includes('await result'), 'Playback must explicitly unmute and await the media play promise.');
assert.ok(audio.includes("scoring: 'individual'"), 'The break must be individually scored.');
assert.ok(multiplayer.includes("msg.type === 'START_AUDIO_BREAK'") && multiplayer.includes("msg.type === 'END_AUDIO_BREAK'"), 'Every room member must react to the audio-break events.');
assert.ok(multiplayer.includes('msg.audioBreak?.active === true'), 'Firebase room snapshots must restore the active mini-round for all devices.');
assert.ok(gameplay.includes('this.refreshInGameAudioBreakControl?.()'), 'The host control must refresh while the classic game renders.');
assert.ok(bridge.includes('audioBreak: d.audioBreak?.active === true ? d.audioBreak : null'), 'Firebase snapshots must carry the mini-round state.');
for (const event of ['START_AUDIO_BREAK', 'AUDIO_BREAK_ANSWERED', 'NEXT_AUDIO_BREAK_QUESTION', 'END_AUDIO_BREAK']) {
  assert.ok(server.includes(`'${event}'`), `The room API must accept ${event}.`);
}
const dataSource = fs.readFileSync('public/assets/js/app/audio-quiz-data.v1.js', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(dataSource, sandbox);
const questions = sandbox.window.BIBLE_QUIZ_AUDIO_QUESTIONS;
assert.equal(questions.length, 14, 'Exactly 14 audio clues must be available.');
for (const q of questions) {
  const file = path.join('public/assets/audio-who', q.audio);
  assert.ok(fs.existsSync(file) && fs.statSync(file).size > 1000, `MP3 missing or empty: ${q.audio}`);
}
assert.ok(sw.includes('bible-quiz-shell-v20'), 'The service-worker cache must be bumped for the new player code.');

console.log('Mid-game individual audio break checks passed: creator-only in-game control, local playback per device, individual scores, pause/resume, and all 14 recordings.');

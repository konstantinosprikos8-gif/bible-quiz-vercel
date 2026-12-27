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

assert.ok(html.includes('id="game-audio-break-control"'), 'The mini-round description/control must be inside the active game view.');
assert.ok(html.includes('host ξεκινά αυτόματα 5 ηχητικές ερωτήσεις μετά την 15η'), 'The UI must explain the automatic 5-question audio intermission.');
assert.ok(html.includes('id="audio-quiz-play"') && html.includes('onclick="app.playAudioQuizAudio()"'), 'The audio quiz needs a real user-gesture Play button.');
assert.ok(html.includes('id="audio-quiz-open-link"'), 'The player must offer a direct MP3 fallback link.');
assert.ok(html.includes('id="audio-quiz-options"'), 'Possible answers must be displayed.');
const audioPanelIndex = html.indexOf('id="audio-quiz-audio"');
const optionsPanelIndex = html.indexOf('id="audio-quiz-options"');
assert.ok(audioPanelIndex >= 0 && optionsPanelIndex > audioPanelIndex, 'Answer choices must appear below the audio player.');
assert.ok(!html.includes('id="online-audio-preview-button"'), 'Audio playback controls must not be part of the room lobby.');

assert.ok(audio.includes('async startOnlineAudioBreakAsHost({ resumeQuestionIdx = null } = {})'), 'The live mini-round start handler is missing.');
assert.ok(audio.includes('source.length < 5') && audio.includes('shuffled(source).slice(0, 5)'), 'The break must select five different available recordings.');
assert.ok(audio.includes('captureOnlineAudioBreakState()') && audio.includes('restoreOnlineAudioBreak(resumeQuestionIdx = null)'), 'The classic question must pause and resume.');
assert.ok(audio.includes('type: \'START_AUDIO_BREAK\'') && audio.includes('type: \'AUDIO_BREAK_ANSWERED\''), 'Start and answer events must be sent to the shared room.');
assert.ok(audio.includes('type: \'NEXT_AUDIO_BREAK_QUESTION\'') && audio.includes('type: \'END_AUDIO_BREAK\''), 'The host must advance and end the mini-round.');
assert.ok(audio.includes('AUDIO_ASSET_VERSION = \'1.7.1\''), 'MP3 URLs must be versioned to avoid stale cached audio.');
assert.ok(audio.includes('audio.onerror = () =>') && audio.includes('audio-quiz-open-link'), 'MP3 failures must expose a retry/direct-open fallback.');
assert.ok(audio.includes('audio.volume = 1') && audio.includes('audio.muted = false') && audio.includes('await result'), 'Playback must explicitly unmute and await the media play promise.');
assert.ok(audio.includes('scoring: \'individual\''), 'The break must be individually scored.');

assert.ok(gameplay.includes('if (nextIdx === 15 && this.activeQuestions.length > 15 && !this.online.audioBreakUsed)'), 'The host must auto-insert the audio round only when there are more than 15 questions.');
assert.ok(gameplay.includes('startOnlineAudioBreakAsHost?.({ resumeQuestionIdx: nextIdx })'), 'The host must start the round after answering question 15.');
assert.ok(multiplayer.includes("msg.type === 'START_AUDIO_BREAK'") && multiplayer.includes("msg.type === 'END_AUDIO_BREAK'"), 'Every room member must react to the audio-break events.');
assert.ok(multiplayer.includes('msg.audioBreak?.active === true') && multiplayer.includes('audioBreakUsed'), 'Firebase room snapshots must restore active/used audio-break state.');
assert.ok(bridge.includes('audioBreak: d.audioBreak?.active === true ? d.audioBreak : null') && bridge.includes('audioBreakUsed: d.audioBreakUsed === true'), 'Firebase snapshots must carry the mini-round state.');
assert.ok(server.includes('totalMainQuestions <= 15 || currentIdx !== 14'), 'The server must enforce the question-count and question-15 trigger.');
assert.ok(server.includes('answeredQIdx ?? -1') && server.includes('audioBreakUsed = true'), 'The server must wait for the active players and allow only one break per round.');
assert.ok(server.includes('roomUpdate.currentQuestionIdx = Math.max(15'), 'The server must resume the classic match at question 16.');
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
assert.ok(sw.includes('bible-quiz-shell-v24'), 'The service-worker cache must be bumped for the new player code.');
for (const asset of ['/assets/js/firebase-bridge.v1.js', '/assets/js/app/core.v2.js', '/assets/js/app/gameplay.v2.js', '/assets/js/app/multiplayer.v2.js', '/assets/js/app/audio-quiz.v1.js']) {
  assert.ok(html.includes(`${asset}?v=1.7.1`) && sw.includes(`${asset}?v=1.7.1`), `Changed immutable asset must be versioned in the page and service worker: ${asset}`);
}


console.log('Integrated audio-intermission checks passed: auto-start after question 15 only for matches over 15 questions, five consecutive clues, answer choices below the player, individual scoring, cache-busted MP3s, fallbacks and synchronized return to question 16.');

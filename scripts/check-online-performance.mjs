import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const core = fs.readFileSync('public/assets/js/app/core.v2.js', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const bridgeReady = fs.readFileSync('public/assets/js/firebase-bridge-ready.v1.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const server = fs.readFileSync('server/room.mjs', 'utf8');
const sw = fs.readFileSync('public/sw.js', 'utf8');

const homeStart = html.indexOf('id="view-home"');
const setupStart = html.indexOf('id="view-setup"', homeStart);
assert.ok(homeStart >= 0 && setupStart > homeStart && !html.slice(homeStart, setupStart).includes('app.startAudioQuiz()'), 'The audio round must not be a home-page game mode.');
assert.ok(!html.includes('id="online-audio-round-card"'), 'The audio round must not be a separate room-lobby card.');
assert.ok(!html.includes('id="online-game-type"') && !html.includes('id="online-audio-team-mode-wrap"'), 'The audio mini-round must not be selected in the room lobby.');
assert.ok(html.includes('id="game-audio-break-control"'), 'The creator must start the audio round from the active game screen.');
assert.ok(html.includes('id="btn-online-match-start"'), 'Classic and audio modes must share the Match Settings start button.');
assert.ok(html.includes('id="audio-quiz-audio"'), 'The audio player control must exist in the quiz view.');

assert.ok(core.includes('this.cloudReadyPromise = (async () =>'), 'Firebase must be pre-warmed in the background.');
assert.ok(html.includes('rel="modulepreload" href="https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js"'), 'Firebase auth module should be preloaded.');
assert.ok(bridgeReady.includes('setTimeout(finish, 10000)'), 'Firebase readiness fallback should allow a slower mobile SDK download.');
assert.ok(bridge.includes('this.user.getIdToken().catch(() => {})'), 'Token warm-up must run in the background, not delay the room join path.');
assert.ok(multiplayer.includes('this.cloudReadyPromise || bridge.init()'), 'Room entry should reuse background authentication rather than signing in twice.');
assert.ok(multiplayer.includes('this.online.heartbeatTimer = setInterval('), 'Room heartbeat should be scheduled after successful entry.');
assert.ok(multiplayer.includes('}, 20000);'), 'Online presence heartbeat should avoid unnecessary frequent requests.');
assert.ok(!/startOnlineGameAsHost\([\s\S]*?publishRetainedRoomState/.test(multiplayer), 'Starting the classic match should not issue a redundant state write.');
assert.ok(!/startOnlineAudioGameAsHost\([\s\S]*?publishRetainedRoomState/.test(multiplayer), 'Starting the audio match should not issue a redundant state write.');
assert.ok(server.includes("if (payload.type === 'START_GAME')") && server.includes("roomUpdate.status = 'playing'") && server.includes('roomUpdate.questionIds = questionIds'), 'START_GAME must store authoritative room state in the same server transaction as its event.');

assert.ok(gameplay.includes('answerSummary: { question: answerLog.question') && gameplay.includes('player?.totalAnswered') && gameplay.includes('player?.recentMistakes'), "Each player’s results summary must include their own answer history, including online opponents.");
assert.ok(audio.includes('answerSummary: {') && audio.includes('isCorrect: state.lastAnswerCorrect === true'), 'Audio mini-round answers must contribute to per-player AI feedback.');
assert.ok(server.includes('function cleanAnswerSummary(value)') && server.includes('function nextPlayerPerformance(player, summary, eventMarker)'), 'The room API must validate and retain a bounded per-player answer summary.');
assert.ok(server.includes('roomUpdate[`players.${user.uid}.performance`] = answerPerformanceSnapshot'), 'Individual online answer outcomes must be stored with the room player.');
assert.ok(server.includes('recentMistakes: Array.isArray(p.performance?.recentMistakes)') && server.includes('totalAnswered: Math.max(0, Math.min(MAX_QUESTIONS + 1'), 'The final room results must include per-player answer totals and up to three mistakes.');
assert.ok(server.includes("roomUpdate[`players.${uid}.performance`] = { totalAnswered: 0, recentMistakes: [], lastEventMarker: '' }"), 'A rematch must reset the previous match performance summary.');


assert.ok(gameplay.includes("btn.hidden = true") && gameplay.includes("btn.style.setProperty('display', 'none', 'important')"), 'Classic 50:50 must actually remove two incorrect choices.');
assert.ok(audio.includes('useAudioQuiz5050()') && audio.includes('button.hidden = true'), 'Audio 50:50 must actually remove two incorrect choices.');
assert.ok(sw.includes('bible-quiz-shell-v31'), 'Service worker shell version must be bumped to refresh installed PWAs.');

console.log('Online performance/UI checks passed: background auth, single-transaction start, individual in-game audio controls, and classic/audio 50:50 removal.');

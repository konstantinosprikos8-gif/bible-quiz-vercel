import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const server = fs.readFileSync('server/room.mjs', 'utf8');

assert.ok(html.includes('id="online-game-type"'), 'The host must choose classic quiz or audio round in Match Settings.');
assert.ok(html.includes('id="online-audio-team-mode"'), 'The host must be able to choose individual or team scoring for the audio round.');
assert.ok(html.includes('id="btn-online-match-start"') && html.includes('onclick="app.startOnlineGameAsHost()"'), 'A shared host start button must start the selected game type.');
assert.ok(!html.includes('id="online-audio-round-card"'), 'The audio mode must not appear as a separate room-lobby card.');
assert.ok(multiplayer.includes('async startOnlineAudioGameAsHost()'), 'The online host start method is missing.');
assert.ok(multiplayer.includes("getElementById('online-game-type')?.value === 'audio'"), 'The common Match Start button must route to the audio round when selected.');
assert.ok(multiplayer.includes('`audio:${question.id}`'), 'The host must publish shared, namespaced audio question IDs.');
assert.ok(multiplayer.includes('this.shuffleArray(source).slice(0, 5)'), 'Each online audio round must randomly select exactly five of the fourteen recordings.');
assert.ok(multiplayer.includes("index % 2 === 0 ? 'A' : 'B'"), 'The host must assign players evenly to two teams.');
assert.ok(multiplayer.includes("gameType: 'audio'"), 'The host must identify the room game type as audio.');
assert.ok(multiplayer.includes("false, 'audio'"), 'The audio round must use the shared online countdown/start path.');
assert.ok(audio.includes('startOnlineAudioGameFromIds(questionIds'), 'Each device must resolve the shared audio question IDs locally.');
assert.ok(audio.includes("type: 'PLAYER_ANSWERED'"), 'Online audio answers must use the room answer barrier.');
assert.ok(audio.includes('option.en') && audio.includes('option.el'), 'Each player must see answers in their own selected language.');
assert.ok(gameplay.includes("this.online.gameType === 'audio'"), 'The shared multiplayer flow must advance and finish audio rounds.');
assert.ok(bridge.includes("gameType: d.gameType === 'audio' ? 'audio' : 'classic'"), 'Firebase room snapshots must carry the game type.');
assert.ok(server.includes("!['classic', 'audio'].includes(payload.gameType || 'classic')"), 'The room API must accept the audio game type.');
assert.ok(server.includes("gameType: payload.gameType === 'audio' ? 'audio' : 'classic'"), 'START_GAME events must preserve the audio game type.');
assert.ok(server.includes("roomUpdate.teamsEnabled = payload.gameType === 'audio' && payload.teamsEnabled === true"), 'The room API must retain the host-selected team mode.');
assert.ok(server.includes('players.${uid}.teamId'), 'The room API must persist each player’s team assignment.');
assert.ok(server.includes("teamId: player.teamId === 'A' || player.teamId === 'B' ? player.teamId : null"), 'The answer event must preserve the server-assigned team ID.');
assert.ok(audio.includes('teamCards') && audio.includes('members.reduce'), 'The audio scoreboard must show live total points for each team.');

console.log('Online audio check passed: shared question order, per-player language, Firebase room state, and synchronized answer barrier are wired.');

import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync('public/index.html', 'utf8');
const multiplayer = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
const bridge = fs.readFileSync('public/assets/js/firebase-bridge.v1.js', 'utf8');
const server = fs.readFileSync('server/room.mjs', 'utf8');

const homeStart = html.indexOf('id="view-home"');
const setupStart = html.indexOf('id="view-setup"', homeStart);
assert.ok(homeStart >= 0 && setupStart > homeStart && !html.slice(homeStart, setupStart).includes('app.startAudioQuiz()'), 'There must be no standalone audio-round tile on the home page.');
assert.ok(!html.includes('id="online-game-type"'), 'The lobby must not offer audio as a match type.');
assert.ok(!html.includes('id="online-audio-team-mode"'), 'The audio mini-round must not offer team scoring.');
assert.ok(!html.includes('id="online-audio-preview-button"'), 'No lobby audio-preview selector should remain.');
assert.ok(html.includes('id="game-audio-break-control"') && html.includes('onclick="app.startInGameAudioBreak()"'), 'The host must start the audio round from inside the active game.');
assert.ok(audio.includes('async startOnlineAudioBreakAsHost({ resumeQuestionIdx = null } = {})'), 'The live mini-round start handler is missing.');
assert.ok(audio.includes("scoring: 'individual'"), 'The shared audio round must explicitly use individual scoring.');
assert.ok(audio.includes('player.score = (Number(player.score) || 0) + pointsEarned'), 'Correct answers must add points to the individual player.');
assert.ok(audio.includes('option.en') && audio.includes('option.el'), 'Each player must see choices in their own selected language.');
assert.ok(audio.includes('audio.volume = 1') && audio.includes('audio.muted = false') && audio.includes('await result'), 'Each device must play its own unmuted MP3 after a user gesture.');
assert.ok(audio.includes('audio.onended = () => this.onAudioQuizAudioEnded()'), 'The local timer must start after that device finishes the recording.');
assert.ok(audio.includes("const teamsEnabled = !state.midGameBreak && !!this.online.teamsEnabled"), 'The in-game audio break scoreboard must be individual, without team cards.');
assert.ok(!audio.includes('At least two connected players are needed for the team audio round'), 'The audio round must not require teams.');
assert.ok(multiplayer.includes("msg.type === 'START_AUDIO_BREAK'") && multiplayer.includes("msg.type === 'END_AUDIO_BREAK'"), 'Every room member must react to the shared audio-break events.');
assert.ok(multiplayer.includes('msg.audioBreak?.active === true'), 'Firebase room snapshots must restore the active mini-round for all devices.');
assert.ok(!multiplayer.includes("getElementById('online-game-type')?.value === 'audio'"), 'The lobby start action must always start the classic quiz.');
assert.ok(gameplay.includes('this.refreshInGameAudioBreakControl?.()'), 'The host control must refresh while the classic game renders.');
assert.ok(bridge.includes('audioBreak: d.audioBreak?.active === true ? d.audioBreak : null'), 'Firebase snapshots must carry the mini-round state.');
for (const event of ['START_AUDIO_BREAK', 'AUDIO_BREAK_ANSWERED', 'NEXT_AUDIO_BREAK_QUESTION', 'END_AUDIO_BREAK']) {
  assert.ok(server.includes(`'${event}'`), `The room API must accept ${event}.`);
}
assert.ok(server.includes("scoring: 'individual'"), 'The server room state must store individual mini-round scoring.');
const audioBreakServerStart = server.indexOf("if (payload.type === 'START_AUDIO_BREAK')");
const audioBreakServerEnd = server.indexOf("if (payload.type === 'AUDIO_BREAK_ANSWERED')", audioBreakServerStart);
const audioBreakServer = server.slice(audioBreakServerStart, audioBreakServerEnd);
assert.ok(!audioBreakServer.includes('safeTeamAssignments') && !audioBreakServer.includes('teamAssignments'), 'The audio break must not assign players to teams.');

console.log('Online individual audio checks passed: no home/lobby entry, host-only in-game start, local playback, individual answers and scores, synchronized progression.');

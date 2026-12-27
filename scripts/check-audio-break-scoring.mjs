import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const audio = fs.readFileSync('public/assets/js/app/audio-quiz.v1.js', 'utf8');
const gameplay = fs.readFileSync('public/assets/js/app/gameplay.v2.js', 'utf8');
assert.ok(audio.includes('const AUDIO_BREAK_CORRECT_POINTS = 50;'), 'Each correct in-game audio answer must earn a visible 50-point bonus.');
assert.ok(audio.includes('pointsEarned = state.midGameBreak ? AUDIO_BREAK_CORRECT_POINTS : STANDALONE_AUDIO_CORRECT_POINTS;'), 'In-game and standalone audio scoring must remain distinct.');
assert.ok(gameplay.includes('getResultQuestionTotal(player = null)'), 'Result totals must include completed audio mini-round questions.');

const makeAudioApp = () => {
  const window = { BibleQuizApp: function BibleQuizApp() {} };
  vm.runInNewContext(audio, {
    window,
    document: { getElementById: () => null },
    console,
    setTimeout,
    clearTimeout
  }, { filename: 'audio-quiz.v1.js' });
  return window.BibleQuizApp.prototype.answerAudioQuiz;
};

const answerAudioQuiz = makeAudioApp();
const makeState = (online = false) => ({
  online,
  midGameBreak: true,
  timerStarted: true,
  answered: false,
  timedOut: false,
  options: [{ el: 'Η σωστή', correct: true }, { el: 'Λάθος', correct: false }],
  questions: [{ id: 1, titleEl: 'Ηχητική ερώτηση' }],
  index: 0,
  score: 0,
  correctCount: 0
});

// Solo in-game audio answer.
const solo = {
  audioQuizState: makeState(), mode: 'solo', resultAnswerLogs: {},
  stopAudioQuizTimer() {}, renderAudioQuizFeedback() {}
};
answerAudioQuiz.call(solo, 0);
assert.equal(solo.audioQuizState.score, 50, 'A correct solo mini-round audio answer must award 50 points.');
assert.equal(solo.resultAnswerLogs.solo.length, 1, 'The solo audio answer must be included in the player result log.');

// Local-player in-game audio answer.
const localPlayer = { id: 'local-1', score: 100, correct: 2, streak: 1 };
const local = {
  audioQuizState: { ...makeState(), localTurnPlayerIdx: 0 }, mode: 'local', localPlayers: [localPlayer],
  currentTurnPlayerIdx: 0, resultAnswerLogs: {},
  stopAudioQuizTimer() {}, renderAudioQuizFeedback() {}
};
answerAudioQuiz.call(local, 0);
assert.equal(localPlayer.score, 150, 'A correct local mini-round audio answer must add 50 to that player.');
assert.equal(localPlayer.correct, 3, 'A correct local mini-round audio answer must increment correct answers.');

// Online in-game audio answer: local score and the event payload must carry the bonus.
const onlinePlayer = { id: 'online-1', score: 200, correct: 4, streak: 2 };
const published = [];
const online = {
  audioQuizState: makeState(true), mode: 'online', resultAnswerLogs: {},
  online: { myId: 'online-1', playersMap: new Map([['online-1', onlinePlayer]]) },
  stopAudioQuizTimer() {}, renderAudioQuizFeedback() {}, renderAudioQuizOnlineScoreboard() {},
  getCurrentActivePlayer() { return onlinePlayer; },
  broadcastRoomEvent(event) { published.push(event); return Promise.resolve(true); },
  maybeAdvanceOnlineAudioBreak() {}
};
answerAudioQuiz.call(online, 0);
assert.equal(onlinePlayer.score, 250, 'A correct online mini-round audio answer must add 50 to the player.');
assert.equal(onlinePlayer.correct, 5, 'A correct online mini-round audio answer must increment correct answers.');
assert.equal(published[0]?.type, 'AUDIO_BREAK_ANSWERED');
assert.equal(published[0]?.player?.score, 250, 'The online server event must persist the earned audio points.');

// Standalone audio must retain its separate +10 scoring value.
const standalone = {
  audioQuizState: { ...makeState(), midGameBreak: false }, mode: 'solo', resultAnswerLogs: {},
  stopAudioQuizTimer() {}, renderAudioQuizFeedback() {}
};
answerAudioQuiz.call(standalone, 0);
assert.equal(standalone.audioQuizState.score, 10, 'Standalone audio scoring remains +10 per correct answer.');

const gameplayWindow = { BibleQuizApp: function BibleQuizApp() {} };
vm.runInNewContext(gameplay, { window: gameplayWindow, document: { getElementById: () => null }, console, setTimeout, clearTimeout }, { filename: 'gameplay.v2.js' });
const getTotal = gameplayWindow.BibleQuizApp.prototype.getResultQuestionTotal;
assert.equal(getTotal.call({
  mode: 'solo', activeQuestions: Array(10).fill({}), soloAudioBreakUsed: true,
  resultAnswerLogs: { solo: Array(15).fill({}) }
}, { id: 'solo' }), 15, 'Solo result total must count logged regular and audio answers.');
assert.equal(getTotal.call({
  mode: 'online', activeQuestions: Array(10).fill({}), online: { audioBreakUsed: true }, resultAnswerLogs: {}
}, { id: 'remote', totalAnswered: 15 }), 15, 'Online result total must use the authoritative server count.');
assert.equal(getTotal.call({
  mode: 'local', activeQuestions: Array(10).fill({}), localAudioBreakUsed: true, resultAnswerLogs: {}
}, { id: 'local-player' }), 15, 'Fallback result total must include the five-question audio mini-round.');

console.log('Audio scoring checks passed: +50 in solo, local and online mini-rounds, correct server payload, standalone +10, and accurate final totals.');

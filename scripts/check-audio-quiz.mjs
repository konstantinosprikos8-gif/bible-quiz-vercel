import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = process.cwd();
const dataPath = path.join(root, 'public/assets/js/app/audio-quiz-data.v1.js');
const code = fs.readFileSync(dataPath, 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(code, sandbox, { filename: dataPath });
const questions = sandbox.window.BIBLE_QUIZ_AUDIO_QUESTIONS;

assert.ok(Array.isArray(questions), 'Audio quiz data must be an array.');
assert.equal(questions.length, 14, 'Expected exactly 14 audio questions.');

const ids = new Set();
for (const question of questions) {
  assert.ok(Number.isInteger(question.id), 'Every question must have a numeric ID.');
  assert.ok(!ids.has(question.id), `Duplicate audio question ID: ${question.id}`);
  ids.add(question.id);
  assert.ok(question.answerEl && question.answerEn, `Missing bilingual correct answer for ${question.id}`);
  assert.equal(question.optionsEl.length, 4, `Question ${question.id} must have four Greek choices.`);
  assert.equal(question.optionsEn.length, 4, `Question ${question.id} must have four English choices.`);
  assert.ok(question.optionsEl.includes(question.answerEl), `Greek answer missing from options for ${question.id}`);
  assert.ok(question.optionsEn.includes(question.answerEn), `English answer missing from options for ${question.id}`);
  const audioPath = path.join(root, 'public/assets/audio-who', question.audio);
  assert.ok(fs.existsSync(audioPath), `Missing audio file: ${question.audio}`);
  assert.ok(fs.statSync(audioPath).size > 1000, `Audio file is unexpectedly small: ${question.audio}`);
}

const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
assert.ok(html.includes('id="view-audio-quiz"'), 'Audio quiz view is missing.');
const homeStart = html.indexOf('id="view-home"');
const setupStart = html.indexOf('id="view-setup"', homeStart);
assert.ok(homeStart >= 0 && setupStart > homeStart && !html.slice(homeStart, setupStart).includes('app.startAudioQuiz()'), 'The audio round must not appear on the home page.');
assert.ok(html.includes('id="game-audio-break-control"'), 'The audio mini-round must be available inside the active online game.');
assert.ok(html.includes('/assets/js/app/audio-quiz.v1.js'), 'Audio quiz script is not loaded.');

const appCode = fs.readFileSync(path.join(root, 'public/assets/js/app/audio-quiz.v1.js'), 'utf8');
assert.ok(appCode.includes('audio.onended'), 'The answer timer must be attached to the audio-ended event.');
assert.ok(appCode.includes('QUESTION_TIME_SECONDS = 25'), 'The audio quiz must use the 25-second answer timer.');

console.log(`Audio quiz check passed: ${questions.length} bilingual questions and ${questions.length} MP3 files.`);

import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const questionBankSource = fs.readFileSync('public/assets/js/question-bank.v2.js', 'utf8')
  + '\n;globalThis.__questionsForI18nCheck = BUILTIN_QUESTIONS;';
const questionContext = { console };
vm.createContext(questionContext);
vm.runInContext(questionBankSource, questionContext, { timeout: 30_000 });

const questions = questionContext.__questionsForI18nCheck;
assert.equal(questions.length, 2091, 'Unexpected built-in question-bank size.');

class MockBibleQuizApp {}
MockBibleQuizApp.prototype.init = async function init() {};
const translationAssetContext = { window: {} };
vm.createContext(translationAssetContext);
vm.runInContext(fs.readFileSync('public/assets/js/app/questions.en.v1.js', 'utf8'), translationAssetContext, { timeout: 30_000 });

const i18nContext = {
  console,
  window: { BibleQuizApp: MockBibleQuizApp, BIBLE_QUIZ_EN_QUESTIONS: translationAssetContext.window.BIBLE_QUIZ_EN_QUESTIONS },
  document: {},
  localStorage: { getItem: () => 'el', setItem: () => {} },
  MutationObserver: class MutationObserver {},
  NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 }
};
vm.createContext(i18nContext);
vm.runInContext(fs.readFileSync('public/assets/js/app/i18n.v1.js', 'utf8'), i18nContext, { timeout: 30_000 });

const i18n = i18nContext.window.BibleQuizI18N;
assert.equal(i18n.questionTranslationCount, 2091, 'Expected English translations for all 2,091 built-in questions.');
assert.equal(Object.keys(translationAssetContext.window.BIBLE_QUIZ_EN_QUESTIONS).length, 2091, 'English question asset must contain exactly 2,091 records.');

for (const question of questions) {
  const greek = i18n.getLocalizedQuestion(question, 'el');
  const english = i18n.getLocalizedQuestion(question, 'en');
  assert.equal(greek.id, question.id, `Greek question ID changed for ${question.id}.`);
  assert.equal(english.id, question.id, `English question ID changed for ${question.id}.`);
  assert.equal(greek.correct, english.correct, `Mixed-language players would score differently on question ${question.id}.`);
  assert.equal(question.correct, english.correct, `Correct-answer index changed for ${question.id}.`);
  assert.equal(english.translationAvailable, true, `Question ${question.id} is missing English text.`);
  assert.equal(english.options.length, question.options.length, `Option count changed for ${question.id}.`);
  assert.ok(english.question && english.explanation, `Question ${question.id} has an empty translation.`);
  const greekPattern = /[\u0370-\u03ff\u1f00-\u1fff]/;
  for (const [label, value] of [['question', english.question], ['explanation', english.explanation], ...english.options.map((option, index) => [`option ${index + 1}`, option])]) {
    assert.equal(greekPattern.test(String(value)), false, `Greek text remains in ${label} for ${question.id}: ${value}`);
  }
  assert.notEqual(english.question, question.question, `Question ${question.id} still has Greek question text.`);
  assert.equal(greek.question, question.question, `Greek source text changed for ${question.id}.`);
  assert.deepEqual(Array.from(english.options), Array.from(translationAssetContext.window.BIBLE_QUIZ_EN_QUESTIONS[String(question.id)][1]), `Rendered answer order differs from translation asset for ${question.id}.`);
}

// The online protocol must synchronize IDs rather than pre-localized question text.
const multiplayerSource = fs.readFileSync('public/assets/js/app/multiplayer.v2.js', 'utf8');
assert.match(multiplayerSource, /questionIds:\s*this\.activeQuestions\.map\(q\s*=>\s*q\.id\)/,
  'Online room state must publish stable question IDs, not localized question text.');
assert.match(multiplayerSource, /startOnlineGameFromIds\(questionIds/,
  'Every device must resolve shared IDs against its own local question bank.');
assert.match(multiplayerSource, /language:\s*this\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'el'/,
  'Online presence should include each player’s own locale.');

const roomServerSource = fs.readFileSync('server/room.mjs', 'utf8');
assert.match(roomServerSource, /language:\s*body\.player\?\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'el'/,
  'Room server must normalize player locale when joining.');

// Every question ID must have a complete English record; no Greek fallback is accepted.
assert.equal(questions.filter((question) => i18n.getLocalizedQuestion(question, 'en').translationAvailable !== true).length, 0, 'Some built-in questions still lack English translations.');

const referenceCheck = i18n.getLocalizedQuestion(questions[0], 'en');
assert.equal(referenceCheck.reference, 'Genesis 5:27');
console.log('i18n checks passed: all 2,091 questions and answer choices are translated; IDs, option order, correct-answer indexes, and mixed-language online room behavior are preserved.');

import { db, requireUser, readBody, json, FieldValue } from './_firebase.mjs';

const MAX_ANSWERS = 2000;
const MAX_RECENT_MISTAKES = 250;
const SINGLE_CHAPTER_BOOKS = new Set(['Αβδιού', 'Φιλήμονα', '2 Ιωάννη', '3 Ιωάννη', 'Ιούδα']);

function cleanText(value, max = 500) {
  return String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

function parseBookChapter(reference) {
  const value = cleanText(reference, 120);
  const match = value.match(/^(.*?)\s+(\d{1,3})(?::|[-–,]|$)/);
  if (!match) return null;
  const book = cleanText(match[1], 80);
  const chapter = SINGLE_CHAPTER_BOOKS.has(book) ? 1 : Number(match[2]);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > 200) return null;
  return { book, chapter };
}

function error(statusCode, message) {
  const e = new Error(message);
  e.statusCode = statusCode;
  return e;
}

export async function handler(event) {
  try {
    const user = await requireUser(event);
    const userRef = db().collection('users').doc(user.uid);
    const matchesRef = userRef.collection('studyMatches');
    const mistakesRef = userRef.collection('studyMistakes');

    if (event.httpMethod === 'GET') {
      const [matchSnap, mistakeSnap] = await Promise.all([
        matchesRef.orderBy('ts', 'desc').limit(100).get(),
        mistakesRef.orderBy('ts', 'desc').limit(MAX_RECENT_MISTAKES).get()
      ]);
      const matches = matchSnap.docs.map(doc => doc.data());
      const mistakes = mistakeSnap.docs.map(doc => doc.data());
      const chapterMap = new Map();
      const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
      for (const item of mistakes) {
        if (Number(item.ts) < cutoff) continue;
        const parsed = parseBookChapter(item.reference);
        if (!parsed) continue;
        const key = `${parsed.book}|${parsed.chapter}`;
        const current = chapterMap.get(key) || { ...parsed, wrong: 0, references: [] };
        current.wrong += 1;
        if (item.reference && !current.references.includes(item.reference) && current.references.length < 6) current.references.push(item.reference);
        chapterMap.set(key, current);
      }
      const topChapters = Array.from(chapterMap.values())
        .sort((a, b) => b.wrong - a.wrong || a.book.localeCompare(b.book, 'el') || a.chapter - b.chapter)
        .slice(0, 12);

      const bookMap = new Map();
      for (const match of matches) {
        for (const stat of (Array.isArray(match.bookStats) ? match.bookStats : [])) {
          const book = cleanText(stat.book, 80);
          if (!book) continue;
          const current = bookMap.get(book) || { book, attempted: 0, correct: 0, wrong: 0 };
          current.attempted += Number(stat.attempted) || 0;
          current.correct += Number(stat.correct) || 0;
          current.wrong += Number(stat.wrong) || 0;
          bookMap.set(book, current);
        }
      }
      const bookStats = Array.from(bookMap.values())
        .filter(item => item.attempted > 0)
        .sort((a, b) => (b.wrong / b.attempted) - (a.wrong / a.attempted) || b.wrong - a.wrong)
        .slice(0, 12);

      return json(200, { matches, mistakes, topChapters, bookStats });
    }

    if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
    const body = readBody(event);
    if (body.action !== 'save') return json(400, { error: 'Unknown study action' });
    const source = body.match || {};
    const matchId = String(source.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
    const mode = ['solo', 'online'].includes(source.mode) ? source.mode : '';
    const difficulty = ['easy', 'medium', 'hard', 'all'].includes(source.difficulty) ? source.difficulty : '';
    const answers = Array.isArray(source.answers) ? source.answers : [];
    const mistakes = Array.isArray(source.mistakes) ? source.mistakes : [];
    const score = Number(source.score);
    if (matchId.length < 10 || !mode || !difficulty || !Number.isInteger(score) || score < 0 || score > 5000000 || answers.length < 1 || answers.length > MAX_ANSWERS) {
      return json(400, { error: 'Τα στοιχεία του αγώνα δεν είναι έγκυρα.' });
    }

    const matchRef = matchesRef.doc(matchId);
    const existing = await matchRef.get();
    if (existing.exists) return json(200, { ok: true, duplicate: true, id: matchId });

    const normalizedAnswers = answers.map(item => ({
      reference: cleanText(item?.reference, 120),
      category: cleanText(item?.category, 100),
      isCorrect: item?.isCorrect === true
    }));
    const correct = normalizedAnswers.filter(item => item.isCorrect).length;
    const totalQuestions = normalizedAnswers.length;
    // A malformed optional detail in one missed question must not prevent the
    // whole match summary from being saved. Keep four display slots for the
    // review UI, filling unavailable options with a neutral placeholder.
    const mistakeAnswers = mistakes.slice(0, totalQuestions).map((item, index) => {
      const rawOptions = Array.isArray(item?.options) ? item.options.slice(0, 4) : [];
      const options = Array.from({ length: 4 }, (_, optionIndex) =>
        cleanText(rawOptions[optionIndex], 180) || '—'
      );
      const rawSelectedIdx = Number(item?.selectedIdx);
      const selectedIdx = Number.isInteger(rawSelectedIdx) && rawSelectedIdx >= -1 && rawSelectedIdx <= 3
        ? rawSelectedIdx
        : -1;
      const rawCorrectIdx = Number(item?.correctIdx);
      const correctIdx = Number.isInteger(rawCorrectIdx) && rawCorrectIdx >= 0 && rawCorrectIdx <= 3
        ? rawCorrectIdx
        : 0;
      const question = cleanText(item?.question, 500) || `Ερώτηση ${index + 1}`;
      const reference = cleanText(item?.reference, 120) || 'Χωρίς βιβλική αναφορά';
      const parsed = parseBookChapter(reference);
      return {
        id: `${matchId}_${index}`,
        matchId,
        questionId: cleanText(item?.questionId, 80),
        question,
        options,
        selectedIdx,
        correctIdx,
        selectedAnswer: cleanText(item?.selectedAnswer, 180) ||
          (selectedIdx >= 0 ? options[selectedIdx] : 'Δεν απαντήθηκε'),
        correctAnswer: cleanText(item?.correctAnswer, 180) || options[correctIdx],
        reference,
        explanation: cleanText(item?.explanation, 500),
        category: cleanText(item?.category, 100),
        difficulty: ['easy', 'medium', 'hard'].includes(item?.difficulty) ? item.difficulty : 'medium',
        book: parsed?.book || null,
        chapter: parsed?.chapter || null,
        mode,
        ts: Date.now()
      };
    });

    const bookMap = new Map();
    for (const item of normalizedAnswers) {
      const parsed = parseBookChapter(item.reference);
      if (!parsed) continue;
      const stat = bookMap.get(parsed.book) || { book: parsed.book, attempted: 0, correct: 0, wrong: 0 };
      stat.attempted += 1;
      if (item.isCorrect) stat.correct += 1;
      else stat.wrong += 1;
      bookMap.set(parsed.book, stat);
    }
    const ts = Date.now();

    // Write mistake documents in small batches. A retry safely overwrites the same IDs.
    for (let offset = 0; offset < mistakeAnswers.length; offset += 400) {
      const batch = db().batch();
      for (const item of mistakeAnswers.slice(offset, offset + 400)) {
        const { id, ...data } = item;
        batch.set(mistakesRef.doc(id), { ...data, ts });
      }
      await batch.commit();
    }

    const summary = {
      id: matchId,
      mode,
      difficulty,
      score,
      correct,
      totalQuestions,
      accuracy: Math.round(correct / totalQuestions * 100),
      mistakesCount: mistakeAnswers.length,
      bookStats: Array.from(bookMap.values()),
      ts,
      createdAt: FieldValue.serverTimestamp()
    };
    try {
      await matchRef.create(summary);
    } catch (e) {
      if (e.code === 6 || e.code === 'already-exists') return json(200, { ok: true, duplicate: true, id: matchId });
      throw e;
    }
    return json(200, { ok: true, id: matchId, correct, totalQuestions, mistakesCount: mistakeAnswers.length });
  } catch (e) {
    return json(e.statusCode || 500, { error: e.message || 'Internal server error' });
  }
}

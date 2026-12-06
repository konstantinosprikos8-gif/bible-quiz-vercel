// Bible Quiz — integrated "Who am I? / Who are we?" audio round.
(function registerBibleQuizAudioRound() {
    'use strict';
    if (!window.BibleQuizApp) throw new Error('BibleQuizApp core must load before the audio-round module.');

    const QUESTION_TIME_SECONDS = 25;

    function shuffled(items) {
        const result = items.slice();
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function byLanguage(app, greek, english) {
        return app.language === 'en' ? english : greek;
    }

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function hide(id, value) {
        const element = document.getElementById(id);
        if (element) element.classList.toggle('hidden', !!value);
    }

    Object.assign(window.BibleQuizApp.prototype, {
        startAudioQuiz() {
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length !== 14) {
                this.showToast?.(
                    this.language === 'en' ? 'The audio questions could not be loaded.' : 'Δεν φορτώθηκαν οι ηχητικές ερωτήσεις.',
                    'error'
                );
                return;
            }

            this.stopAudioQuiz();
            this.audioQuizState = {
                questions: shuffled(source),
                index: 0,
                score: 0,
                correctCount: 0,
                timeLimit: QUESTION_TIME_SECONDS,
                timeLeft: QUESTION_TIME_SECONDS,
                deadline: 0,
                timer: null,
                timerStarted: false,
                audioEnded: false,
                answered: false,
                timedOut: false,
                finished: false,
                options: [],
                lastAnswerCorrect: false,
                selectedOptionIndex: null
            };
            this.showView('audio-quiz');
            this.renderAudioQuizQuestion();
        },

        renderAudioQuizQuestion() {
            const state = this.audioQuizState;
            if (!state || !Array.isArray(state.questions) || !state.questions.length) return;

            this.stopAudioQuizTimer();
            const audio = document.getElementById('audio-quiz-audio');
            if (audio) {
                audio.pause();
                audio.onended = null;
                audio.onerror = null;
                audio.removeAttribute('src');
                audio.load();
            }

            state.timerStarted = false;
            state.audioEnded = false;
            state.answered = false;
            state.timedOut = false;
            state.finished = false;
            state.timeLeft = state.timeLimit;
            state.deadline = 0;
            state.lastAnswerCorrect = false;
            state.selectedOptionIndex = null;

            const question = state.questions[state.index];
            const optionPairs = question.optionsEl.map((label, index) => ({
                el: label,
                en: question.optionsEn[index],
                correct: label === question.answerEl
            }));
            state.options = shuffled(optionPairs);

            hide('audio-quiz-round-panel', false);
            hide('audio-quiz-complete-panel', true);
            hide('audio-quiz-feedback', true);
            hide('audio-quiz-next', true);
            hide('audio-quiz-skip-audio', true);
            this.refreshAudioQuizLanguage();

            const optionsContainer = document.getElementById('audio-quiz-options');
            if (optionsContainer) {
                optionsContainer.replaceChildren();
                state.options.forEach((option, index) => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'audio-quiz-option w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-left text-sm sm:text-base font-bold text-jw-navy shadow-sm transition hover:border-jw-blue hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-70';
                    button.disabled = true;
                    button.dataset.optionIndex = String(index);
                    button.textContent = this.language === 'en' ? option.en : option.el;
                    button.addEventListener('click', () => this.answerAudioQuiz(index));
                    optionsContainer.appendChild(button);
                });
            }

            const timeBar = document.getElementById('audio-quiz-timer-bar');
            if (timeBar) {
                timeBar.style.width = '100%';
                timeBar.classList.remove('bg-rose-500', 'bg-amber-400');
                timeBar.classList.add('bg-emerald-500');
            }

            if (audio) {
                audio.src = `/assets/audio-who/${question.audio}`;
                audio.load();
                audio.onended = () => this.onAudioQuizAudioEnded();
                audio.onerror = () => {
                    if (!this.audioQuizState || this.audioQuizState !== state || state.audioEnded) return;
                    setText('audio-quiz-status', byLanguage(
                        this,
                        'Δεν ήταν δυνατή η φόρτωση του ηχητικού. Μπορείς να δοκιμάσεις ξανά ή να συνεχίσεις χωρίς αυτό.',
                        'The audio could not be loaded. You can try again or continue without it.'
                    ));
                    hide('audio-quiz-skip-audio', false);
                };
                const playAttempt = audio.play();
                if (playAttempt && typeof playAttempt.catch === 'function') {
                    playAttempt.catch(() => {
                        if (!this.audioQuizState || this.audioQuizState !== state || state.audioEnded) return;
                        setText('audio-quiz-status', byLanguage(
                            this,
                            'Πάτησε ▶ στο ηχητικό για να ακούσεις το στοιχείο. Ο χρόνος θα αρχίσει όταν τελειώσει.',
                            'Press ▶ on the audio player to hear the clue. The timer starts when playback ends.'
                        ));
                    });
                }
            } else {
                setText('audio-quiz-status', byLanguage(this, 'Δεν βρέθηκε το πρόγραμμα αναπαραγωγής.', 'The audio player was not found.'));
                hide('audio-quiz-skip-audio', false);
            }
        },

        refreshAudioQuizLanguage() {
            const state = this.audioQuizState;
            if (!state || !state.questions?.length) return;
            const question = state.questions[state.index];
            const english = this.language === 'en';

            setText('audio-quiz-view-title', english ? 'Audio Quiz' : 'Ηχητικός Γύρος');
            setText('audio-quiz-badge', english ? '🎧 AUDIO ROUND' : '🎧 ΗΧΗΤΙΚΟΣ ΓΥΡΟΣ');
            setText('audio-quiz-progress', english
                ? `Question ${state.index + 1} of ${state.questions.length}`
                : `Ερώτηση ${state.index + 1} από ${state.questions.length}`);
            setText('audio-quiz-score-label', english ? 'Score' : 'Σκορ');
            setText('audio-quiz-score', String(state.score));
            setText('audio-quiz-timer-label', english ? 'Answer time' : 'Χρόνος απάντησης');
            setText('audio-quiz-time', state.timerStarted ? `${Math.max(0, state.timeLeft)}s` : '—');
            setText('audio-quiz-kind', english ? question.titleEn : question.titleEl);
            setText('audio-quiz-prompt', english
                ? 'Listen carefully to the audio clue and choose the correct answer.'
                : 'Άκουσε προσεκτικά το ηχητικό στοιχείο και διάλεξε τη σωστή απάντηση.');
            setText('audio-quiz-audio-note', english
                ? 'The recordings are in Greek, even when the menus and answer choices are in English.'
                : 'Οι ηχογραφήσεις είναι στα Ελληνικά.');
            setText('audio-quiz-options-title', english ? 'Choose your answer' : 'Διάλεξε την απάντηση');
            setText('audio-quiz-repeat', english ? '↻ Replay audio' : '↻ Επανάληψη ηχητικού');
            setText('audio-quiz-skip-audio', english ? 'Audio unavailable? Start timer' : 'Δεν ακούγεται; Ξεκίνα τον χρόνο');
            setText('audio-quiz-next', state.index === state.questions.length - 1
                ? (english ? 'Finish round →' : 'Ολοκλήρωση γύρου →')
                : (english ? 'Next question →' : 'Επόμενη ερώτηση →'));

            const optionsContainer = document.getElementById('audio-quiz-options');
            if (optionsContainer) {
                Array.from(optionsContainer.querySelectorAll('button')).forEach((button) => {
                    const index = Number(button.dataset.optionIndex);
                    const option = state.options[index];
                    if (option) button.textContent = english ? option.en : option.el;
                });
            }

            if (state.answered || state.timedOut) {
                this.renderAudioQuizFeedback();
            } else if (state.timerStarted) {
                setText('audio-quiz-status', english
                    ? 'The audio has ended. Choose an answer before the timer runs out.'
                    : 'Το ηχητικό τελείωσε. Επίλεξε απάντηση πριν μηδενίσει ο χρόνος.');
            } else {
                setText('audio-quiz-status', english
                    ? 'Listen to the recording to the end. The 25-second timer starts afterwards.'
                    : 'Άκουσε το ηχητικό μέχρι το τέλος. Το χρονόμετρο των 25 δευτερολέπτων ξεκινά μετά.');
            }

            const completeTitle = document.getElementById('audio-quiz-complete-title');
            const completeText = document.getElementById('audio-quiz-complete-text');
            const completeCorrect = document.getElementById('audio-quiz-complete-correct');
            const completeScore = document.getElementById('audio-quiz-complete-score');
            if (completeTitle) completeTitle.textContent = english ? 'Round complete!' : 'Ο γύρος ολοκληρώθηκε!';
            if (completeText) completeText.textContent = english
                ? 'You have finished all 14 audio questions.'
                : 'Ολοκλήρωσες και τις 14 ηχητικές ερωτήσεις.';
            if (completeCorrect) completeCorrect.textContent = english
                ? `Correct answers: ${state.correctCount} / ${state.questions.length}`
                : `Σωστές απαντήσεις: ${state.correctCount} / ${state.questions.length}`;
            if (completeScore) completeScore.textContent = english
                ? `Final score: ${state.score} points`
                : `Τελικό σκορ: ${state.score} πόντοι`;
            setText('audio-quiz-restart', english ? '↻ Play again' : '↻ Παίξε ξανά');
            setText('audio-quiz-home', english ? '⌂ Home' : '⌂ Αρχική');
        },

        onAudioQuizAudioEnded() {
            const state = this.audioQuizState;
            if (!state || state.answered || state.timerStarted) return;
            state.audioEnded = true;
            hide('audio-quiz-skip-audio', true);
            this.beginAudioQuizTimer();
        },

        beginAudioQuizTimer() {
            const state = this.audioQuizState;
            if (!state || state.timerStarted || state.answered) return;
            state.audioEnded = true;
            state.timerStarted = true;
            state.timeLeft = state.timeLimit;
            state.deadline = Date.now() + state.timeLimit * 1000;

            const optionsContainer = document.getElementById('audio-quiz-options');
            if (optionsContainer) optionsContainer.querySelectorAll('button').forEach(button => { button.disabled = false; });

            this.updateAudioQuizTimer();
            state.timer = window.setInterval(() => this.updateAudioQuizTimer(), 200);
            this.refreshAudioQuizLanguage();
        },

        updateAudioQuizTimer() {
            const state = this.audioQuizState;
            if (!state || !state.timerStarted || state.answered) return;
            state.timeLeft = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
            setText('audio-quiz-time', `${state.timeLeft}${this.language === 'en' ? 's' : 'δ'}`);
            const bar = document.getElementById('audio-quiz-timer-bar');
            if (bar) {
                const percent = Math.max(0, (state.timeLeft / state.timeLimit) * 100);
                bar.style.width = `${percent}%`;
                bar.classList.toggle('bg-rose-500', state.timeLeft <= 5);
                bar.classList.toggle('bg-amber-400', state.timeLeft > 5 && state.timeLeft <= 10);
                bar.classList.toggle('bg-emerald-500', state.timeLeft > 10);
            }
            if (state.timeLeft <= 0) this.answerAudioQuiz(null);
        },

        answerAudioQuiz(optionIndex) {
            const state = this.audioQuizState;
            if (!state || !state.timerStarted || state.answered) return;
            if (optionIndex !== null && (!Number.isInteger(optionIndex) || !state.options[optionIndex])) return;

            this.stopAudioQuizTimer();
            state.answered = optionIndex !== null;
            state.timedOut = optionIndex === null;
            state.selectedOptionIndex = optionIndex;
            const selected = optionIndex === null ? null : state.options[optionIndex];
            const correct = state.options.find(item => item.correct);
            state.lastAnswerCorrect = !!selected && !!correct && selected.el === correct.el;
            if (state.lastAnswerCorrect) {
                state.correctCount += 1;
                state.score += 10;
            }

            const optionsContainer = document.getElementById('audio-quiz-options');
            if (optionsContainer) {
                Array.from(optionsContainer.querySelectorAll('button')).forEach((button) => {
                    const index = Number(button.dataset.optionIndex);
                    const option = state.options[index];
                    button.disabled = true;
                    button.classList.remove('border-slate-200', 'bg-white', 'text-jw-navy');
                    if (option?.correct) {
                        button.classList.add('border-emerald-500', 'bg-emerald-50', 'text-emerald-900');
                    } else if (index === optionIndex) {
                        button.classList.add('border-rose-500', 'bg-rose-50', 'text-rose-900');
                    } else {
                        button.classList.add('border-slate-200', 'bg-white', 'text-slate-500');
                    }
                });
            }

            setText('audio-quiz-score', String(state.score));
            this.renderAudioQuizFeedback();
            hide('audio-quiz-feedback', false);
            const next = document.getElementById('audio-quiz-next');
            if (next) {
                next.textContent = state.index === state.questions.length - 1
                    ? byLanguage(this, 'Ολοκλήρωση γύρου →', 'Finish round →')
                    : byLanguage(this, 'Επόμενη ερώτηση →', 'Next question →');
                next.classList.remove('hidden');
            }
        },

        renderAudioQuizFeedback() {
            const state = this.audioQuizState;
            if (!state || !state.questions?.length) return;
            const q = state.questions[state.index];
            const correct = q.answerEl;
            const correctEn = q.answerEn;
            let message;
            if (state.timedOut) {
                message = this.language === 'en'
                    ? `Time is up! The correct answer is ${correctEn}.`
                    : `Τέλος χρόνου! Η σωστή απάντηση είναι ${correct}.`;
            } else if (state.lastAnswerCorrect) {
                message = this.language === 'en'
                    ? 'Correct! +10 points'
                    : 'Σωστά! +10 πόντοι';
            } else {
                message = this.language === 'en'
                    ? `Not quite. The correct answer is ${correctEn}.`
                    : `Όχι ακριβώς. Η σωστή απάντηση είναι ${correct}.`;
            }
            setText('audio-quiz-feedback-text', message);
            hide('audio-quiz-feedback', false);
        },

        nextAudioQuizQuestion() {
            const state = this.audioQuizState;
            if (!state || (!state.answered && !state.timedOut)) return;
            if (state.index >= state.questions.length - 1) {
                this.completeAudioQuiz();
                return;
            }
            state.index += 1;
            this.renderAudioQuizQuestion();
        },

        completeAudioQuiz() {
            const state = this.audioQuizState;
            if (!state) return;
            this.stopAudioQuizTimer();
            const audio = document.getElementById('audio-quiz-audio');
            if (audio) {
                audio.pause();
                audio.onended = null;
                audio.onerror = null;
            }
            state.finished = true;
            hide('audio-quiz-round-panel', true);
            hide('audio-quiz-complete-panel', false);
            this.refreshAudioQuizLanguage();
        },

        replayAudioQuizAudio() {
            const state = this.audioQuizState;
            const audio = document.getElementById('audio-quiz-audio');
            if (!state || !audio || state.answered || state.timedOut) return;
            try {
                audio.currentTime = 0;
                const attempt = audio.play();
                if (attempt && typeof attempt.catch === 'function') {
                    attempt.catch(() => setText('audio-quiz-status', byLanguage(
                        this,
                        'Πάτησε ▶ στο ηχητικό για αναπαραγωγή.',
                        'Press ▶ on the audio player to play the recording.'
                    )));
                }
            } catch (_) {}
        },

        startAudioQuizTimerWithoutAudio() {
            const state = this.audioQuizState;
            if (!state || state.timerStarted || state.answered) return;
            const audio = document.getElementById('audio-quiz-audio');
            if (audio) audio.pause();
            hide('audio-quiz-skip-audio', true);
            this.beginAudioQuizTimer();
            setText('audio-quiz-status', byLanguage(
                this,
                'Ο χρόνος ξεκίνησε χωρίς αναπαραγωγή ηχητικού.',
                'The timer has started without audio playback.'
            ));
        },

        stopAudioQuizTimer() {
            const state = this.audioQuizState;
            if (state?.timer) {
                window.clearInterval(state.timer);
                state.timer = null;
            }
        },

        stopAudioQuiz() {
            this.stopAudioQuizTimer();
            const audio = document.getElementById('audio-quiz-audio');
            if (audio) {
                audio.pause();
                audio.onended = null;
                audio.onerror = null;
                audio.removeAttribute('src');
                audio.load();
            }
            this.audioQuizState = null;
        },

        closeAudioQuiz() {
            this.stopAudioQuiz();
            this.renderHomeStats?.();
            this.showView('home');
        }
    });

    const prototype = window.BibleQuizApp.prototype;
    const originalShowView = prototype.showView;
    prototype.showView = function (viewName, options = {}) {
        if (this.currentView === 'audio-quiz' && viewName !== 'audio-quiz') {
            this.stopAudioQuiz();
        }
        return originalShowView.call(this, viewName, options);
    };

    if (typeof prototype.setLanguage === 'function') {
        const originalSetLanguage = prototype.setLanguage;
        prototype.setLanguage = function (language) {
            const result = originalSetLanguage.call(this, language);
            if (this.currentView === 'audio-quiz') this.refreshAudioQuizLanguage();
            return result;
        };
    }
})();

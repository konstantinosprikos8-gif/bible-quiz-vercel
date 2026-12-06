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
        refreshOnlineAudioStartButton() {
            const button = document.getElementById('btn-online-match-start');
            const gameTypeSelect = document.getElementById('online-game-type');
            const teamWrap = document.getElementById('online-audio-team-mode-wrap');
            const teamSelect = document.getElementById('online-audio-team-mode');
            const teamNote = document.getElementById('online-audio-team-note');
            const classicSettings = document.getElementById('online-classic-settings');
            const audioInfo = document.getElementById('online-audio-mode-info');
            const audioInfoTitle = document.getElementById('online-audio-mode-info-title');
            const audioInfoText = document.getElementById('online-audio-mode-info-text');
            if (!button || !gameTypeSelect) return;

            const english = this.language === 'en';
            const host = !!this.online?.isHost;
            const playing = this.online?.status === 'playing';
            const audioMode = gameTypeSelect.value === 'audio';
            const audioReady = Array.isArray(window.BIBLE_QUIZ_AUDIO_QUESTIONS) && window.BIBLE_QUIZ_AUDIO_QUESTIONS.length === 14;

            gameTypeSelect.disabled = !host || playing;
            if (teamSelect) {
                teamSelect.disabled = !host || playing || !audioReady;
                const teamOption = teamSelect.querySelector('option[value="teams"]');
                const individualOption = teamSelect.querySelector('option[value="individual"]');
                if (teamOption) teamOption.textContent = english ? '👥 Teams — 2 balanced teams' : '👥 Ομαδικά — 2 ισορροπημένες ομάδες';
                if (individualOption) individualOption.textContent = english ? '🧍 Individual scoring' : '🧍 Ατομικά';
            }

            const gameTypeLabel = document.getElementById('online-game-type-label');
            const teamModeLabel = document.getElementById('online-audio-team-mode-label');
            const settingsTitle = document.getElementById('online-host-settings-title');
            const modeOption = gameTypeSelect.querySelector('option[value="classic"]');
            const audioOption = gameTypeSelect.querySelector('option[value="audio"]');
            if (gameTypeLabel) gameTypeLabel.textContent = english ? 'Match type' : 'Τύπος Αγώνα';
            if (teamModeLabel) teamModeLabel.textContent = english ? 'Scoring mode' : 'Τρόπος βαθμολογίας';
            if (settingsTitle) settingsTitle.textContent = english ? 'Match Settings (Room Host)' : 'Ρυθμίσεις Αγώνα (Δημιουργός Δωματίου)';
            if (modeOption) modeOption.textContent = english ? '📚 Classic Bible Quiz' : '📚 Κανονικό κουίζ';
            if (audioOption) audioOption.textContent = english ? '🎧 Audio Round — 5 random from 14' : '🎧 Ηχητικός Γύρος — 5 τυχαία από τα 14';

            classicSettings?.classList.toggle('hidden', audioMode);
            teamWrap?.classList.toggle('hidden', !audioMode);
            audioInfo?.classList.toggle('hidden', !audioMode);
            if (audioInfoTitle) audioInfoTitle.textContent = english ? '🎧 Audio Round — 5 questions' : '🎧 Ηχητικός Γύρος — 5 ερωτήσεις';
            if (audioInfoText) audioInfoText.textContent = !audioReady
                ? (english ? 'The 14 audio recordings are unavailable in this app version. Refresh after updating.' : 'Οι 14 ηχογραφήσεις δεν είναι διαθέσιμες σε αυτή την έκδοση. Κάνε ανανέωση μετά την ενημέρωση.')
                : (english ? 'Each match randomly selects 5 different recordings from the 14. The 25-second answer timer starts only after the recording finishes.' : 'Σε κάθε αγώνα κληρώνονται 5 διαφορετικά ηχητικά από τα 14. Ο χρόνος απάντησης (25″) ξεκινά μόλις τελειώσει η αναπαραγωγή.');
            if (teamNote) teamNote.textContent = teamSelect?.value === 'individual'
                ? (english ? 'Each player earns points individually.' : 'Κάθε παίκτης συγκεντρώνει ατομικούς πόντους.')
                : (english ? 'Players are automatically and evenly split into Teams A and B. Each team total is the sum of its members’ points.' : 'Οι παίκτες μοιράζονται αυτόματα και ισόποσα στις Ομάδες Α και Β. Οι πόντοι των μελών προστίθενται στο σκορ της ομάδας.');

            const canStart = host && !playing && !!this.online?.roomCode && (!audioMode || audioReady);
            button.disabled = !canStart;
            button.classList.toggle('bg-violet-600', audioMode);
            button.classList.toggle('hover:bg-violet-700', audioMode);
            button.classList.toggle('bg-emerald-600', !audioMode);
            button.classList.toggle('hover:bg-emerald-700', !audioMode);
            button.textContent = audioMode
                ? (!audioReady
                    ? (english ? '🎧 Audio files are unavailable — refresh the app' : '🎧 Δεν βρέθηκαν τα ηχητικά — κάνε ανανέωση')
                    : playing
                        ? (english ? '🎧 Audio round in progress' : '🎧 Ο ηχητικός γύρος βρίσκεται σε εξέλιξη')
                        : (english ? '🎧 Start Audio Round for Everyone — 5 questions' : '🎧 Έναρξη Ηχητικού Γύρου για Όλους — 5 ερωτήσεις'))
                : (english ? '🚀 Start Match for Everyone!' : '🚀 Έναρξη Αγώνα για Όλους!');
        },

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
                online: false,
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
                selectedOptionIndex: null,
                fiftyUsed: false
            };
            this.showView('audio-quiz');
            this.renderAudioQuizQuestion();
        },

        startOnlineAudioGameFromIds(questionIds, timeLimit = QUESTION_TIME_SECONDS, startIdx = 0, options = {}) {
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || !Array.isArray(questionIds) || !questionIds.length) return false;
            const byId = new Map(source.map(question => [String(question.id), question]));
            const resolved = questionIds.map(id => {
                const match = String(id).match(/^audio:(\d+)$/);
                return match ? byId.get(match[1]) : null;
            });
            if (resolved.some(question => !question)) {
                this.showToast(this.language === 'en'
                    ? 'This audio round is missing on this device. Update the app before joining.'
                    : 'Λείπουν ηχητικές ερωτήσεις από αυτή τη συσκευή. Ενημερώστε την εφαρμογή πριν συμμετάσχετε.', 'warning');
                this.online.failedMatchKey = this.getOnlineMatchKey(questionIds);
                this.online.status = 'lobby';
                this.showView('online-lobby');
                return false;
            }

            this.stopAudioQuiz();
            this.mode = 'online';
            this.online.gameType = 'audio';
            this.online.status = 'playing';
            this.online.finishHandled = false;
            this.online.advanceRequestInFlight = false;
            this.activeQuestions = resolved.map(question => ({ ...question, id: `audio:${question.id}` }));
            this.currentQuestionIdx = Math.max(0, Math.min(resolved.length - 1, Number(startIdx) || 0));
            this.timeLimit = Math.max(5, Math.min(120, Number(timeLimit) || QUESTION_TIME_SECONDS));
            if (!options.preserveScores) {
                this.online.playersMap.forEach(player => {
                    player.score = 0;
                    player.streak = 0;
                    player.correct = 0;
                    player.answeredQIdx = -1;
                });
            }
            const me = this.online.playersMap.get(this.online.myId);
            this.audioQuizState = {
                online: true,
                questions: resolved,
                index: this.currentQuestionIdx,
                score: Number(me?.score) || 0,
                correctCount: Number(me?.correct) || 0,
                timeLimit: this.timeLimit,
                timeLeft: this.timeLimit,
                deadline: 0,
                timer: null,
                timerStarted: false,
                audioEnded: false,
                answered: false,
                timedOut: false,
                finished: false,
                options: [],
                lastAnswerCorrect: false,
                selectedOptionIndex: null,
                fiftyUsed: false
            };
            this.showView('audio-quiz', { keepScroll: !!options.restore });
            this.renderAudioQuizQuestion();
            return true;
        },

        advanceOnlineAudioQuestion(nextIdx) {
            const state = this.audioQuizState;
            if (!state?.online || !Number.isInteger(nextIdx) || nextIdx < 0 || nextIdx >= state.questions.length) return;
            this.stopAudioQuizTimer();
            this.currentQuestionIdx = nextIdx;
            state.index = nextIdx;
            this.renderAudioQuizQuestion();
        },

        renderAudioQuizQuestion() {
            const state = this.audioQuizState;
            if (!state || !Array.isArray(state.questions) || !state.questions.length) return;

            this.stopAudioQuizTimer();
            const audio = document.getElementById('audio-quiz-audio');
            if (audio) {
                audio.pause();
                audio.preload = 'auto';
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
                if (state.online) {
                    // Each participant starts playback locally; browsers may block autoplay
                    // after the shared room countdown, so the player taps the native control.
                    hide('audio-quiz-skip-audio', false);
                    setText('audio-quiz-status', byLanguage(
                        this,
                        'Πάτησε ▶ και άκουσε όλο το ηχητικό. Ο χρόνος σου ξεκινά όταν τελειώσει.',
                        'Press ▶ and listen to the full recording. Your timer starts when it ends.'
                    ));
                } else {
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
            setText('audio-quiz-subtitle', state.online
                ? (english ? '5 randomly selected recordings from a pool of 14' : '5 τυχαίες ηχογραφήσεις από σύνολο 14')
                : (english ? '14 Bible audio clues' : '14 ηχητικά βιβλικά στοιχεία'));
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
            const fiftyButton = document.getElementById('audio-quiz-5050');
            if (fiftyButton) {
                fiftyButton.textContent = english ? '✂️ 50:50' : '✂️ 50:50';
                fiftyButton.disabled = !state.timerStarted || state.answered || state.timedOut || !!state.fiftyUsed;
            }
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
            if (completeText) completeText.textContent = state.online
                ? (english ? 'The whole room has completed all 14 audio questions.' : 'Όλο το δωμάτιο ολοκλήρωσε και τις 14 ηχητικές ερωτήσεις.')
                : (english ? 'You have finished all 14 audio questions.' : 'Ολοκλήρωσες και τις 14 ηχητικές ερωτήσεις.');
            if (completeCorrect) completeCorrect.textContent = english
                ? `Correct answers: ${state.correctCount} / ${state.questions.length}`
                : `Σωστές απαντήσεις: ${state.correctCount} / ${state.questions.length}`;
            if (completeScore) completeScore.textContent = english
                ? `Final score: ${state.score} points`
                : `Τελικό σκορ: ${state.score} πόντοι`;
            setText('audio-quiz-restart', english ? '↻ Play again' : '↻ Παίξε ξανά');
            setText('audio-quiz-home', state.online
                ? (english ? '↩ Back to online room' : '↩ Επιστροφή στο online δωμάτιο')
                : (english ? '⌂ Home' : '⌂ Αρχική'));
            const onlineWrap = document.getElementById('audio-quiz-online-scoreboard-wrap');
            if (onlineWrap) onlineWrap.classList.toggle('hidden', !state.online);
            setText('audio-quiz-online-score-title', english ? 'Live room scoreboard' : 'Βαθμολογία δωματίου');
            if (state.online && !state.answered && !state.timedOut && !state.timerStarted) {
                setText('audio-quiz-status', english
                    ? 'Press ▶ and listen to the full recording. Your 25-second timer starts when it ends.'
                    : 'Πάτησε ▶ και άκουσε όλο το ηχητικό. Τα 25 δευτερόλεπτα ξεκινούν όταν τελειώσει.');
            }
            if (state.online) this.renderAudioQuizOnlineScoreboard();
        },

        renderAudioQuizOnlineScoreboard() {
            const state = this.audioQuizState;
            if (!state?.online) return;
            const container = document.getElementById('audio-quiz-online-scoreboard');
            const status = document.getElementById('audio-quiz-online-waiting');
            if (!container) return;
            const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            const players = this.getOnlinePlayersArray().slice().sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
            const active = this.getOnlineActivePlayersArray();
            const answered = active.filter(player => Number(player.answeredQIdx) === this.currentQuestionIdx).length;
            const teamsEnabled = !!this.online.teamsEnabled;
            const teamCards = teamsEnabled ? ['A', 'B'].map(teamId => {
                const members = players.filter(player => player.teamId === teamId);
                const total = members.reduce((sum, player) => sum + Math.max(0, Number(player.score) || 0), 0);
                const label = this.language === 'en' ? `Team ${teamId}` : `Ομάδα ${teamId}`;
                const memberText = this.language === 'en' ? `${members.length} players` : `${members.length} παίκτες`;
                return `<div class="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5"><div class="flex items-center justify-between gap-2"><b class="text-xs font-black text-violet-950">${label}</b><b class="text-sm tabular-nums text-violet-950">${total} ${this.language === 'en' ? 'pts' : 'π.'}</b></div><div class="mt-1 text-[10px] font-semibold text-violet-800">${memberText}</div></div>`;
            }).join('') : '';
            const playerRows = players.map(player => {
                const done = Number(player.answeredQIdx) === this.currentQuestionIdx;
                const mine = player.id === this.online.myId;
                const teamBadge = teamsEnabled && (player.teamId === 'A' || player.teamId === 'B')
                    ? `<span class="rounded px-1 py-0.5 bg-violet-100 text-violet-800 text-[9px] font-black">${this.language === 'en' ? 'Team' : 'Ομάδα'} ${player.teamId}</span>` : '';
                return `<div class="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${mine ? 'border-jw-blue bg-blue-50' : 'border-slate-200 bg-slate-50'}">
                    <div class="flex items-center gap-2 min-w-0"><span class="text-xl">${escape(player.avatar || '🎯')}</span><span class="truncate text-xs font-extrabold text-jw-navy">${escape(player.name || '')}</span><span class="text-[9px] font-black text-slate-500">${player.language === 'en' ? 'EN' : 'EL'}</span>${teamBadge}</div>
                    <div class="flex items-center gap-2 shrink-0"><span class="text-[10px]">${done ? '✅' : '⏳'}</span><b class="text-xs tabular-nums text-jw-navy">${Math.max(0, Number(player.score) || 0)}</b></div>
                </div>`;
            }).join('');
            container.innerHTML = `${teamsEnabled ? `<div class="grid grid-cols-2 gap-2 mb-2">${teamCards}</div>` : ''}${playerRows}`;
            if (status) {
                const text = this.language === 'en'
                    ? `${answered} of ${active.length} active players have answered this clue.`
                    : `${answered} από τους ${active.length} ενεργούς παίκτες απάντησαν σε αυτό το στοιχείο.`;
                status.textContent = text;
                status.classList.toggle('hidden', !state.answered && !state.timedOut);
            }
        },

        useAudioQuiz5050() {
            const state = this.audioQuizState;
            if (!state || !state.timerStarted || state.answered || state.timedOut || state.fiftyUsed) return;
            const correctIndex = state.options.findIndex(option => option.correct);
            const wrongIndices = state.options.map((_, index) => index).filter(index => index !== correctIndex);
            if (correctIndex < 0 || wrongIndices.length < 2) {
                this.showToast?.(this.language === 'en' ? '50:50 is unavailable for this clue.' : 'Το 50:50 δεν είναι διαθέσιμο σε αυτό το στοιχείο.', 'warning');
                return;
            }
            const hidden = shuffled(wrongIndices).slice(0, 2);
            state.fiftyUsed = true;
            hidden.forEach(index => {
                const button = document.querySelector(`#audio-quiz-options button[data-option-index="${index}"]`);
                if (button) { button.hidden = true; button.classList.add('hidden'); button.style.setProperty('display', 'none', 'important'); button.setAttribute('aria-hidden', 'true'); }
            });
            const control = document.getElementById('audio-quiz-5050');
            if (control) control.disabled = true;
            this.showToast?.(this.language === 'en'
                ? '✂️ 50:50: Two incorrect answers were removed!'
                : '✂️ 50:50: Αφαιρέθηκαν 2 λανθασμένες απαντήσεις!', 'info');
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
            if (!state || !state.timerStarted || state.answered || state.timedOut) return;
            if (optionIndex !== null && (!Number.isInteger(optionIndex) || !state.options[optionIndex])) return;

            this.stopAudioQuizTimer();
            const fiftyButton = document.getElementById('audio-quiz-5050');
            if (fiftyButton) fiftyButton.disabled = true;
            state.answered = optionIndex !== null;
            state.timedOut = optionIndex === null;
            state.selectedOptionIndex = optionIndex;
            const selected = optionIndex === null ? null : state.options[optionIndex];
            const correct = state.options.find(item => item.correct);
            state.lastAnswerCorrect = !!selected && !!correct && selected.el === correct.el;

            let pointsEarned = 0;
            if (state.online) {
                const player = this.getCurrentActivePlayer();
                if (player) {
                    if (state.lastAnswerCorrect) {
                        pointsEarned = 10;
                        player.score = (Number(player.score) || 0) + pointsEarned;
                        player.correct = (Number(player.correct) || 0) + 1;
                        player.streak = (Number(player.streak) || 0) + 1;
                        state.correctCount = player.correct;
                    } else {
                        player.streak = 0;
                    }
                    player.answeredQIdx = this.currentQuestionIdx;
                    player.lastSeen = Date.now();
                    this.online.playersMap.set(player.id, player);
                    state.score = Number(player.score) || 0;
                }
            } else if (state.lastAnswerCorrect) {
                state.correctCount += 1;
                state.score += 10;
                pointsEarned = 10;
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
            this.renderAudioQuizFeedback(pointsEarned);
            hide('audio-quiz-feedback', false);
            const next = document.getElementById('audio-quiz-next');
            if (next) {
                if (state.online) {
                    next.classList.add('hidden');
                    setText('audio-quiz-status', byLanguage(
                        this,
                        'Η απάντησή σου καταχωρίστηκε. Περιμένουμε να απαντήσουν και οι υπόλοιποι παίκτες.',
                        'Your answer has been recorded. Waiting for the other players to answer.'
                    ));
                } else {
                    next.textContent = state.index === state.questions.length - 1
                        ? byLanguage(this, 'Ολοκλήρωση γύρου →', 'Finish round →')
                        : byLanguage(this, 'Επόμενη ερώτηση →', 'Next question →');
                    next.classList.remove('hidden');
                }
            }

            if (state.online) {
                this.renderAudioQuizOnlineScoreboard();
                const player = this.getCurrentActivePlayer();
                if (player) {
                    this.broadcastRoomEvent({ type: 'PLAYER_ANSWERED', player }).then(accepted => {
                        if (accepted) this.maybeAdvanceOnlineQuestion();
                    });
                }
            }
        },

        renderAudioQuizFeedback(pointsEarned = 0) {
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
                    ? `Correct! +${pointsEarned || 10} points`
                    : `Σωστά! +${pointsEarned || 10} πόντοι`;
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
            if (!state || state.online || (!state.answered && !state.timedOut)) return;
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
            if (this.audioQuizState?.online && this.online.roomCode) {
                if (this.online.status === 'finished') {
                    this.stopAudioQuiz();
                    this.showView('online-lobby');
                    this.renderOnlinePlayersList?.();
                    return;
                }
                this.openConfirmModal(
                    this.language === 'en' ? 'Leave the online audio game?' : 'Έξοδος από τον online ηχητικό αγώνα;',
                    this.language === 'en' ? 'You will leave this room and will not be able to answer the current clue.' : 'Θα αποχωρήσεις από το δωμάτιο και δεν θα μπορείς να απαντήσεις στο τρέχον ηχητικό στοιχείο.',
                    () => { this.stopAudioQuiz(); this.leaveOnlineRoom(true); this.renderHomeStats?.(); this.showView('home'); }
                );
                return;
            }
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
            this.refreshOnlineAudioStartButton();
            if (this.currentView === 'audio-quiz') this.refreshAudioQuizLanguage();
            return result;
        };
    }

    // i18n loads the saved language during init; refresh this host-only button
    // after that asynchronous setup so the first rendered label is correct too.
    if (typeof prototype.init === 'function') {
        const originalInit = prototype.init;
        prototype.init = async function (...args) {
            const result = await originalInit.apply(this, args);
            this.refreshOnlineAudioStartButton();
            return result;
        };
    }
})();

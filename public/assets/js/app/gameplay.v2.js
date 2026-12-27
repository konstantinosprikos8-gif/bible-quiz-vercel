// Βιβλικό Κουίζ — gameplay module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        startSurvivalMode() {
            this.sound.playClick();
            this.mode = 'solo';
            this.gameMode = 'survival';
            this.isDailyChallenge = false;
            this.dailyChallengeDate = null;
            this.selectedDifficulty = 'all';
            this.selectedCategories = new Set(this.categories);
            this.questionCount = 30;
            this.timeLimit = 12;
            this.survivalLives = 3;
            this.survivalWrongAnswers = 0;
            this.soloAudioBreakUsed = false;
            this.localAudioBreakUsed = false;
            if (this.survivalFinishTimer) clearTimeout(this.survivalFinishTimer);
            this.survivalFinishTimer = null;
            this.sessionBestStreak = 0;

            const all = this.getAllQuestions();
            const staged = ['easy', 'medium', 'hard'].flatMap(level =>
                this.shuffleArray(all.filter(question => question.difficulty === level)).slice(0, 10)
            );
            const used = new Set(staged.map(question => String(question.id)));
            const remaining = this.shuffleArray(all.filter(question => !used.has(String(question.id))));
            const questions = [...staged, ...remaining].slice(0, Math.min(30, all.length));
            if (!questions.length) {
                this.showToast(this.language === 'en' ? 'No questions are available right now.' : 'Δεν υπάρχουν διαθέσιμες ερωτήσεις αυτή τη στιγμή.', 'warning');
                return;
            }

            this.activeQuestions = questions;
            this.unusedQuestionPool = [];
            this.currentQuestionIdx = 0;
            this.currentTurnPlayerIdx = 0;
            this.lifelines = { fifty: false, hint: false, swap: false };
            this.fiftyFiftyHidden = null;
            this.soloPlayer = { id: 'solo', name: this.language === 'en' ? 'You' : 'Εσείς', avatar: '🛡️', score: 0, streak: 0, correct: 0 };
            this.beginStudyTracking();
            this.showView('game');
            this.renderCurrentQuestion();
            this.persistAppState();
        },

        renderSurvivalHud() {
            const hud = document.getElementById('game-survival-hud');
            if (!hud) return;
            const active = this.gameMode === 'survival' && this.mode === 'solo';
            hud.classList.toggle('hidden', !active);
            if (!active) return;
            const hearts = document.getElementById('game-survival-lives');
            const level = document.getElementById('game-survival-level');
            const multiplier = document.getElementById('game-survival-multiplier');
            if (hearts) hearts.textContent = `${'❤️'.repeat(Math.max(0, this.survivalLives))}${'🖤'.repeat(Math.max(0, 3 - this.survivalLives))}`;
            if (level) level.textContent = this.language === 'en'
                ? `Stage ${Math.min(3, Math.floor(this.currentQuestionIdx / 10) + 1)} / 3`
                : `Επίπεδο ${Math.min(3, Math.floor(this.currentQuestionIdx / 10) + 1)} / 3`;
            const streak = Number(this.soloPlayer?.streak) || 0;
            const boost = Math.min(2.5, 1 + Math.floor(streak / 3) * 0.25);
            if (multiplier) multiplier.textContent = `x${boost.toFixed(2).replace(/\.00$/, '')}`;
        },

        startLocalOrSoloGame() {
            this.sound.playClick();
            this.isDailyChallenge = false;
            this.dailyChallengeDate = null;
            this.sessionBestStreak = 0;
            this.gameMode = 'classic';
            this.soloAudioBreakUsed = false;
            this.localAudioBreakUsed = false;
            this.survivalLives = 3;
            this.survivalWrongAnswers = 0;
            if (this.survivalFinishTimer) clearTimeout(this.survivalFinishTimer);
            this.survivalFinishTimer = null;
            const sourcePool = this.getFilteredQuestionsPool();
            const allTopicsSelected = this.selectedCategories.size === this.categories.length;
            const requested = Math.min(this.questionCount, sourcePool.length);
            const pool = allTopicsSelected ? this.buildBalancedQuestionPool(sourcePool, requested) : this.shuffleArray(sourcePool);
            if (pool.length === 0) {
                this.showToast('Δεν βρέθηκαν ερωτήσεις με αυτόν τον συνδυασμό φίλτρων.', 'error');
                return;
            }
        
            const count = Math.min(this.questionCount, pool.length);
            this.activeQuestions = pool.slice(0, count);
            this.unusedQuestionPool = pool.slice(count);
            this.currentQuestionIdx = 0;
            this.currentTurnPlayerIdx = 0;
            this.lifelines = { fifty: false, hint: false, swap: false };
            this.fiftyFiftyHidden = null;
            if (this.mode === 'solo') this.beginStudyTracking();
            else {
                this.resultAnswerLogs = {};
                this.studyAnswers = [];
                this.studyMatchId = null;
                this.studyMode = null;
                this.studySaveStarted = false;
                this.studySaved = false;
                this.studySavePromise = null;
            }
        
            if (this.mode === 'solo') {
                this.soloPlayer = { id: 'solo', name: 'Εσείς', avatar: '🎯', score: 0, streak: 0, correct: 0 };
            } else if (this.mode === 'local') {
                this.localPlayers.forEach(p => { p.score = 0; p.streak = 0; p.correct = 0; });
            }
        
            this.showView('game');
            this.renderCurrentQuestion();
            this.persistAppState();
        },

        renderCurrentQuestion(options = {}) {
            const q = this.activeQuestions[this.currentQuestionIdx];
            if (!q) {
                this.finishGame();
                return;
            }
            // Display text is localized per device; the original question ID and correct index stay unchanged.
            const displayQ = this.getLocalizedQuestion ? this.getLocalizedQuestion(q) : q;
            this.renderSurvivalHud();
        
            const restoreAnswered = !!options.restore && this.hasAnsweredCurrent;
            const restoredAnswerIdx = this.lastAnswerIdx;
            if (!restoreAnswered) {
                this.hasAnsweredCurrent = false;
                this.lastAnswerIdx = null;
            }
        
            // Πρόοδος & Μπάρα
            const total = this.activeQuestions.length;
            const currentNum = this.currentQuestionIdx + 1;
            document.getElementById('game-progress-text').textContent = this.language === 'en' ? `Question ${currentNum} of ${total}` : `Ερώτηση ${currentNum} από ${total}`;
            document.getElementById('game-progress-bar').style.width = `${(currentNum / total) * 100}%`;
        
            // Streak Badge
            const activePlayer = this.getCurrentActivePlayer();
            const streakBadge = document.getElementById('game-streak-badge');
            if (activePlayer && activePlayer.streak >= 2) {
                streakBadge.textContent = this.language === 'en' ? `🔥 Streak x${activePlayer.streak}` : `🔥 Σερί x${activePlayer.streak}`;
                streakBadge.classList.remove('hidden');
            } else {
                streakBadge.classList.add('hidden');
            }
        
            // Σειρά παίκτη (μόνο στο Τοπικό Παιχνίδι)
            const turnBanner = document.getElementById('game-turn-banner');
            if (this.mode === 'local') {
                const p = this.localPlayers[this.currentTurnPlayerIdx];
                document.getElementById('game-turn-avatar').textContent = p.avatar;
                document.getElementById('game-turn-name').textContent = p.name;
                turnBanner.classList.remove('hidden');
            } else {
                turnBanner.classList.add('hidden');
            }
        
            // Scoreboard Strip
            this.renderScoreboardStrip();
        
            // Ερώτηση, Κατηγορία & Βαθμός Δυσκολίας
            document.getElementById('game-q-category').textContent = `📖 ${displayQ.category || q.category}`;
            const qDiffEl = document.getElementById('game-q-difficulty');
            const dMeta = this.difficultyMeta[q.difficulty] || this.difficultyMeta.medium;
            if (qDiffEl) {
                qDiffEl.textContent = this.translateUi ? this.translateUi(dMeta.label) : dMeta.label;
                qDiffEl.className = `px-3 py-1.5 rounded-full text-xs font-extrabold ${dMeta.badgeCls}`;
            }
            const typeLabel = this.getQuestionTypeLabel ? this.getQuestionTypeLabel(q.questionType) : '';
            document.getElementById('game-question-text').textContent = typeLabel + (displayQ.question || q.question);
            const languageNote = document.getElementById('game-question-language-note');
            if (languageNote) {
                const needsTranslation = this.language === 'en' && displayQ.translationAvailable === false;
                languageNote.classList.toggle('hidden', !needsTranslation);
                languageNote.textContent = needsTranslation
                    ? 'The English translation for this question is not available yet. The original Greek question and answer choices are shown. In online rooms, every player still receives the same question.'
                    : '';
            }
            const imageWrap = document.getElementById('game-question-image-wrapper');
            const questionImage = document.getElementById('game-question-image');
            if (imageWrap && questionImage) {
                const imagePath = typeof q.image === 'string' && /^\/images\/[a-z0-9._-]+\.svg$/i.test(q.image) ? q.image : '';
                if (imagePath) {
                    questionImage.src = imagePath;
                    questionImage.alt = String(displayQ.imageAlt || (this.language === 'en' ? 'Illustrative Bible artwork' : (q.imageAlt || 'Ενδεικτική βιβλική εικονογράφηση'))).slice(0, 180);
                    imageWrap.classList.remove('hidden');
                } else {
                    questionImage.removeAttribute('src');
                    imageWrap.classList.add('hidden');
                }
            }
        
            // Απόκρυψη υπόδειξης & feedback
            document.getElementById('game-hint-banner').classList.add('hidden');
            document.getElementById('game-feedback-box').classList.add('hidden');
            document.getElementById('game-online-wait-status').classList.add('hidden');
        
            // Κουμπιά Βοηθημάτων
            const fiftyButton = document.getElementById('lifeline-5050');
            if (fiftyButton) fiftyButton.disabled = !!this.lifelines.fifty || this.hasAnsweredCurrent;
            const hintButton = document.getElementById('lifeline-hint');
            if (hintButton) hintButton.disabled = !!this.lifelines.hint || this.hasAnsweredCurrent;
            const swapButton = document.getElementById('lifeline-swap');
            if (swapButton) swapButton.disabled = !!this.lifelines.swap || this.unusedQuestionPool.length === 0 || this.hasAnsweredCurrent;
        
            // Επιλογές Απάντησης
            const letters = this.language === 'en' ? ['A', 'B', 'C', 'D'] : ['Α', 'Β', 'Γ', 'Δ'];
            const optionsGrid = document.getElementById('game-options-grid');
            optionsGrid.innerHTML = (displayQ.options || q.options).map((optText, idx) => `
                <button type="button" id="opt-btn-${idx}" onclick="app.submitAnswer(${idx})"
                    class="group w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-jw-blue bg-white hover:bg-jw-light/50 text-left transition-all active:scale-[0.98] flex items-center gap-3.5 shadow-2xs">
                    <span class="w-9 h-9 rounded-xl bg-jw-light group-hover:bg-jw-blue group-hover:text-white text-jw-navy font-black text-sm flex items-center justify-center shrink-0 transition-colors">
                        ${letters[idx]}
                    </span>
                    <span class="font-bold text-sm sm:text-base text-slate-800 leading-snug">${optText}</span>
                    <span class="answer-state-icon" aria-hidden="true"></span>
                </button>
            `).join('');

            // Preserve a just-used 50:50 if this same question is re-rendered by
            // a room snapshot or a restored session.
            if (this.fiftyFiftyHidden?.questionId === String(q.id)) {
                this.fiftyFiftyHidden.indices.forEach((idx) => {
                    const btn = document.getElementById(`opt-btn-${idx}`);
                    if (btn) { btn.hidden = true; btn.classList.add('hidden'); btn.style.setProperty('display', 'none', 'important'); btn.setAttribute('aria-hidden', 'true'); }
                });
            }
        
            if (restoreAnswered) {
                this.restoreAnsweredQuestionUI(restoredAnswerIdx);
            } else {
                this.startTimer(options.restore ? this.timerResumeSeconds : null);
            }
            this.timerResumeSeconds = null;
            this.persistAppState();
            this.refreshInGameAudioBreakControl?.();
        },

        restoreAnsweredQuestionUI(selectedIdx) {
            const q = this.activeQuestions[this.currentQuestionIdx];
            if (!q) return;
            const displayQ = this.getLocalizedQuestion ? this.getLocalizedQuestion(q) : q;
            this.stopTimer();
            this.hasAnsweredCurrent = true;
            const correctIdx = Number(q.correct);
            const answerIdx = Number.isInteger(selectedIdx) ? selectedIdx : -1;
            const isCorrect = answerIdx === correctIdx;
            this.lastAnswerIdx = answerIdx;
            for (let i = 0; i < 4; i++) {
                const btn = document.getElementById(`opt-btn-${i}`);
                if (!btn) continue;
                const state = i === correctIdx ? 'correct' : (i === answerIdx && !isCorrect ? 'wrong' : 'muted');
                setBibleQuizAnswerButtonState(btn, state);
            }
            const fbBox = document.getElementById('game-feedback-box');
            fbBox.classList.remove('hidden', 'border-emerald-300', 'bg-emerald-50/70', 'border-rose-300', 'bg-rose-50/70');
            fbBox.classList.add(isCorrect ? 'border-emerald-300' : 'border-rose-300', isCorrect ? 'bg-emerald-50/70' : 'bg-rose-50/70');
            document.getElementById('game-feedback-icon').textContent = isCorrect ? '🎉' : '📖';
            document.getElementById('game-feedback-title').textContent = isCorrect ? (this.language === 'en' ? 'Your correct answer was recorded.' : 'Η σωστή απάντηση καταγράφηκε.') : (this.language === 'en' ? 'See the correct answer:' : 'Δείτε τη σωστή απάντηση:');
            document.getElementById('game-feedback-ref').textContent = `📖 ${displayQ.reference || (this.language === 'en' ? 'Bible reference' : 'Βιβλική αναφορά')}`;
            document.getElementById('game-feedback-explanation').textContent = displayQ.explanation || (this.language === 'en' ? `The correct answer is: ${(displayQ.options || q.options)[correctIdx]}.` : `Η σωστή απάντηση είναι: ${q.options[correctIdx]}.`);
            const nextBtn = document.getElementById('btn-next-question');
            const waitStatus = document.getElementById('game-online-wait-status');
            if (this.mode === 'online') {
                nextBtn.classList.add('hidden');
                waitStatus.classList.remove('hidden');
                waitStatus.textContent = this.language === 'en' ? 'Your answer has been saved. Waiting for the other players…' : 'Η απάντησή σου έχει διατηρηθεί. Περιμένουμε τους υπόλοιπους παίκτες…';
            } else {
                waitStatus.classList.add('hidden');
                nextBtn.classList.remove('hidden');
                nextBtn.textContent = this.currentQuestionIdx + 1 >= this.activeQuestions.length ? (this.language === 'en' ? '🏆 View Results →' : '🏆 Δείτε τα Αποτελέσματα →') : (this.language === 'en' ? 'Next Question →' : 'Επόμενη Ερώτηση →');
            }
        },

        getOnlinePlayersArray() {
            return Array.from(this.online.playersMap.values());
        },

        getOnlineActivePlayersArray() {
            const now = Date.now();
            const activeWindowMs = 60000; // Firebase presence heartbeat runs every 8 seconds.
            return this.getOnlinePlayersArray().filter(p => {
                const lastSeen = Number(p.lastSeen);
                return Number.isFinite(lastSeen) && lastSeen > 0 && now - lastSeen <= activeWindowMs;
            });
        },

        getCurrentActivePlayer() {
            if (this.mode === 'solo') return this.soloPlayer;
            if (this.mode === 'local') return this.localPlayers[this.currentTurnPlayerIdx];
            if (this.mode === 'online') return this.online.playersMap.get(this.online.myId) || null;
            return null;
        },

        renderScoreboardStrip() {
            const strip = document.getElementById('game-scoreboard-strip');
            if (!strip) return;
        
            let list = [];
            if (this.mode === 'solo') list = [this.soloPlayer];
            else if (this.mode === 'local') list = this.localPlayers;
            else if (this.mode === 'online') list = this.getOnlinePlayersArray();
        
            strip.innerHTML = list.map((p, idx) => {
                const isTurn = (this.mode === 'local' && idx === this.currentTurnPlayerIdx) ||
                               (this.mode === 'online' && p.id === this.online.myId);
                const answeredMark = this.mode === 'online'
                    ? (p.answeredQIdx === this.currentQuestionIdx ? '<span title="Απάντησε">✅</span>' : '<span title="Σκέφτεται...">⏳</span>')
                    : '';
                return `
                    <div class="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${isTurn ? 'bg-jw-navy text-white border-jw-navy' : 'bg-slate-50 text-jw-navy border-slate-200'}">
                        <span>${p.avatar}</span>
                        <span class="max-w-[110px] truncate">${p.name}</span>
                        ${answeredMark}
                        <span class="px-1.5 py-0.5 rounded-md ${isTurn ? 'bg-white/20 text-white' : 'bg-jw-light text-jw-blue'} font-black">${p.score}</span>
                    </div>
                `;
            }).join('');
        },

        startTimer(resumeSeconds = null) {
            this.stopTimer();
            const timerBox = document.getElementById('game-timer-box');
            const timerText = document.getElementById('game-timer-text');
            const timerBarWrap = document.getElementById('game-timer-bar-wrap');
            const timerBar = document.getElementById('game-timer-bar');
        
            if (!this.timeLimit || this.timeLimit <= 0) {
                timerBox.classList.add('hidden');
                timerBarWrap.classList.add('hidden');
                return;
            }
        
            timerBox.classList.remove('hidden', 'bg-rose-100', 'text-rose-700', 'animate-urgent');
            timerBox.classList.add('bg-jw-light', 'text-jw-navy');
            timerBarWrap.classList.remove('hidden');
            timerBar.classList.remove('bg-rose-500', 'bg-amber-500');
            timerBar.classList.add('bg-emerald-500');
        
            this.timeLeft = Number.isFinite(resumeSeconds) ? Math.max(1, Math.min(this.timeLimit, Math.round(resumeSeconds))) : this.timeLimit;
            timerText.textContent = `${this.timeLeft}${this.language === 'en' ? 's' : 'δ'}`;
            timerBar.style.width = '100%';
        
            this.timerInterval = setInterval(() => {
                this.timeLeft -= 1;
                const pct = Math.max(0, (this.timeLeft / this.timeLimit) * 100);
                timerText.textContent = `${Math.max(0, this.timeLeft)}${this.language === 'en' ? 's' : 'δ'}`;
                timerBar.style.width = `${pct}%`;
                this.persistAppState();
        
                if (this.timeLeft <= 5 && this.timeLeft > 0) {
                    timerBox.classList.remove('bg-jw-light', 'text-jw-navy');
                    timerBox.classList.add('bg-rose-100', 'text-rose-700', 'animate-urgent');
                    timerBar.classList.remove('bg-emerald-500', 'bg-amber-500');
                    timerBar.classList.add('bg-rose-500');
                } else if (this.timeLeft <= Math.ceil(this.timeLimit / 2)) {
                    timerBar.classList.remove('bg-emerald-500');
                    timerBar.classList.add('bg-amber-500');
                }
        
                if (this.timeLeft <= 0) {
                    this.stopTimer();
                    if (!this.hasAnsweredCurrent) {
                        this.submitAnswer(-1);
                    }
                }
            }, 1000);
        },

        stopTimer() {
            if (this.timerInterval) {
                clearInterval(this.timerInterval);
                this.timerInterval = null;
            }
        },

        useLifeline5050() {
            if (this.hasAnsweredCurrent || this.lifelines?.fifty) return;
            const q = this.activeQuestions?.[this.currentQuestionIdx];
            const displayQ = q && this.getLocalizedQuestion ? this.getLocalizedQuestion(q) : q;
            const options = Array.isArray(displayQ?.options) ? displayQ.options : (Array.isArray(q?.options) ? q.options : []);
            const correctIndex = Number(q?.correct);
            const wrongIndices = options.map((_, i) => i).filter(i => i !== correctIndex);
            if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length || wrongIndices.length < 1) {
                this.showToast(this.language === 'en' ? '50:50 is unavailable for this question.' : 'Το 50:50 δεν είναι διαθέσιμο σε αυτή την ερώτηση.', 'warning');
                return;
            }
            // With four choices remove two; with true/false or three-choice questions
            // remove as many wrong choices as actually exist (at least one).
            const hiddenCount = Math.min(2, wrongIndices.length);
            const requestedToHide = this.shuffleArray(wrongIndices).slice(0, hiddenCount);
            const toHide = requestedToHide.filter(idx => !!document.getElementById(`opt-btn-${idx}`));
            if (!toHide.length) {
                this.showToast(this.language === 'en' ? 'The answer choices are still loading. Try 50:50 again.' : 'Οι επιλογές απάντησης φορτώνουν ακόμη. Δοκίμασε ξανά το 50:50.', 'warning');
                return;
            }
            this.lifelines.fifty = true;
            this.fiftyFiftyHidden = { questionId: String(q.id), indices: toHide };
            this.sound.playLifeline();
            const lifelineButton = document.getElementById('lifeline-5050');
            if (lifelineButton) lifelineButton.disabled = true;
            toHide.forEach(idx => {
                const btn = document.getElementById(`opt-btn-${idx}`);
                if (!btn) return;
                btn.hidden = true;
                btn.disabled = true;
                btn.classList.add('hidden');
                btn.style.setProperty('display', 'none', 'important');
                btn.setAttribute('aria-hidden', 'true');
                btn.tabIndex = -1;
            });
            this.persistAppState?.();
            this.showToast(this.language === 'en'
                ? `✂️ 50:50: ${hiddenCount} incorrect answer${hiddenCount === 1 ? '' : 's'} removed!`
                : `✂️ 50:50: Αφαιρέθηκε/Αφαιρέθηκαν ${hiddenCount} λανθασμένη/ες απάντηση/εις!`, 'info');
        },

        useLifelineHint() {
            if (this.hasAnsweredCurrent || this.lifelines.hint) return;
            this.lifelines.hint = true;
            this.sound.playLifeline();
            document.getElementById('lifeline-hint').disabled = true;
        
            const q = this.activeQuestions[this.currentQuestionIdx];
            const displayQ = this.getLocalizedQuestion ? this.getLocalizedQuestion(q) : q;
            const bookName = (displayQ.reference || q.reference || '').replace(/\s+\d+.*$/, '').trim() || (this.language === 'en' ? 'the Bible' : 'Αγία Γραφή');
            const banner = document.getElementById('game-hint-banner');
            const text = document.getElementById('game-hint-text');
            if (text) text.textContent = this.language === 'en' ? `Scripture hint: Look in the book of “${bookName}”` : `Υπόδειξη Γραφής: Ανατρέξτε στο βιβλίο «${bookName}»`;
            if (banner) banner.classList.remove('hidden');
        },

        useLifelineSwap() {
            if (this.hasAnsweredCurrent || this.lifelines.swap || this.unusedQuestionPool.length === 0) return;
            this.lifelines.swap = true;
            this.sound.playLifeline();
            const replacement = this.unusedQuestionPool.shift();
            this.activeQuestions[this.currentQuestionIdx] = replacement;
            this.showToast('⏩ Η ερώτηση αντικαταστάθηκε με νέα!', 'info');
            this.renderCurrentQuestion();
        },

        submitAnswer(selectedIdx) {
            if (this.hasAnsweredCurrent) return;
            selectedIdx = Number.isInteger(selectedIdx) ? selectedIdx : -1;
            this.hasAnsweredCurrent = true;
            this.lastAnswerIdx = selectedIdx;
            this.stopTimer();
        
            const q = this.activeQuestions[this.currentQuestionIdx];
            const displayQ = this.getLocalizedQuestion ? this.getLocalizedQuestion(q) : q;
            const displayOptions = displayQ.options || q.options;
            const correctIdx = Number(q.correct);
            const isCorrect = selectedIdx === correctIdx;
            const player = this.getCurrentActivePlayer();
            const answerLog = {
                questionId: String(q.id ?? this.currentQuestionIdx).slice(0, 80),
                question: String(displayQ.question || q.question || '').slice(0, 500),
                options: Array.isArray(displayOptions) ? displayOptions.slice(0, 4).map(x => String(x || '').slice(0, 180)) : [],
                selectedIdx: Number.isInteger(selectedIdx) ? selectedIdx : -1,
                correctIdx,
                selectedAnswer: selectedIdx >= 0 ? String(displayOptions?.[selectedIdx] || '') : (this.language === 'en' ? 'Not answered (time expired)' : 'Δεν απαντήθηκε (έληξε ο χρόνος)'),
                correctAnswer: String(displayOptions?.[correctIdx] || ''),
                reference: String(displayQ.reference || q.reference || '').slice(0, 100),
                explanation: String(displayQ.explanation || q.explanation || '').slice(0, 500),
                category: String(displayQ.category || q.category || '').slice(0, 100),
                difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
                isCorrect
            };
            if (!this.resultAnswerLogs || typeof this.resultAnswerLogs !== 'object') this.resultAnswerLogs = {};
            const resultPlayerId = String(player?.id || (this.mode === 'solo' ? 'solo' : this.mode === 'online' ? this.online?.myId : 'local-player'));
            if (!Array.isArray(this.resultAnswerLogs[resultPlayerId])) this.resultAnswerLogs[resultPlayerId] = [];
            this.resultAnswerLogs[resultPlayerId].push(answerLog);
            if (['solo', 'online'].includes(this.mode)) this.studyAnswers.push(answerLog);
            const diffMult = (this.difficultyMeta[q.difficulty]?.mult) || 1.0;
        
            let pointsEarned = 0;
            let survivalBoost = 1;
            if (isCorrect) {
                const speedBonus = this.timeLimit > 0 ? Math.round((this.timeLeft / this.timeLimit) * 50) : 25;
                const newStreak = (player ? player.streak : 0) + 1;
                const streakBonus = newStreak >= 2 ? 25 : 0;
                survivalBoost = this.gameMode === 'survival' ? Math.min(2.5, 1 + Math.floor(newStreak / 3) * 0.25) : 1;
                pointsEarned = Math.round((100 + speedBonus + streakBonus) * diffMult * survivalBoost);
        
                if (player) {
                    player.score += pointsEarned;
                    player.streak = newStreak;
                    player.correct += 1;
                }
                this.sessionBestStreak = Math.max(Number(this.sessionBestStreak) || 0, newStreak);
                this.sound.playCorrect(player ? player.streak : 1);
            } else {
                if (player) player.streak = 0;
                if (this.gameMode === 'survival' && this.mode === 'solo') {
                    this.survivalLives = Math.max(0, this.survivalLives - 1);
                    this.survivalWrongAnswers += 1;
                }
                this.sound.playWrong();
            }
            this.renderSurvivalHud();
        
            if (this.mode === 'online' && player) {
                player.answeredQIdx = this.currentQuestionIdx;
                player.lastSeen = Date.now();
                this.online.playersMap.set(player.id, player);
            }
        
            // Χρωματισμός κουμπιών με inline styles, ώστε να μην εξαρτάται από παλιά browser cache.
            for (let i = 0; i < 4; i++) {
                const btn = document.getElementById(`opt-btn-${i}`);
                if (!btn) continue;
                const state = i === correctIdx ? 'correct' : (i === selectedIdx && !isCorrect ? 'wrong' : 'muted');
                setBibleQuizAnswerButtonState(btn, state);
            }
        
            this.renderScoreboardStrip();
        
            // Πλαίσιο Επεξήγησης
            const fbBox = document.getElementById('game-feedback-box');
            const fbIcon = document.getElementById('game-feedback-icon');
            const fbTitle = document.getElementById('game-feedback-title');
            const fbRef = document.getElementById('game-feedback-ref');
            const fbExp = document.getElementById('game-feedback-explanation');
        
            fbBox.classList.remove('hidden', 'border-emerald-300', 'bg-emerald-50/70', 'border-rose-300', 'bg-rose-50/70');
            if (isCorrect) {
                fbBox.classList.add('border-emerald-300', 'bg-emerald-50/70');
                fbIcon.textContent = '🎉';
                fbTitle.textContent = this.language === 'en' ? `Correct! +${pointsEarned} points` : `Σωστά! +${pointsEarned} πόντοι`;
                fbTitle.className = 'font-extrabold text-base sm:text-lg text-emerald-800';
            } else {
                fbBox.classList.add('border-rose-300', 'bg-rose-50/70');
                fbIcon.textContent = selectedIdx === -1 ? '⏰' : '📖';
                fbTitle.textContent = this.language === 'en' ? (selectedIdx === -1 ? 'Time is up!' : 'Not quite — see the Scriptures:') : (selectedIdx === -1 ? 'Έληξε ο χρόνος!' : 'Όχι ακριβώς — Δείτε τη Γραφή:');
                fbTitle.className = 'font-extrabold text-base sm:text-lg text-rose-800';
            }
        
            fbRef.textContent = `📖 ${displayQ.reference || q.reference}`;
            fbExp.textContent = displayQ.explanation || (this.language === 'en' ? `The correct answer is: ${displayOptions[correctIdx]}.` : `Η σωστή απάντηση είναι: ${q.options[correctIdx]}.`);
            if (this.gameMode === 'survival' && this.mode === 'solo') {
                if (isCorrect) {
                    fbTitle.textContent = this.language === 'en'
                        ? `Correct! +${pointsEarned} points · x${survivalBoost.toFixed(2)} combo`
                        : `Σωστά! +${pointsEarned} πόντοι · μπόνους x${survivalBoost.toFixed(2)}`;
                } else {
                    fbTitle.textContent = this.survivalLives > 0
                        ? (this.language === 'en' ? `A life is gone. ${this.survivalLives} left!` : `Έχασες μία ζωή. Απομένουν ${this.survivalLives}!`)
                        : (this.language === 'en' ? '💔 Run over — all lives used!' : '💔 Τέλος! Εξαντλήθηκαν οι ζωές σου!');
                }
            }
        
            const nextBtn = document.getElementById('btn-next-question');
            const waitStatus = document.getElementById('game-online-wait-status');
            this.persistAppState();
        
            if (this.mode === 'online') {
                nextBtn.classList.add('hidden');
                waitStatus.classList.remove('hidden');
                waitStatus.textContent = this.language === 'en' ? '⏳ Your answer has been recorded. Waiting for the other players to finish...' : '⏳ Η απάντησή σας καταχωρίστηκε. Περιμένουμε να ολοκληρώσουν και οι υπόλοιποι παίκτες...';
                // The answer event is the authoritative acknowledgement. The server
                // persists the answer marker and score atomically before advancing.
                this.broadcastRoomEvent({ type: 'PLAYER_ANSWERED', player: player, answerSummary: { question: answerLog.question, reference: answerLog.reference, selectedAnswer: answerLog.selectedAnswer, correctAnswer: answerLog.correctAnswer, isCorrect: answerLog.isCorrect } }).then(accepted => {
                    if (accepted) this.maybeAdvanceOnlineQuestion();
                });
            } else {
                waitStatus.classList.add('hidden');
                nextBtn.classList.remove('hidden');
                nextBtn.textContent = this.gameMode === 'survival' && this.survivalLives <= 0
                    ? (this.language === 'en' ? '🏁 View survival results' : '🏁 Δείτε τα αποτελέσματα')
                    : (this.currentQuestionIdx + 1 >= this.activeQuestions.length
                        ? (this.language === 'en' ? '🏆 View Results →' : '🏆 Δείτε τα Αποτελέσματα →')
                        : (this.language === 'en' ? 'Next Question →' : 'Επόμενη Ερώτηση →'));
            }
        },

        maybeAdvanceOnlineQuestion() {
            if (this.mode !== 'online' || !this.online.isHost || this.online.status !== 'playing' || this.online.audioBreakActive || this.online.audioBreakStarting || this.online.advancing || this.online.advanceRequestInFlight) return;
            const players = this.getOnlineActivePlayersArray();
            if (!players.length) return;
            // Wait for every recently connected player; stale roster entries are ignored.
            if (players.some(p => Number(p.answeredQIdx ?? -1) < this.currentQuestionIdx)) return;
            this.online.advancing = true;
            // The server validates every active player's answer before accepting the next step.
            this.nextQuestion();
        },

        async nextQuestion() {
            if (this.gameMode === 'survival' && this.mode === 'solo' && this.survivalLives <= 0) {
                this.finishGame();
                return;
            }
            if (this.mode === 'online') {
                if (!this.online.isHost || this.online.advanceRequestInFlight) return;
                // Match the server's 60-second presence window to avoid stale roster entries
                // blocking the next question indefinitely.
                const players = this.getOnlineActivePlayersArray();
                if (!players.length || players.some(p => Number(p.answeredQIdx ?? -1) < this.currentQuestionIdx)) {
                    this.online.advancing = false;
                    return;
                }
        
                this.online.advanceRequestInFlight = true;
                this.online.advancing = true;
                const nextIdx = this.currentQuestionIdx + 1;
                const playersList = this.getOnlineActivePlayersArray();
                let movedToNextQuestion = false;
                try {
                    if (nextIdx >= this.activeQuestions.length) {
                        // Ask the server first. Do not finish unless it confirms everyone is done.
                        const accepted = await this.broadcastRoomEvent({ type: 'FINISH_GAME', players: playersList });
                        if (!accepted) {
                            this.showOnlineFinishRecovery();
                            return;
                        }
                        // FINISH_GAME atomically marks the room finished on the server.
                        this.currentQuestionIdx = nextIdx;
                        this.online.status = 'finished';
                        this.refreshOnlineAudioStartButton?.();
                        if (this.online.gameType === 'audio' && this.audioQuizState?.online) this.completeAudioQuiz();
                        else this.finishGame();
                        return;
                    }
        
                    // The server rejects the move if any active player has not answered this question.
                    const accepted = await this.broadcastRoomEvent({
                        type: 'NEXT_QUESTION',
                        qIdx: nextIdx,
                        players: playersList
                    });
                    if (!accepted) return;
        
                    // NEXT_QUESTION atomically advances the authoritative room index on the server.
                    // Do not write a second, separate room-state update here.
                    this.currentQuestionIdx = nextIdx;
                    movedToNextQuestion = true;
                    if (this.online.gameType === 'audio') this.advanceOnlineAudioQuestion(nextIdx);
                    else this.renderCurrentQuestion();
                } catch (error) {
                    this.showToast(error.message || 'Δεν συγχρονίστηκε η επόμενη ερώτηση. Δοκιμάστε ξανά.', 'warning');
                } finally {
                    this.online.advanceRequestInFlight = false;
                    this.online.advancing = false;
                    if (movedToNextQuestion && this.online.status === 'playing') this.maybeAdvanceOnlineQuestion();
                }
                return;
            }
        
            this.sound.playClick();
            this.currentQuestionIdx += 1;
            if (this.mode === 'local') {
                this.currentTurnPlayerIdx = (this.currentTurnPlayerIdx + 1) % this.localPlayers.length;
            }
        
            if (this.currentQuestionIdx >= this.activeQuestions.length) {
                this.finishGame();
            } else {
                this.renderCurrentQuestion();
            }
        },

        getResultQuestionTotal(player = null) {
            const playerId = String(player?.id || (this.mode === 'solo' ? 'solo' : ''));
            const logs = playerId && Array.isArray(this.resultAnswerLogs?.[playerId])
                ? this.resultAnswerLogs[playerId]
                : [];
            if (logs.length) return logs.length;
            const serverTotal = Number(player?.totalAnswered) || 0;
            if (serverTotal > 0) return serverTotal;
            const audioUsed = this.mode === 'online'
                ? !!this.online?.audioBreakUsed
                : this.mode === 'local' ? !!this.localAudioBreakUsed : !!this.soloAudioBreakUsed;
            return Math.max(1, (this.activeQuestions?.length || 0) + (audioUsed ? 1 : 0));
        },

        showOnlineFinishRecovery() {
            const status = document.getElementById('game-online-wait-status');
            if (!status || !this.online?.isHost) return;
            status.classList.remove('hidden');
            status.replaceChildren();
            const message = document.createElement('span');
            message.textContent = 'Η τελευταία απάντηση καταχωρίστηκε, αλλά ο server δεν επιβεβαίωσε ακόμη την ολοκλήρωση.';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'mt-2 inline-flex items-center rounded-xl bg-jw-navy px-4 py-2 text-xs font-extrabold text-white';
            button.textContent = '↻ Προσπάθησε ξανά να ολοκληρώσεις';
            button.addEventListener('click', async () => {
                if (!this.online?.isHost || this.online.status !== 'playing') return;
                button.disabled = true;
                button.textContent = '⏳ Γίνεται προσπάθεια…';
                this.online.advanceRequestInFlight = false;
                this.online.advancing = false;
                await this.nextQuestion();
                if (this.online?.status === 'playing' && button.isConnected) {
                    button.disabled = false;
                    button.textContent = '↻ Προσπάθησε ξανά να ολοκληρώσεις';
                }
            });
            status.append(message, document.createElement('br'), button);
        },

        finishGame(options = {}) {
            // Firebase may deliver FINISH_GAME more than once (event + room state).
            // Render results and play end effects only once per game.
            if (this.online && this.mode === 'online') {
                if (this.online.finishHandled) return;
                this.online.finishHandled = true;
                this.online.status = 'finished';
                this.refreshOnlineAudioStartButton?.();
            }
            this.stopTimer();
            if (!options.restore) {
                this.sound.playFinish();
                this.confetti.launch();
                this.gamesPlayed += 1;
            }
            if (['solo', 'online'].includes(this.studyMode) && !this.studySaved) this.savePersonalStudyMatch();
        
            let ranking = [];
            if (this.mode === 'solo') {
                ranking = [this.soloPlayer];
                if (this.soloPlayer.score > this.soloRecord) {
                    this.soloRecord = this.soloPlayer.score;
                }
            } else if (this.mode === 'local') {
                ranking = [...this.localPlayers].sort((a, b) => b.score - a.score);
            } else if (this.mode === 'online') {
                ranking = this.getOnlinePlayersArray().sort((a, b) => b.score - a.score);
            }
            if (!options.restore) this.recordGamificationResult(ranking);
        
            const podiumEl = document.getElementById('results-podium');
            const submitBox = document.getElementById('results-leaderboard-submit-box');
            const medals = ['🥇', '🥈', '🥉'];
        
            if (this.mode === 'solo') {
                const p = ranking[0];
                const totalQ = this.gameMode === 'survival'
                    ? Math.max(1, (Number(p.correct) || 0) + (Number(this.survivalWrongAnswers) || 0))
                    : this.getResultQuestionTotal(p);
                const accuracy = totalQ > 0 ? Math.round((p.correct / totalQ) * 100) : 0;
                document.getElementById('results-title').textContent = this.gameMode === 'survival'
                    ? (this.survivalLives > 0 ? '🏆 Ολοκλήρωσες την Επιβίωση!' : '💔 Τέλος Παιχνιδιού!')
                    : (accuracy >= 70 ? 'Εξαιρετική Επίδοση!' : 'Πολύ Καλή Προσπάθεια!');
                document.getElementById('results-subtitle').textContent = this.gameMode === 'survival'
                    ? `Απάντησες ${p.correct}/${totalQ} σωστά • ${p.score} πόντοι • Σερί-ρεκόρ ${this.sessionBestStreak}`
                    : `Συγκεντρώσατε ${p.score} πόντους (${p.correct}/${totalQ} σωστές απαντήσεις)`;
        
                if (submitBox && p.score > 0) {
                    submitBox.classList.remove('hidden');
                    const btn = document.getElementById('btn-submit-global-score');
                    if (btn) { btn.disabled = false; btn.textContent = '🏆 Δημοσίευση Σκορ'; }
                } else if (submitBox) {
                    submitBox.classList.add('hidden');
                }
        
                const guidance = getBibleQuizPerformanceQuoteForPlayer(p.correct, totalQ);
                podiumEl.innerHTML = `
                    <div class="p-5 rounded-3xl bg-jw-goldLight border-2 border-jw-gold/40 flex items-center justify-between">
                        <div class="flex items-center gap-3.5">
                            <span class="text-4xl">🎯</span>
                            <div>
                                <div class="font-black text-lg text-jw-navy">Τελική Βαθμολογία</div>
                                <div class="text-xs font-bold text-amber-800">Ακρίβεια: ${accuracy}% • Δυσκολία: ${(this.difficultyMeta[this.selectedDifficulty]?.short) || 'Όλα'}</div>
                                <div class="mt-2 text-xs font-semibold text-amber-900">${guidance.quote}</div>
                            </div>
                        </div>
                        <div class="text-2xl sm:text-3xl font-black text-jw-navy">${p.score} π.</div>
                    </div>
                `;
            } else {
                const myOnlinePlayer = this.mode === 'online'
                    ? (this.online.playersMap?.get(this.online.myId) || ranking.find(p => p.id === this.online.myId))
                    : null;
                if (submitBox && myOnlinePlayer && myOnlinePlayer.score > 0) {
                    submitBox.classList.remove('hidden');
                    const nameInput = document.getElementById('results-global-name');
                    if (nameInput) nameInput.value = myOnlinePlayer.name || '';
                    const btn = document.getElementById('btn-submit-global-score');
                    if (btn) { btn.disabled = false; btn.textContent = '🏆 Δημοσίευση Σκορ Online'; }
                } else if (submitBox) {
                    submitBox.classList.add('hidden');
                }
                const winner = ranking[0];
                document.getElementById('results-title').textContent = this.mode === 'online'
                    ? 'Ολοκληρώθηκε ο online αγώνας!'
                    : `Νικητής: ${winner ? winner.name : ''}!`;
                document.getElementById('results-subtitle').textContent = this.mode === 'online'
                    ? 'Δημοσιεύστε το προσωπικό σας σκορ στο Παγκόσμιο Leaderboard.'
                    : 'Τελική κατάταξη όλων των παικτών / ομάδων';
                podiumEl.innerHTML = ranking.map((p, idx) => `
                    <div class="p-4 rounded-2xl border-2 flex items-center justify-between gap-3 ${idx === 0 ? 'bg-jw-goldLight border-jw-gold/50' : 'bg-slate-50 border-slate-200'}">
                        <div class="flex items-center gap-3">
                            <span class="text-2xl font-black w-8 text-center">${medals[idx] || `#${idx + 1}`}</span>
                            <span class="text-2xl">${p.avatar}</span>
                            <div>
                                <div class="font-extrabold text-jw-navy text-sm sm:text-base">${p.name}</div>
                                <div class="text-xs text-jw-muted">${p.correct}/${this.getResultQuestionTotal(p)} σωστές απαντήσεις</div>
        <div class="text-xs font-semibold text-amber-700 mt-1">${getBibleQuizPerformanceQuoteForPlayer(p.correct, this.activeQuestions.length).quote}</div>
                            </div>
                        </div>
                        <div class="text-lg sm:text-xl font-black text-jw-navy">${p.score} π.</div>
                    </div>
                `).join('');
            }
        
            // Συνοπτικά στατιστικά
            const statsGrid = document.getElementById('results-stats-grid');
            const me = this.getCurrentActivePlayer() || ranking[0];
        		
            const totalQ = this.gameMode === 'survival' && this.mode === 'solo'
                ? Math.max(1, (Number(this.soloPlayer?.correct) || 0) + (Number(this.survivalWrongAnswers) || 0))
                : this.getResultQuestionTotal(me);
            statsGrid.innerHTML = `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-bold text-jw-muted">ΕΡΩΤΗΣΕΙΣ</div>
                    <div class="text-lg font-black text-jw-navy">${totalQ}</div>
                </div>
                <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div class="text-[11px] font-bold text-emerald-800">ΣΩΣΤΕΣ</div>
                    <div class="text-lg font-black text-emerald-700">${me ? me.correct : 0}</div>
                </div>
                <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                    <div class="text-[11px] font-bold text-amber-800">ΠΟΝΤΟΙ</div>
                    <div class="text-lg font-black text-amber-700">${me ? me.score : 0}</div>
                </div>
                <div class="p-3 rounded-2xl bg-jw-light border border-jw-blue/20">
                    <div class="text-[11px] font-bold text-jw-blue">ΕΠΙΠΕΔΟ</div>
                    <div class="text-sm font-black text-jw-navy">${(this.difficultyMeta[this.selectedDifficulty]?.short) || 'Όλα'}</div>
                </div>
            `;
            this.showView('results');
            if (!options.restore) this.generateAiPlayerFeedback?.(ranking);
        },

        async generateAiPlayerFeedback(ranking) {
            const host = document.getElementById('results-ai-feedback');
            if (!host) return;
            host.innerHTML = '<div class="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">✨ Η AI ετοιμάζει ένα προσωπικό σχόλιο για κάθε παίκτη…</div>';
            try {
                const bridge = window.__JW_CLOUD_BRIDGE__;
                if (!bridge) throw new Error('Δεν φορτώθηκε η σύνδεση Firebase.');
                if (!bridge.enabled && !(await bridge.init())) throw new Error('Δεν υπάρχει σύνδεση Firebase.');
                const health = await bridge.getAiStudyHealth();
                if (!health.firebaseAdminConfigured) throw new Error('Λείπει ή δεν έχει έγκυρη μορφή JSON η μεταβλητή FIREBASE_SERVICE_ACCOUNT στο Vercel Preview.');
                if (!health.nvidiaApiKeyConfigured) throw new Error('Λείπει το NVIDIA_API_KEY στο Vercel Preview.');
                if (health.environment === 'production' && !health.productionAiAllowed) throw new Error('Η AI λειτουργία είναι σε δοκιμαστικό Preview, όχι στη δημόσια Production έκδοση.');

                const players = (Array.isArray(ranking) ? ranking : []).slice(0, 8).map((player, index) => {
                    const playerId = String(player?.id || (this.mode === 'solo' ? 'solo' : `player-${index + 1}`));
                    const logs = Array.isArray(this.resultAnswerLogs?.[playerId]) ? this.resultAnswerLogs[playerId] : [];
                    const total = logs.length || Number(player?.totalAnswered) || (this.activeQuestions?.length || 0) + ((this.mode === 'online' ? this.online?.audioBreakUsed : (this.soloAudioBreakUsed || this.localAudioBreakUsed)) ? 1 : 0);
                    const correct = logs.length ? logs.filter(item => item.isCorrect).length : Math.max(0, Number(player?.correct) || 0);
                    const localMistakes = logs.filter(item => !item.isCorrect).slice(-3).map(item => ({
                        reference: item.reference,
                        question: item.question,
                        selectedAnswer: item.selectedAnswer,
                        correctAnswer: item.correctAnswer
                    }));
                    const mistakes = localMistakes.length ? localMistakes : (Array.isArray(player?.recentMistakes) ? player.recentMistakes.slice(-3) : []);
                    return {
                        playerId,
                        name: player?.name || `Παίκτης ${index + 1}`,
                        correct,
                        total: Math.max(1, total),
                        score: Number(player?.score) || 0,
                        streak: Number(player?.streak) || 0,
                        mistakes
                    };
                });
                const result = await bridge.askAiStudy({ action: 'game-feedback', players });
                const feedback = new Map((Array.isArray(result?.feedback) ? result.feedback : []).map(item => [String(item.playerId), String(item.message || '')]));
                host.replaceChildren();
                const heading = document.createElement('h3');
                heading.className = 'font-extrabold text-jw-navy text-base';
                heading.textContent = '✨ Μήνυμα της AI για κάθε παίκτη';
                host.appendChild(heading);
                players.forEach((player, index) => {
                    const card = document.createElement('article');
                    card.className = 'rounded-2xl border border-violet-200 bg-violet-50/70 p-4 space-y-1';
                    const title = document.createElement('div');
                    title.className = 'font-extrabold text-jw-navy text-sm';
                    title.textContent = `${player.name} · ${player.correct}/${player.total} σωστές`;
                    const message = document.createElement('p');
                    message.className = 'text-sm leading-relaxed text-violet-950';
                    message.textContent = feedback.get(player.playerId) || 'Καλή προσπάθεια! Κάθε ερώτηση είναι μια ευκαιρία για λίγη ακόμη γνώση.';
                    card.append(title, message);
                    host.appendChild(card);
                });
            } catch (error) {
                host.innerHTML = '';
                const message = document.createElement('p');
                message.className = 'text-xs text-rose-800';
                message.textContent = `Δεν δημιουργήθηκαν τα AI σχόλια: ${error?.message || 'Άγνωστο σφάλμα.'}`;
                const retry = document.createElement('button');
                retry.type = 'button';
                retry.className = 'mt-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-extrabold text-white';
                retry.textContent = 'Δοκιμή ξανά';
                retry.addEventListener('click', () => this.generateAiPlayerFeedback?.(ranking));
                host.append(message, retry);
            }
        },

        async submitSoloScoreToLeaderboard() {
            this.sound.playClick();
            const onlinePlayer = this.mode === 'online'
                ? (this.online.playersMap?.get(this.online.myId) || this.getOnlinePlayersArray().find(p => p.id === this.online.myId))
                : null;
            const player = this.mode === 'online' ? onlinePlayer : this.soloPlayer;
            if (!player || player.score <= 0) {
                this.showToast('Δεν υπάρχει έγκυρο σκορ για δημοσίευση.', 'warning');
                return;
            }
            const input = document.getElementById('results-global-name');
            const name = (input?.value || player.name || '').trim() || 'Ανώνυμος Μελετητής';
            const totalQ = this.gameMode === 'survival' && this.mode === 'solo'
                ? Math.max(1, (Number(player.correct) || 0) + (Number(this.survivalWrongAnswers) || 0))
                : this.getResultQuestionTotal(player);
            const now = Date.now();
            const entry = {
                id: 'run_' + String(this.online.myId || 'player').replace(/[^a-zA-Z0-9_-]/g, '') + '_' + now,
                name,
                avatar: player.avatar || this.online.myAvatar || '🎯',
                score: player.score,
                correct: player.correct,
                totalQuestions: totalQ,
                accuracy: Math.round((player.correct / totalQ) * 100),
                difficulty: ['easy', 'medium', 'hard', 'all'].includes(this.selectedDifficulty) ? this.selectedDifficulty : 'all',
                mode: this.mode === 'online' ? 'online' : (this.gameMode === 'survival' ? 'survival' : 'solo'),
                ts: now
            };
        
            const btn = document.getElementById('btn-submit-global-score');
            if (btn) { btn.disabled = true; btn.textContent = '⏳ Αποθήκευση...'; }
            let cloudSaved = false;
            try {
                cloudSaved = await this.publishLeaderboardEntry(entry);
                if (!cloudSaved) throw new Error('Ο server δεν επιβεβαίωσε την αποθήκευση.');
            } catch (error) {
                if (btn) { btn.disabled = false; btn.textContent = this.mode === 'online' ? '🏆 Δημοσίευση Σκορ Online' : '🏆 Δημοσίευση Σκορ'; }
                this.showToast(error.message || 'Δεν αποθηκεύτηκε το σκορ.', 'warning');
                return;
            }
        
            if (btn) {
                btn.disabled = true;
                btn.textContent = '✅ Αποθηκεύτηκε!';
            }
            this.showToast('🏆 Το σκορ αποθηκεύτηκε στο Παγκόσμιο Leaderboard!', 'success');
            this.refreshLeaderboard(true);
        },

        async playAgainSameSettings() {
            this.sound.playClick();
            if (this.mode === 'online') {
                await this.rematchOnlineRoom();
            } else if (this.gameMode === 'survival' && this.mode === 'solo') {
                this.startSurvivalMode();
            } else {
                this.startLocalOrSoloGame();
            }
        },

        async rematchOnlineRoom() {
            if (!this.online.roomCode) {
                this.showToast('Το δωμάτιο δεν είναι πλέον συνδεδεμένο.', 'warning');
                return;
            }
            if (!this.online.isHost) {
                this.showToast('Περιμένετε τον δημιουργό του δωματίου να ξεκινήσει τον επόμενο αγώνα. Παραμένετε συνδεδεμένοι.', 'info');
                return;
            }
            if (!window.__JW_CLOUD_BRIDGE__?.enabled) {
                this.showToast('Δεν υπάρχει σύνδεση με το Firebase. Δεν έγινε επανεκκίνηση του δωματίου.', 'warning');
                return;
            }
            try {
                const result = await window.__JW_CLOUD_BRIDGE__.rematchRoom(this.online.roomCode);
                this.online.round = Number(result.round) || (this.online.round + 1);
                this.online.status = 'lobby';
                this.online.finishHandled = false;
                this.online.startedMatchKey = null;
                this.online.failedMatchKey = null;
                this.online.countdownKey = null;
                this.online.countdownUntil = 0;
                this.online.playersMap.forEach(p => {
                    p.score = 0; p.streak = 0; p.correct = 0; p.answeredQIdx = -1;
                });
                this.activeQuestions = [];
                this.currentQuestionIdx = 0;
                this.studyAnswers = [];
                this.studyMatchId = null;
                this.studyMode = null;
                this.studySaveStarted = false;
                this.studySaved = false;
                this.studySavePromise = null;
                this.hasAnsweredCurrent = false;
                this.lastAnswerIdx = null;
                this.showView('online-lobby');
                this.renderOnlinePlayersList();
                this.persistAppState();
                this.showToast('🔄 Νέος γύρος! Οι παίκτες παραμένουν στο ίδιο δωμάτιο.', 'success');
            } catch (error) {
                this.showToast(error.message || 'Δεν ήταν δυνατή η επανεκκίνηση του online δωματίου.', 'warning');
            }
        }
    });
})();

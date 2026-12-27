// Bible Quiz — integrated "Who am I? / Who are we?" audio round.
(function registerBibleQuizAudioRound() {
    'use strict';
    if (!window.BibleQuizApp) throw new Error('BibleQuizApp core must load before the audio-round module.');

    const QUESTION_TIME_SECONDS = 25;
    const AUDIO_ASSET_VERSION = '1.8.2';
    const AUDIO_BREAK_CORRECT_POINTS = 50;
    const STANDALONE_AUDIO_CORRECT_POINTS = 10;

    function shuffled(items) {
        const result = items.slice();
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function getFourAudioChoices(question) {
        const source = Array.isArray(window.BIBLE_QUIZ_AUDIO_QUESTIONS) ? window.BIBLE_QUIZ_AUDIO_QUESTIONS : [];
        const answerEl = String(question?.answerEl || '').trim();
        const answerEn = String(question?.answerEn || answerEl).trim();
        const pairs = [];
        const add = (el, en, correct = false) => {
            const greek = String(el || '').trim();
            const english = String(en || greek).trim();
            if (!greek || pairs.some(item => item.el.toLocaleLowerCase() === greek.toLocaleLowerCase())) return;
            pairs.push({ el: greek, en: english, correct: !!correct || greek === answerEl });
        };
        const providedEl = Array.isArray(question?.optionsEl) ? question.optionsEl : [];
        const providedEn = Array.isArray(question?.optionsEn) ? question.optionsEn : [];
        add(answerEl, answerEn, true);
        providedEl.forEach((value, index) => add(value, providedEn[index] || value, String(value).trim() === answerEl));
        // If a future audio entry is missing distractors, complete its choices
        // from the existing Bible-person/group answer bank rather than render one choice.
        if (pairs.length < 4) {
            source.forEach(item => add(item.answerEl, item.answerEn));
        }
        if (pairs.length < 4) {
            [
                ['Αβραάμ', 'Abraham'], ['Μωυσής', 'Moses'], ['Δαβίδ', 'David'],
                ['Σαμουήλ', 'Samuel'], ['Ηλίας', 'Elijah'], ['Ελισαιέ', 'Elisha'],
                ['Ιωσήφ', 'Joseph'], ['Ιωνάς', 'Jonah'], ['Μαρία', 'Mary'],
                ['Μάρθα', 'Martha'], ['Παύλος', 'Paul'], ['Τιμόθεος', 'Timothy']
            ].forEach(([el, en]) => add(el, en));
        }
        const correct = pairs.find(item => item.el === answerEl);
        const distractors = shuffled(pairs.filter(item => item.el !== answerEl)).slice(0, 3);
        return shuffled([...(correct ? [correct] : [{ el: answerEl || 'Άγνωστο', en: answerEn || 'Unknown', correct: true }]), ...distractors]);
    }

    // Expose the pure choice builder for validation and runtime use.
    window.BibleQuizApp.prototype.getFourAudioChoices = getFourAudioChoices;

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
            // Audio mini-rounds are started only from an active solo/online game, never from home or the lobby.
            this.refreshInGameAudioBreakControl?.();
        },

        refreshInGameAudioBreakControl() {
            const wrap = document.getElementById('game-audio-break-control');
            const button = document.getElementById('btn-game-audio-break');
            if (!wrap || !button) return;
            const english = this.language === 'en';
            const ready = Array.isArray(window.BIBLE_QUIZ_AUDIO_QUESTIONS) && window.BIBLE_QUIZ_AUDIO_QUESTIONS.length >= 5;
            const inGame = this.currentView === 'game' && Array.isArray(this.activeQuestions) && this.activeQuestions.length > 0;
            const soloVisible = this.mode === 'solo' && inGame && !this.soloAudioBreakRestoreState && !this.soloAudioBreakUsed;
            const localVisible = this.mode === 'local' && inGame && !this.soloAudioBreakRestoreState && !this.localAudioBreakUsed;
            const onlineVisible = this.mode === 'online'
                && this.online?.status === 'playing' && this.online?.gameType === 'classic'
                && inGame && !this.online?.audioBreakActive && !this.online?.audioBreakStarting
                && !this.online?.audioBreakUsed;
            const onlineCanStart = onlineVisible && !!this.online?.isHost;
            const visible = soloVisible || localVisible || onlineVisible;
            const starting = !!this.online?.audioBreakStarting || !!this.soloAudioBreakStarting;
            const onlineAnswered = onlineCanStart && this.getOnlineActivePlayersArray?.().some(player => Number(player.answeredQIdx ?? -1) >= this.currentQuestionIdx);
            wrap.classList.toggle('hidden', !visible);
            button.disabled = !visible || !ready || starting || (onlineVisible && !onlineCanStart) || !!onlineAnswered;
            button.textContent = starting
                ? (english ? '⏳ Starting…' : '⏳ Εκκίνηση…')
                : (english ? '🎧 Audio round' : '🎧 Ηχητικός Γύρος');
            button.title = onlineVisible && !onlineCanStart
                ? (english ? 'Only the room host can start the shared audio round.' : 'Μόνο ο host του δωματίου μπορεί να ξεκινήσει τον κοινό ηχητικό γύρο.')
                : onlineVisible
                    ? (english ? 'The host can start one five-question audio round before anyone answers the current question.' : 'Ο host ξεκινά μία φορά 5 ηχητικές ερωτήσεις πριν απαντήσει κάποιος στην τρέχουσα ερώτηση.')
                    : (english ? 'Play five consecutive audio clues, then continue the same game.' : 'Παίξε 5 συνεχόμενα ηχητικά στοιχεία και μετά συνέχισε το ίδιο παιχνίδι.');
            if (!ready) button.title = english ? 'Audio questions are missing. Refresh the updated app.' : 'Λείπουν τα ηχητικά. Κάνε ανανέωση της ενημερωμένης εφαρμογής.';
            if (onlineAnswered) button.title = english ? 'The audio round must start before any player answers this question.' : 'Ο ηχητικός γύρος πρέπει να ξεκινήσει πριν απαντήσει παίκτης στην τρέχουσα ερώτηση.';
        },

        startInGameAudioBreak() {
            if (this.mode === 'solo') return this.startSoloAudioBreak();
            if (this.mode === 'local') return this.startLocalAudioBreak();
            if (this.mode === 'online') return this.startOnlineAudioBreakAsHost();
        },

        captureSoloAudioBreakState() {
            return {
                mode: this.mode,
                currentTurnPlayerIdx: this.currentTurnPlayerIdx,
                activeQuestions: this.activeQuestions,
                unusedQuestionPool: this.unusedQuestionPool,
                currentQuestionIdx: this.currentQuestionIdx,
                timeLimit: this.timeLimit,
                timeLeft: Number.isFinite(Number(this.timeLeft)) ? Math.max(0, Number(this.timeLeft)) : this.timeLimit,
                hasAnsweredCurrent: !!this.hasAnsweredCurrent,
                lastAnswerIdx: this.lastAnswerIdx,
                lifelines: { ...(this.lifelines || {}) },
                fiftyFiftyHidden: this.fiftyFiftyHidden ? { ...this.fiftyFiftyHidden, indices: [...(this.fiftyFiftyHidden.indices || [])] } : null
            };
        },

        startSoloAudioBreak() {
            if (this.mode !== 'solo' || this.currentView !== 'game' || this.soloAudioBreakRestoreState || this.soloAudioBreakStarting) return;
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length < 5) {
                this.showToast?.(this.language === 'en' ? 'At least five audio recordings are required. Refresh the updated app.' : 'Χρειάζονται τουλάχιστον πέντε ηχητικά αρχεία. Κάνε ανανέωση της εφαρμογής.', 'error');
                return false;
            }
            const selected = shuffled(source).slice(0, 5);
            this.soloAudioBreakUsed = true;
            this.soloAudioBreakRestoreState = this.captureSoloAudioBreakState();
            this.stopTimer();
            this.soloAudioBreakStarting = false;
            this.startAudioQuiz({ questions: selected, midGameBreak: true });
            return true;
        },

        startLocalAudioBreak() {
            if (this.mode !== 'local' || this.currentView !== 'game' || this.soloAudioBreakRestoreState || this.localAudioBreakUsed) return false;
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length < 5) {
                this.showToast?.(this.language === 'en' ? 'At least five audio recordings are required.' : 'Χρειάζονται τουλάχιστον πέντε ηχητικά αρχεία.', 'error');
                return false;
            }
            const selected = shuffled(source).slice(0, 5);
            this.localAudioBreakUsed = true;
            this.soloAudioBreakRestoreState = this.captureSoloAudioBreakState();
            this.stopTimer();
            this.startAudioQuiz({ questions: selected, midGameBreak: true, localPlayerIndex: this.currentTurnPlayerIdx });
            return true;
        },

        restoreSoloAudioBreak(cancelled = false) {
            const saved = this.soloAudioBreakRestoreState;
            const audioState = this.audioQuizState;
            if (!saved || !audioState?.midGameBreak || audioState.online) return false;
            const points = Math.max(0, Number(audioState.score) || 0);
            const correct = Math.max(0, Number(audioState.correctCount) || 0);
            this.stopAudioQuiz();
            this.soloAudioBreakRestoreState = null;
            if (saved.mode !== 'local' && this.soloPlayer) {
                this.soloPlayer.score = (Number(this.soloPlayer.score) || 0) + points;
                this.soloPlayer.correct = (Number(this.soloPlayer.correct) || 0) + correct;
            }
            this.activeQuestions = saved.activeQuestions || [];
            this.currentTurnPlayerIdx = Number.isInteger(saved.currentTurnPlayerIdx) ? saved.currentTurnPlayerIdx : this.currentTurnPlayerIdx;
            this.unusedQuestionPool = saved.unusedQuestionPool || [];
            this.currentQuestionIdx = Number(saved.currentQuestionIdx) || 0;
            this.timeLimit = Number(saved.timeLimit) || 25;
            this.hasAnsweredCurrent = !!saved.hasAnsweredCurrent;
            this.lastAnswerIdx = saved.lastAnswerIdx ?? null;
            this.lifelines = { ...(saved.lifelines || { fifty: false, hint: false, swap: false }) };
            this.fiftyFiftyHidden = saved.fiftyFiftyHidden || null;
            this.timerResumeSeconds = this.hasAnsweredCurrent
                ? null
                : Math.max(1, Math.min(this.timeLimit, Math.ceil(Number(saved.timeLeft) || this.timeLimit)));
            this.showView('game', { keepScroll: true });
            this.renderCurrentQuestion({ restore: true });
            this.renderScoreboardStrip?.();
            this.refreshInGameAudioBreakControl();
            if (!cancelled) {
                const message = this.language === 'en'
                    ? `Audio round complete: ${correct}/5 correct, +${points} points. Your quiz continues.`
                    : `Ο ηχητικός γύρος ολοκληρώθηκε: ${correct}/5 σωστές, +${points} πόντοι. Το κουίζ συνεχίζεται.`;
                this.showToast?.(message, 'success');
            }
            return true;
        },

        captureOnlineAudioBreakState() {
            return {
                activeQuestions: this.activeQuestions,
                unusedQuestionPool: this.unusedQuestionPool,
                currentQuestionIdx: this.currentQuestionIdx,
                timeLimit: this.timeLimit,
                timeLeft: Number.isFinite(Number(this.timeLeft)) ? Math.max(0, Number(this.timeLeft)) : this.timeLimit,
                hasAnsweredCurrent: !!this.hasAnsweredCurrent,
                lastAnswerIdx: this.lastAnswerIdx,
                lifelines: { ...(this.lifelines || {}) },
                fiftyFiftyHidden: this.fiftyFiftyHidden ? { ...this.fiftyFiftyHidden, indices: [...(this.fiftyFiftyHidden.indices || [])] } : null,
                teamsEnabled: !!this.online?.teamsEnabled,
                teamCount: Number(this.online?.teamCount) || 0
            };
        },

        async startOnlineAudioBreakAsHost({ resumeQuestionIdx = null } = {}) {
            if (!this.online?.isHost || this.online.status !== 'playing' || this.online.gameType !== 'classic'
                || this.online.audioBreakActive || this.online.audioBreakStarting || this.mode !== 'online' || this.currentView !== 'game') return false;
            const resumeIdx = Number.isInteger(resumeQuestionIdx) ? resumeQuestionIdx : this.currentQuestionIdx;
            if (!this.activeQuestions.length || resumeIdx !== this.currentQuestionIdx) return false;
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length < 5) {
                this.showToast?.(this.language === 'en' ? 'The 14 audio recordings are not available. Refresh the updated app.' : 'Δεν βρέθηκαν τα 14 ηχητικά αρχεία. Κάνε ανανέωση της ενημερωμένης εφαρμογής.', 'error');
                return false;
            }
            const activePlayers = this.getOnlineActivePlayersArray();
            if (activePlayers.some(player => Number(player.answeredQIdx ?? -1) >= this.currentQuestionIdx)) {
                this.showToast?.(this.language === 'en'
                    ? 'Start the audio round before anyone answers the current question.'
                    : 'Ξεκίνα τον ηχητικό γύρο πριν απαντήσει κάποιος στην τρέχουσα ερώτηση.', 'warning');
                this.refreshInGameAudioBreakControl();
                return false;
            }
            if (!activePlayers.length) {
                this.showToast?.(this.language === 'en' ? 'No active players are connected to this room.' : 'Δεν υπάρχουν ενεργοί παίκτες συνδεδεμένοι στο δωμάτιο.', 'warning');
                return false;
            }
            const selected = shuffled(source).slice(0, 5);
            const breakId = `audio_break_${this.online.round || 1}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const questionIds = selected.map(question => `audio:${question.id}`);

            // Save and pause each device's own classic-question timer. Each player will
            // play the shared clue locally and submit an individual answer and score.
            this.online.audioBreakRestoreState = this.captureOnlineAudioBreakState();
            this.stopTimer();
            this.online.audioBreakStarting = true;
            this.refreshInGameAudioBreakControl();
            const accepted = await this.broadcastRoomEvent({
                type: 'START_AUDIO_BREAK',
                breakId,
                questionIds,
                timeLimit: QUESTION_TIME_SECONDS,
                resumeQuestionIdx: resumeIdx
            });
            this.online.audioBreakStarting = false;
            if (!accepted) {
                this.restoreOnlineAudioBreak();
                this.showToast?.(this.language === 'en' ? 'The audio round could not be started. The regular quiz will continue.' : 'Δεν ήταν δυνατή η έναρξη του ηχητικού γύρου. Το κανονικό κουίζ θα συνεχιστεί.', 'error');
                return false;
            }
            this.startOnlineAudioBreakFromState({
                active: true,
                breakId,
                questionIds,
                currentQuestionIdx: 0,
                timeLimit: QUESTION_TIME_SECONDS,
                scoring: 'individual',
                resumeQuestionIdx: resumeIdx
            });
            return true;
        },

        startOnlineAudioBreakFromState(audioBreak, roomSnapshot = null) {
            if (!audioBreak?.active || !Array.isArray(audioBreak.questionIds) || !audioBreak.questionIds.length) return false;
            const breakId = String(audioBreak.breakId || '');
            if (this.online.audioBreakActive && this.online.audioBreakId === breakId && this.audioQuizState?.midGameBreak) {
                const nextIdx = Number(audioBreak.currentQuestionIdx) || 0;
                if (nextIdx > this.currentQuestionIdx && nextIdx < this.audioQuizState.questions.length) this.advanceOnlineAudioQuestion(nextIdx);
                this.renderAudioQuizOnlineScoreboard?.();
                return true;
            }

            // A late join/reload may not have the classic game in memory yet. Rebuild it from
            // the room snapshot first, then immediately pause it for the audio break.
            if (!this.online.audioBreakRestoreState && roomSnapshot && (!Array.isArray(this.activeQuestions) || !this.activeQuestions.length)) {
                const restored = this.startOnlineGameFromIds(
                    roomSnapshot.questionIds || [],
                    Number(roomSnapshot.timeLimit) || 25,
                    roomSnapshot.difficulty || 'all',
                    Number(roomSnapshot.currentQuestionIdx) || 0,
                    roomSnapshot.category || 'all',
                    { preserveScores: true, preserveStudy: true, restore: true }
                );
                if (!restored) return false;
            }
            if (!this.online.audioBreakRestoreState) this.online.audioBreakRestoreState = this.captureOnlineAudioBreakState();
            this.stopTimer();
            this.online.audioBreakActive = true;
            this.online.audioBreakUsed = true;
            this.online.audioBreakStarting = false;
            this.online.audioBreakId = breakId;
            this.online.audioBreakIndividual = true;
            const ok = this.startOnlineAudioGameFromIds(
                audioBreak.questionIds,
                Number(audioBreak.timeLimit) || QUESTION_TIME_SECONDS,
                Number(audioBreak.currentQuestionIdx) || 0,
                { preserveScores: true, restore: true, midGameBreak: true, breakId, resumeQuestionIdx: Number.isInteger(Number(audioBreak.resumeQuestionIdx)) ? Number(audioBreak.resumeQuestionIdx) : this.currentQuestionIdx }
            );
            if (!ok) {
                this.online.audioBreakActive = false;
                this.online.audioBreakId = null;
                this.restoreOnlineAudioBreak();
                return false;
            }
            const back = document.getElementById('audio-quiz-back');
            back?.classList.add('hidden');
            this.refreshInGameAudioBreakControl();
            return true;
        },

        async maybeAdvanceOnlineAudioBreak() {
            const state = this.audioQuizState;
            if (!this.online?.isHost || !this.online.audioBreakActive || !state?.midGameBreak || this.online.audioBreakAdvanceInFlight) return;
            const active = this.getOnlineActivePlayersArray();
            if (!active.length || active.some(player => Number(player.audioBreakAnsweredQIdx ?? -1) !== state.index)) return;
            this.online.audioBreakAdvanceInFlight = true;
            try {
                if (state.index + 1 < state.questions.length) {
                    const nextIdx = state.index + 1;
                    const accepted = await this.broadcastRoomEvent({ type: 'NEXT_AUDIO_BREAK_QUESTION', breakId: state.breakId, qIdx: nextIdx });
                    if (accepted && this.online.audioBreakActive) this.advanceOnlineAudioQuestion(nextIdx);
                } else {
                    const resumeIdx = Number.isInteger(Number(state.resumeQuestionIdx)) ? Number(state.resumeQuestionIdx) : this.currentQuestionIdx;
                    const accepted = await this.broadcastRoomEvent({ type: 'END_AUDIO_BREAK', breakId: state.breakId, resumeQuestionIdx: resumeIdx });
                    if (accepted) this.restoreOnlineAudioBreak(resumeIdx);
                }
            } finally {
                this.online.audioBreakAdvanceInFlight = false;
            }
        },

        restoreOnlineAudioBreak(resumeQuestionIdx = null) {
            const saved = this.online?.audioBreakRestoreState;
            if (!saved && !this.online?.audioBreakActive && !this.audioQuizState?.midGameBreak) return;
            this.stopAudioQuiz();
            this.online.audioBreakActive = false;
            this.online.audioBreakStarting = false;
            this.online.audioBreakId = null;
            this.online.audioBreakAdvanceInFlight = false;
            this.online.audioBreakIndividual = false;
            this.online.gameType = 'classic';
            this.online.teamsEnabled = !!saved?.teamsEnabled;
            this.online.teamCount = Number(saved?.teamCount) || 0;
            if (saved) {
                this.activeQuestions = saved.activeQuestions || [];
                this.unusedQuestionPool = saved.unusedQuestionPool || [];
                this.currentQuestionIdx = Number(saved.currentQuestionIdx) || 0;
                this.timeLimit = Number(saved.timeLimit) || 25;
                this.hasAnsweredCurrent = !!saved.hasAnsweredCurrent;
                this.lastAnswerIdx = saved.lastAnswerIdx ?? null;
                this.lifelines = { ...(saved.lifelines || { fifty: false, hint: false, swap: false }) };
                this.fiftyFiftyHidden = saved.fiftyFiftyHidden || null;
                const resumeIdx = Number.isInteger(Number(resumeQuestionIdx))
                    ? Math.max(0, Math.min(this.activeQuestions.length - 1, Number(resumeQuestionIdx)))
                    : null;
                if (resumeIdx !== null && resumeIdx > this.currentQuestionIdx) {
                    this.currentQuestionIdx = resumeIdx;
                    this.hasAnsweredCurrent = false;
                    this.lastAnswerIdx = null;
                    this.timerResumeSeconds = null;
                } else {
                    this.timerResumeSeconds = this.hasAnsweredCurrent ? null : Math.max(1, Math.min(this.timeLimit, Math.ceil(Number(saved.timeLeft) || this.timeLimit)));
                }
                this.online.audioBreakRestoreState = null;
                this.showView('game', { keepScroll: true });
                this.renderCurrentQuestion({ restore: resumeIdx === null });
            }
            this.refreshInGameAudioBreakControl();
        },

        startAudioQuiz(options = {}) {
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length < 5) {
                this.showToast?.(
                    this.language === 'en' ? 'The audio questions could not be loaded.' : 'Δεν φορτώθηκαν οι ηχητικές ερωτήσεις.',
                    'error'
                );
                return;
            }

            this.stopAudioQuiz();
            this.audioQuizState = {
                online: false,
                questions: Array.isArray(options.questions) && options.questions.length ? options.questions.slice() : shuffled(source),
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
                fiftyUsed: false,
                midGameBreak: !!options.midGameBreak,
                localTurnPlayerIdx: Number.isInteger(options.localPlayerIndex) ? options.localPlayerIndex : this.currentTurnPlayerIdx,
                resumeQuestionIdx: Number.isInteger(Number(options.resumeQuestionIdx)) ? Number(options.resumeQuestionIdx) : null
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
            if (!options.midGameBreak) this.online.gameType = 'audio';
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
                fiftyUsed: false,
                midGameBreak: !!options.midGameBreak,
                breakId: options.breakId || null,
                resumeQuestionIdx: Number(options.resumeQuestionIdx) || null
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
            if (state.loadTimeout) window.clearTimeout(state.loadTimeout);
            state.loadTimeout = null;
            state.lastAnswerCorrect = false;
            state.selectedOptionIndex = null;
            state.fiftyUsed = false;

            const question = state.questions[state.index];
            state.options = this.getFourAudioChoices(question);

            hide('audio-quiz-round-panel', false);
            hide('audio-quiz-complete-panel', true);
            hide('audio-quiz-feedback', true);
            hide('audio-quiz-next', true);
            hide('audio-quiz-skip-audio', true);
            this.refreshAudioQuizLanguage();
            const localTurn = document.getElementById('audio-quiz-turn-label');
            if (localTurn) {
                const localPlayer = state.midGameBreak && !state.online && this.mode === 'local'
                    ? this.localPlayers?.[state.localTurnPlayerIdx]
                    : null;
                localTurn.classList.toggle('hidden', !localPlayer);
                localTurn.textContent = localPlayer ? `🎮 Παίζει τώρα: ${localPlayer.name}` : '';
            }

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
                audio.preload = 'auto';
                const audioUrl = new URL(`/assets/audio-who/${encodeURIComponent(question.audio)}?v=${AUDIO_ASSET_VERSION}`, window.location.origin);
                audio.src = audioUrl.href;
                audio.volume = 1;
                audio.muted = false;
                const openLink = document.getElementById('audio-quiz-open-link');
                if (openLink) openLink.href = audioUrl.href;
                audio.load();
                state.loadTimeout = window.setTimeout(() => {
                    if (this.audioQuizState !== state || state.audioEnded || state.answered || state.timedOut) return;
                    const play = document.getElementById('audio-quiz-play');
                    if (play) play.disabled = false;
                    hide('audio-quiz-skip-audio', false);
                    setText('audio-quiz-status', byLanguage(this,
                        'Το ηχητικό αργεί να φορτώσει. Πάτησε ξανά αναπαραγωγή ή άνοιξε το αρχείο απευθείας.',
                        'The recording is taking too long to load. Retry playback or open the audio file directly.'
                    ));
                }, 12000);
                audio.onended = () => this.onAudioQuizAudioEnded();
                audio.onplay = () => {
                    hide('audio-quiz-play', true);
                    hide('audio-quiz-skip-audio', true);
                    setText('audio-quiz-status', byLanguage(this, 'Αναπαράγεται το ηχητικό…', 'Playing the recording…'));
                };
                audio.onpause = () => {
                    if (!this.audioQuizState || this.audioQuizState !== state || state.audioEnded || state.answered) return;
                    hide('audio-quiz-play', false);
                };
                audio.onloadedmetadata = () => {
                    if (this.audioQuizState !== state) return;
                    const play = document.getElementById('audio-quiz-play');
                    if (play && !state.audioEnded) play.disabled = false;
                    if (state.loadTimeout) window.clearTimeout(state.loadTimeout);
                    state.loadTimeout = null;
                };
                audio.oncanplay = () => {
                    if (this.audioQuizState !== state) return;
                    const play = document.getElementById('audio-quiz-play');
                    if (play && !state.audioEnded) play.disabled = false;
                    if (state.loadTimeout) window.clearTimeout(state.loadTimeout);
                    state.loadTimeout = null;
                };
                audio.onerror = () => {
                    if (!this.audioQuizState || this.audioQuizState !== state || state.audioEnded) return;
                    const errorCode = audio.error?.code || 0;
                    console.error('Audio clue failed to load', { src: audio.currentSrc, errorCode });
                    setText('audio-quiz-status', byLanguage(
                        this,
                        `Δεν φορτώθηκε το MP3 (κωδικός ${errorCode}). Πάτησε ξανά αναπαραγωγή ή συνέχισε χωρίς ήχο.`,
                        `The MP3 could not be loaded (error ${errorCode}). Try play again or continue without audio.`
                    ));
                    hide('audio-quiz-play', false);
                    hide('audio-quiz-skip-audio', false);
                    const retry = document.getElementById('audio-quiz-play');
                    if (retry) retry.disabled = false;
                    const openLink = document.getElementById('audio-quiz-open-link');
                    if (openLink) openLink.classList.add('font-extrabold', 'text-rose-700');
                };
                hide('audio-quiz-play', false);
                const playButton = document.getElementById('audio-quiz-play');
                if (playButton) playButton.disabled = false;
                if (state.online) {
                    // Each participant starts playback locally; browsers may block autoplay
                    // after the shared room countdown, so the player taps the native control.
                    hide('audio-quiz-skip-audio', false);
                    setText('audio-quiz-status', byLanguage(
                        this,
                        'Πάτησε ▶ στη δική σου συσκευή για να ακούσεις το στοιχείο. Κάθε παίκτης ακούει ξεχωριστά και απαντά ατομικά. Ο χρόνος ξεκινά όταν τελειώσει το ηχητικό.',
                        'Press ▶ on your own device to hear the clue. Each player listens separately and answers individually. Your timer starts when the recording ends.'
                    ));
                } else {
                    const playAttempt = audio.play();
                    if (playAttempt && typeof playAttempt.catch === 'function') {
                        playAttempt.catch(() => {
                            if (!this.audioQuizState || this.audioQuizState !== state || state.audioEnded) return;
                            setText('audio-quiz-status', byLanguage(
                                this,
                                'Η αυτόματη αναπαραγωγή δεν επιτρέπεται από τη συσκευή. Πάτησε το μωβ κουμπί «Αναπαραγωγή ηχητικού».',
                                'This device blocks automatic playback. Tap the purple Play recording button. The timer starts when the recording ends.'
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
            setText('audio-quiz-subtitle', state.midGameBreak
                ? (english ? '5 consecutive audio questions · individual answers' : '5 συνεχόμενες ηχητικές ερωτήσεις · ατομικές απαντήσεις')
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
            setText('audio-quiz-open-link', english ? 'Open the audio file directly' : 'Άνοιγμα ηχητικού αρχείου απευθείας');
            setText('audio-quiz-options-title', english ? 'Choose your answer' : 'Διάλεξε την απάντηση');
            const fiftyButton = document.getElementById('audio-quiz-5050');
            if (fiftyButton) {
                fiftyButton.textContent = english ? '✂️ 50:50' : '✂️ 50:50';
                fiftyButton.disabled = !state.timerStarted || state.answered || state.timedOut || !!state.fiftyUsed;
            }
            setText('audio-quiz-repeat', english ? '↻ Replay audio' : '↻ Επανάληψη ηχητικού');
            setText('audio-quiz-play', english ? '▶ Play recording' : '▶ Αναπαραγωγή ηχητικού');
            setText('audio-quiz-skip-audio', english ? 'Audio unavailable? Start timer' : 'Δεν ακούγεται; Ξεκίνα τον χρόνο');
            const backButton = document.getElementById('audio-quiz-back');
            if (backButton) {
                backButton.classList.toggle('hidden', !!state.midGameBreak);
                if (!state.midGameBreak) backButton.textContent = english ? '← Back to home' : '← Πίσω στην αρχική';
            }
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
                ? (english ? `The whole room has completed all ${state.questions.length} audio questions.` : `Όλο το δωμάτιο ολοκλήρωσε και τις ${state.questions.length} ηχητικές ερωτήσεις.`)
                : (english ? `You have finished all ${state.questions.length} audio questions.` : `Ολοκλήρωσες και τις ${state.questions.length} ηχητικές ερωτήσεις.`);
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
            const answered = active.filter(player => Number(state.midGameBreak ? player.audioBreakAnsweredQIdx : player.answeredQIdx) === this.currentQuestionIdx).length;
            const teamsEnabled = !state.midGameBreak && !!this.online.teamsEnabled;
            const teamCards = teamsEnabled ? ['A', 'B'].map(teamId => {
                const members = players.filter(player => player.teamId === teamId);
                const total = members.reduce((sum, player) => sum + Math.max(0, Number(player.score) || 0), 0);
                const label = this.language === 'en' ? `Team ${teamId}` : `Ομάδα ${teamId}`;
                const memberText = this.language === 'en' ? `${members.length} players` : `${members.length} παίκτες`;
                return `<div class="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5"><div class="flex items-center justify-between gap-2"><b class="text-xs font-black text-violet-950">${label}</b><b class="text-sm tabular-nums text-violet-950">${total} ${this.language === 'en' ? 'pts' : 'π.'}</b></div><div class="mt-1 text-[10px] font-semibold text-violet-800">${memberText}</div></div>`;
            }).join('') : '';
            const playerRows = players.map(player => {
                const done = Number(state.midGameBreak ? player.audioBreakAnsweredQIdx : player.answeredQIdx) === this.currentQuestionIdx;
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
            let hiddenCount = 0;
            hidden.forEach(index => {
                const button = document.querySelector(`#audio-quiz-options button[data-option-index="${index}"]`);
                if (!button) return;
                button.hidden = true;
                button.disabled = true;
                button.classList.add('hidden');
                button.style.setProperty('display', 'none', 'important');
                button.setAttribute('aria-hidden', 'true');
                hiddenCount += 1;
            });
            if (!hiddenCount) {
                this.showToast?.(this.language === 'en' ? 'The answer buttons could not be updated. Try again.' : 'Δεν ήταν δυνατή η απόκρυψη των επιλογών. Δοκίμασε ξανά.', 'warning');
                return;
            }
            state.fiftyUsed = true;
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
                        pointsEarned = state.midGameBreak ? AUDIO_BREAK_CORRECT_POINTS : STANDALONE_AUDIO_CORRECT_POINTS;
                        player.score = (Number(player.score) || 0) + pointsEarned;
                        player.correct = (Number(player.correct) || 0) + 1;
                        player.streak = (Number(player.streak) || 0) + 1;
                        state.correctCount = player.correct;
                    } else {
                        player.streak = 0;
                    }
                    if (state.midGameBreak) player.audioBreakAnsweredQIdx = state.index;
                    else player.answeredQIdx = this.currentQuestionIdx;
                    player.lastSeen = Date.now();
                    this.online.playersMap.set(player.id, player);
                    state.score = Number(player.score) || 0;
                }
            } else if (state.midGameBreak && this.mode === 'local') {
                const player = this.localPlayers?.[state.localTurnPlayerIdx];
                if (player) {
                    if (state.lastAnswerCorrect) {
                        pointsEarned = state.midGameBreak ? AUDIO_BREAK_CORRECT_POINTS : STANDALONE_AUDIO_CORRECT_POINTS;
                        player.score = (Number(player.score) || 0) + pointsEarned;
                        player.correct = (Number(player.correct) || 0) + 1;
                        player.streak = (Number(player.streak) || 0) + 1;
                        state.correctCount += 1;
                        state.score += pointsEarned;
                    } else {
                        player.streak = 0;
                    }
                    if (!this.resultAnswerLogs || typeof this.resultAnswerLogs !== 'object') this.resultAnswerLogs = {};
                    if (!Array.isArray(this.resultAnswerLogs[String(player.id)])) this.resultAnswerLogs[String(player.id)] = [];
                    this.resultAnswerLogs[String(player.id)].push({
                        questionId: `audio:${state.questions[state.index].id}`,
                        question: state.questions[state.index].titleEl || 'Ηχητική ερώτηση',
                        selectedAnswer: selected?.el || 'Δεν απαντήθηκε',
                        correctAnswer: correct?.el || '',
                        reference: '',
                        isCorrect: state.lastAnswerCorrect
                    });
                }
            } else if (state.lastAnswerCorrect) {
                state.correctCount += 1;
                pointsEarned = state.midGameBreak ? AUDIO_BREAK_CORRECT_POINTS : STANDALONE_AUDIO_CORRECT_POINTS;
                state.score += pointsEarned;
            }
            if (state.midGameBreak && !state.online && this.mode === 'solo') {
                if (!this.resultAnswerLogs || typeof this.resultAnswerLogs !== 'object') this.resultAnswerLogs = {};
                if (!Array.isArray(this.resultAnswerLogs.solo)) this.resultAnswerLogs.solo = [];
                this.resultAnswerLogs.solo.push({
                    questionId: `audio:${state.questions[state.index].id}`,
                    question: state.questions[state.index].titleEl || 'Ηχητική ερώτηση',
                    selectedAnswer: selected?.el || 'Δεν απαντήθηκε',
                    correctAnswer: correct?.el || '',
                    reference: '',
                    isCorrect: state.lastAnswerCorrect
                });
            }
            if (state.online && state.midGameBreak) {
                const player = this.getCurrentActivePlayer();
                if (player) {
                    if (!this.resultAnswerLogs || typeof this.resultAnswerLogs !== 'object') this.resultAnswerLogs = {};
                    if (!Array.isArray(this.resultAnswerLogs[String(player.id)])) this.resultAnswerLogs[String(player.id)] = [];
                    this.resultAnswerLogs[String(player.id)].push({
                        questionId: `audio:${state.questions[state.index].id}`,
                        question: state.questions[state.index].titleEl || 'Ηχητική ερώτηση',
                        selectedAnswer: selected?.el || 'Δεν απαντήθηκε',
                        correctAnswer: correct?.el || '',
                        reference: '',
                        isCorrect: state.lastAnswerCorrect
                    });
                }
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
                    if (state.midGameBreak) {
                        this.broadcastRoomEvent({
                            type: 'AUDIO_BREAK_ANSWERED',
                            breakId: state.breakId,
                            audioBreakQuestionIdx: state.index,
                            player,
                            answerSummary: {
                                question: state.questions[state.index].titleEl || 'Ηχητική ερώτηση',
                                reference: '',
                                selectedAnswer: selected?.el || 'Δεν απαντήθηκε',
                                correctAnswer: correct?.el || '',
                                isCorrect: state.lastAnswerCorrect === true
                            }
                        }).then(accepted => {
                            if (accepted) this.maybeAdvanceOnlineAudioBreak();
                        });
                    } else {
                        this.broadcastRoomEvent({ type: 'PLAYER_ANSWERED', player, answerSummary: { question: state.questions[state.index].titleEl || 'Ηχητική ερώτηση', reference: '', selectedAnswer: selected?.el || 'Δεν απαντήθηκε', correctAnswer: correct?.el || '', isCorrect: state.lastAnswerCorrect === true } }).then(accepted => {
                            if (accepted) this.maybeAdvanceOnlineQuestion();
                        });
                    }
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
            if (state.midGameBreak && this.mode === 'local' && this.localPlayers?.length) {
                state.localTurnPlayerIdx = (state.localTurnPlayerIdx + 1) % this.localPlayers.length;
            }
            this.renderAudioQuizQuestion();
        },

        completeAudioQuiz() {
            const state = this.audioQuizState;
            if (!state) return;
            if (state.midGameBreak && !state.online) {
                this.restoreSoloAudioBreak(false);
                return;
            }
            this.stopAudioQuizTimer();
            if (state.loadTimeout) window.clearTimeout(state.loadTimeout);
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

        async playAudioQuizAudio() {
            const state = this.audioQuizState;
            const audio = document.getElementById('audio-quiz-audio');
            if (!state || !audio || state.timerStarted || state.answered || state.timedOut) return;
            const question = state.questions[state.index];
            const expectedUrl = new URL(`/assets/audio-who/${encodeURIComponent(question.audio)}?v=${AUDIO_ASSET_VERSION}`, window.location.origin).href;
            try {
                if (audio.src !== expectedUrl) {
                    audio.pause();
                    audio.src = expectedUrl;
                    audio.load();
                }
                audio.volume = 1;
                audio.muted = false;
                audio.currentTime = 0;
                const result = audio.play();
                if (result && typeof result.then === 'function') await result;
                hide('audio-quiz-play', true);
                hide('audio-quiz-skip-audio', true);
                setText('audio-quiz-status', byLanguage(this, 'Αναπαράγεται το ηχητικό… ο χρόνος θα ξεκινήσει στο τέλος.', 'Playing the recording… the timer will start when it ends.'));
            } catch (error) {
                console.warn('Audio playback was blocked or failed:', error);
                hide('audio-quiz-play', false);
                hide('audio-quiz-skip-audio', false);
                setText('audio-quiz-status', byLanguage(
                    this,
                    `Δεν ξεκίνησε η αναπαραγωγή (${error?.name || 'σφάλμα'}). Δοκίμασε το ▶ στο πρόγραμμα ή άνοιξε το αρχείο απευθείας από τον σύνδεσμο.`,
                    `Playback did not start (${error?.name || 'error'}). Try the player controls or open the file directly using the link.`
                ));
            }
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
            if (this.audioQuizState?.loadTimeout) window.clearTimeout(this.audioQuizState.loadTimeout);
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
            if (this.audioQuizState?.midGameBreak && !this.audioQuizState?.online) {
                this.restoreSoloAudioBreak(true);
                this.showToast?.(this.language === 'en' ? 'Audio round cancelled. Your solo quiz has resumed.' : 'Ο ηχητικός γύρος ακυρώθηκε. Το ατομικό κουίζ συνεχίζεται.', 'info');
                return;
            }
            if (this.audioQuizState?.midGameBreak) {
                this.showToast?.(this.language === 'en' ? 'The audio mini-round ends when all players have answered.' : 'Ο ηχητικός γύρος ολοκληρώνεται όταν απαντήσουν όλοι οι παίκτες.', 'info');
                return;
            }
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

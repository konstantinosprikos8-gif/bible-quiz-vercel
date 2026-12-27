// Βιβλικό Κουίζ — home module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        getGamificationData() {
            const defaults = {
                version: 1,
                daily: { completedDates: [], currentStreak: 0, bestStreak: 0, lastCompletedDate: '' },
                stats: { gamesPlayed: 0, totalCorrect: 0, totalQuestions: 0, bestScore: 0, perfectGames: 0, onlineGames: 0, maxAnswerStreak: 0 }
            };
            try {
                const saved = JSON.parse(localStorage.getItem('jw_bible_quiz_gamification_v1') || 'null');
                if (!saved || typeof saved !== 'object') return defaults;
                const daily = { ...defaults.daily, ...(saved.daily || {}) };
                daily.completedDates = Array.isArray(saved.daily?.completedDates)
                    ? saved.daily.completedDates.filter(x => typeof x === 'string').slice(-180) : [];
                daily.currentStreak = Math.max(0, Number(daily.currentStreak) || 0);
                daily.bestStreak = Math.max(0, Number(daily.bestStreak) || 0);
                daily.lastCompletedDate = typeof daily.lastCompletedDate === 'string' ? daily.lastCompletedDate : '';
                const stats = { ...defaults.stats, ...(saved.stats || {}) };
                Object.keys(defaults.stats).forEach(key => { stats[key] = Math.max(0, Number(stats[key]) || 0); });
                return { version: 1, daily, stats };
            } catch (_) { return defaults; }
        },

        saveGamificationData(data) {
            try { localStorage.setItem('jw_bible_quiz_gamification_v1', JSON.stringify(data)); }
            catch (error) { console.warn('Δεν αποθηκεύτηκε η τοπική πρόοδος:', error); }
        },

        getDailyChallengeQuestions() {
            // The daily set is built from the shipped question bank so that
            // browser-local custom questions cannot make each visitor's set differ.
            const all = BUILTIN_QUESTIONS;
            const dateKey = this.getLocalDateKey();
            const seed = Number(dateKey.replace(/-/g, '')) || 20261206;
            const rng = createSeededRng(seed);
            const pool = [...all];
            for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            const unique = [];
            const seen = new Set();
            for (const q of pool) {
                const key = String(q.question || '').trim().toLocaleLowerCase('el-GR').replace(/\s+/g, ' ');
                if (!key || seen.has(key)) continue;
                seen.add(key);
                unique.push(q);
                if (unique.length >= 10) break;
            }
            return unique;
        },

        startDailyChallenge() {
            const questions = this.getDailyChallengeQuestions();
            if (!questions.length) {
                this.showToast('Δεν βρέθηκαν διαθέσιμες ερωτήσεις για τη σημερινή πρόκληση.', 'warning');
                return;
            }
            const dateKey = this.getLocalDateKey();
            const progress = this.getGamificationData();
            if (progress.daily.completedDates.includes(dateKey)) {
                this.showToast('Έχεις ήδη ολοκληρώσει τη σημερινή πρόκληση. Μπορείς να παίξεις ξανά για εξάσκηση!', 'info');
            }
            this.sound.playClick();
            this.mode = 'solo';
            this.isDailyChallenge = true;
            this.dailyChallengeDate = dateKey;
            this.activeQuestions = questions;
            this.unusedQuestionPool = [];
            this.currentQuestionIdx = 0;
            this.currentTurnPlayerIdx = 0;
            this.timeLimit = 25;
            this.lifelines = { fifty: false, hint: false, swap: false };
            this.beginStudyTracking();
            this.soloPlayer = { id: 'solo', name: 'Ημερήσια Πρόκληση', avatar: '☀️', score: 0, streak: 0, correct: 0 };
            this.sessionBestStreak = 0;
            this.showView('game');
            this.renderCurrentQuestion();
            this.persistAppState();
        },

        getAchievementDefinitions(data) {
            const s = data.stats;
            const d = data.daily;
            return [
                { icon: '🌱', name: 'Πρώτο βήμα', unlocked: s.gamesPlayed >= 1, hint: 'Ολοκλήρωσε έναν αγώνα' },
                { icon: '📚', name: 'Συστηματικός μελετητής', unlocked: s.gamesPlayed >= 5, hint: 'Ολοκλήρωσε 5 αγώνες' },
                { icon: '🎯', name: 'Σταθερός στόχος', unlocked: s.totalCorrect >= 100, hint: '100 σωστές απαντήσεις' },
                { icon: '🔥', name: 'Καθημερινή συνήθεια', unlocked: d.bestStreak >= 3, hint: '3 συνεχόμενες ημέρες' },
                { icon: '✨', name: 'Άριστη προσπάθεια', unlocked: s.perfectGames >= 1, hint: 'Ολοκλήρωσε έναν τέλειο γύρο' },
                { icon: '⚡', name: 'Σερί γνώσης', unlocked: s.maxAnswerStreak >= 5, hint: '5 σωστές στη σειρά' }
            ];
        },

        renderEngagementWidgets() {
            const data = this.getGamificationData();
            const today = this.getLocalDateKey();
            const dailyDateEl = document.getElementById('daily-challenge-date');
            const dailyStatusEl = document.getElementById('daily-challenge-status');
            const dailyStreakEl = document.getElementById('daily-challenge-streak');
            const onlineStatusEl = document.getElementById('home-online-status');
            const doneToday = data.daily.completedDates.includes(today);
            if (onlineStatusEl) {
                const connected = !!window.__JW_CLOUD_BRIDGE__?.enabled;
                onlineStatusEl.textContent = connected ? 'Σύνδεση ενεργή' : 'Αναμονή σύνδεσης';
                onlineStatusEl.className = connected
                    ? 'px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-extrabold'
                    : 'px-2 py-1 rounded-full bg-amber-50 text-amber-700 text-[9px] font-extrabold';
            }
            if (dailyDateEl) dailyDateEl.textContent = new Date().toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long' });
            if (dailyStatusEl) dailyStatusEl.textContent = doneToday
                ? 'Μπράβο! Η σημερινή πρόκληση ολοκληρώθηκε. Μπορείς να επιστρέψεις για επανάληψη ή να συνεχίσεις με ελεύθερο παιχνίδι.'
                : 'Μια σύντομη καθημερινή πρόκληση με 10 ερωτήσεις από όλη τη βιβλική βιβλιοθήκη. Οι ερωτήσεις ανανεώνονται κάθε μέρα.';
            if (dailyStreakEl) {
                const last = data.daily.lastCompletedDate;
                const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
                const streakIsActive = last === today || last === this.getLocalDateKey(yesterday);
                dailyStreakEl.textContent = String(streakIsActive ? (data.daily.currentStreak || 0) : 0);
            }
            const achievements = this.getAchievementDefinitions(data);
            const unlocked = achievements.filter(a => a.unlocked).length;
            const countEl = document.getElementById('achievements-count');
            const barEl = document.getElementById('achievements-progress-bar');
            const gridEl = document.getElementById('achievement-grid');
            if (countEl) countEl.textContent = `${unlocked}/${achievements.length}`;
            if (barEl) barEl.style.width = `${Math.round(unlocked / achievements.length * 100)}%`;
            if (gridEl) gridEl.innerHTML = achievements.map(a => `
                <div class="achievement-chip ${a.unlocked ? 'is-unlocked' : ''}" title="${this.escapeStudyHtml(a.hint)}">
                    <span class="achievement-icon">${a.unlocked ? a.icon : '🔒'}</span>
                    <div class="min-w-0"><div class="achievement-name">${this.escapeStudyHtml(a.name)}</div><div class="achievement-state">${a.unlocked ? 'Ξεκλειδώθηκε' : this.escapeStudyHtml(a.hint)}</div></div>
                </div>`).join('');
        },

        recordGamificationResult(ranking) {
            const data = this.getGamificationData();
            const player = this.mode === 'solo' ? this.soloPlayer
                : this.mode === 'online' ? (this.online.playersMap?.get(this.online.myId) || ranking.find(p => p.id === this.online.myId) || ranking[0])
                : ranking[0];
            const totalQuestions = this.gameMode === 'survival' && this.mode === 'solo'
                ? Math.max(1, (Number(player?.correct) || 0) + (Number(this.survivalWrongAnswers) || 0))
                : this.activeQuestions.length;
            const correct = this.mode === 'local'
                ? (this.localPlayers || []).reduce((sum, p) => sum + (Number(p.correct) || 0), 0)
                : Math.max(0, Number(player?.correct) || 0);
            const score = Math.max(0, Number(player?.score) || 0);
            data.stats.gamesPlayed += 1;
            data.stats.totalCorrect += correct;
            data.stats.totalQuestions += this.mode === 'local' ? totalQuestions * (this.localPlayers?.length || 1) : totalQuestions;
            data.stats.bestScore = Math.max(data.stats.bestScore, score);
            if (totalQuestions > 0 && correct === (this.mode === 'local' ? totalQuestions * (this.localPlayers?.length || 1) : totalQuestions)) data.stats.perfectGames += 1;
            if (this.mode === 'online') data.stats.onlineGames += 1;
            data.stats.maxAnswerStreak = Math.max(data.stats.maxAnswerStreak, Number(this.sessionBestStreak) || 0);
        
            if (this.isDailyChallenge && this.dailyChallengeDate) {
                const completedDate = this.dailyChallengeDate;
                if (!data.daily.completedDates.includes(completedDate)) {
                    data.daily.completedDates.push(completedDate);
                    data.daily.completedDates = data.daily.completedDates.slice(-180);
                    if (!data.daily.lastCompletedDate || completedDate > data.daily.lastCompletedDate) {
                        const previous = new Date(`${data.daily.lastCompletedDate || '2000-01-01'}T12:00:00`);
                        previous.setDate(previous.getDate() + 1);
                        data.daily.currentStreak = data.daily.lastCompletedDate && this.getLocalDateKey(previous) === completedDate
                            ? (Number(data.daily.currentStreak) || 0) + 1 : 1;
                        data.daily.lastCompletedDate = completedDate;
                        data.daily.bestStreak = Math.max(Number(data.daily.bestStreak) || 0, data.daily.currentStreak);
                    }
                }
            }
            this.saveGamificationData(data);
            this.renderEngagementWidgets();
        },

        renderHomeStats() {
            const totalEl = document.getElementById('home-total-questions');
            const bestEl = document.getElementById('home-best-score');
            if (totalEl) totalEl.textContent = this.getAllQuestions().length.toLocaleString('el-GR');
            if (bestEl) bestEl.textContent = `${this.soloRecord} π.`;
            this.renderEngagementWidgets();
        }
    });
})();

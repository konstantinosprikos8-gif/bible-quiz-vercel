// Βιβλικό Κουίζ — setup module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        selectMode(mode) {
            this.sound.playClick();
            this.isDailyChallenge = false;
            this.dailyChallengeDate = null;
            this.sessionBestStreak = 0;
            this.mode = mode;
        
            if (mode === 'online') {
                this.showView('online-lobby');
                return;
            }
        
            const badge = document.getElementById('setup-mode-badge');
            const playersBox = document.getElementById('setup-local-players-box');
        
            if (mode === 'local') {
                if (badge) badge.textContent = '👨‍👩‍👧‍👦 Τοπικό Παιχνίδι (Ομάδες / Παίκτες)';
                if (playersBox) playersBox.classList.remove('hidden');
                this.renderLocalPlayersList();
            } else {
                if (badge) badge.textContent = '🎯 Ατομική Εξάσκηση';
                if (playersBox) playersBox.classList.add('hidden');
            }
        
            this.renderSetupControls();
            this.showView('setup');
        },

        setDifficulty(diffKey) {
            this.sound.playClick();
            this.selectedDifficulty = diffKey;
            this.renderSetupControls();
            this.persistAppState();
        },

        renderSetupControls() {
            // 1. Επιλογή Βαθμού Δυσκολίας
            const diffGrid = document.getElementById('setup-difficulty-grid');
            const multBadge = document.getElementById('setup-difficulty-bonus-badge');
            const activeMeta = this.difficultyMeta[this.selectedDifficulty] || this.difficultyMeta.all;
            if (multBadge) multBadge.textContent = `Πολλαπλασιαστής: ${activeMeta.mult}x`;
        
            if (diffGrid) {
                const allQ = this.getAllQuestions();
                const keys = ['all', 'easy', 'medium', 'hard'];
                diffGrid.innerHTML = keys.map(k => {
                    const meta = this.difficultyMeta[k];
                    const isSel = this.selectedDifficulty === k;
                    const count = k === 'all' ? allQ.length : allQ.filter(q => q.difficulty === k).length;
                    return `
                        <button type="button" onclick="app.setDifficulty('${k}')"
                            class="p-3.5 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-1.5 active:scale-[0.98] ${isSel ? 'border-jw-navy bg-jw-light/80 shadow-xs' : 'border-slate-200 bg-white hover:border-slate-300'}">
                            <div class="flex items-center justify-between gap-1">
                                <span class="font-extrabold text-xs sm:text-sm text-jw-navy">${meta.label}</span>
                                <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-black text-jw-blue">${count}</span>
                            </div>
                            <div class="text-[11px] text-jw-muted leading-snug">${meta.desc}</div>
                        </button>
                    `;
                }).join('');
            }
        
            // 2. Κατηγορίες (με δυναμικό πλήθος ανάλογα με τη δυσκολία)
            const catContainer = document.getElementById('setup-categories');
            if (catContainer) {
                const allQ = this.getAllQuestions().filter(q =>
                    this.selectedDifficulty === 'all' || q.difficulty === this.selectedDifficulty
                );
                catContainer.innerHTML = this.categories.map(cat => {
                    const active = this.selectedCategories.has(cat);
                    const count = allQ.filter(q => q.category === cat).length;
                    return `
                        <button type="button" onclick="app.toggleCategory('${cat.replace(/'/g, "\\'")}')"
                            class="p-3.5 rounded-2xl border-2 text-left transition flex items-center justify-between gap-2 active:scale-[0.98] ${active ? 'border-jw-blue bg-jw-light/70 text-jw-navy' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}">
                            <div class="font-bold text-xs sm:text-sm leading-snug">${cat}</div>
                            <span class="shrink-0 px-2 py-0.5 rounded-lg text-xs font-extrabold ${active ? 'bg-jw-blue text-white' : 'bg-slate-100 text-slate-500'}">${count}</span>
                        </button>
                    `;
                }).join('');
            }
        
            // Ενημέρωση πλήθους διαθέσιμων ερωτήσεων
            const pool = this.getFilteredQuestionsPool();
            const poolCountEl = document.getElementById('setup-selected-pool-count');
            if (poolCountEl) poolCountEl.textContent = pool.length;
        
            const customInput = document.getElementById('setup-custom-count');
            if (customInput) {
                customInput.max = Math.max(3, pool.length);
                if (this.questionCount > pool.length && pool.length >= 3) {
                    this.questionCount = pool.length;
                }
                customInput.value = this.questionCount;
            }
        
            // 3. Presets πλήθους ερωτήσεων
            const countPresetsEl = document.getElementById('setup-count-presets');
            if (countPresetsEl) {
                const presets = [5, 10, 15, 20, 30, 50];
                countPresetsEl.innerHTML = presets.map(num => {
                    const isSelected = this.questionCount === num;
                    const disabled = pool.length < num;
                    return `
                        <button type="button" ${disabled ? 'disabled' : ''} onclick="app.setPresetQuestionCount(${num})"
                            class="px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition active:scale-95 ${disabled ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400' : isSelected ? 'bg-jw-navy text-white shadow-xs' : 'bg-jw-light hover:bg-blue-100 text-jw-navy'}">
                            ${num}
                        </button>
                    `;
                }).join('');
            }
        
            // 4. Presets χρονόμετρου
            const timerPresetsEl = document.getElementById('setup-timer-presets');
            if (timerPresetsEl) {
                const timers = [
                    { val: 15, label: '15 δευτ.' },
                    { val: 25, label: '25 δευτ.' },
                    { val: 40, label: '40 δευτ.' },
                    { val: 0, label: 'Χωρίς Όριο' }
                ];
                timerPresetsEl.innerHTML = timers.map(t => {
                    const isSelected = this.timeLimit === t.val;
                    return `
                        <button type="button" onclick="app.setTimerLimit(${t.val})"
                            class="px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition active:scale-95 ${isSelected ? 'bg-jw-blue text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-jw-navy'}">
                            ${t.label}
                        </button>
                    `;
                }).join('');
            }
        },

        toggleCategory(cat) {
            this.sound.playClick();
            if (this.selectedCategories.has(cat)) {
                if (this.selectedCategories.size === 1) {
                    this.showToast('Πρέπει να υπάρχει τουλάχιστον μία επιλεγμένη κατηγορία.', 'warning');
                    return;
                }
                this.selectedCategories.delete(cat);
            } else {
                this.selectedCategories.add(cat);
            }
            this.renderSetupControls();
        },

        toggleAllCategories(selectAll) {
            this.sound.playClick();
            this.selectedCategories = selectAll ? new Set(this.categories) : new Set([this.categories[0]]);
            this.renderSetupControls();
        },

        setPresetQuestionCount(num) {
            this.sound.playClick();
            this.questionCount = num;
            this.renderSetupControls();
        },

        setCustomQuestionCount(val) {
            const poolSize = this.getFilteredQuestionsPool().length;
            let num = parseInt(val, 10);
            if (isNaN(num) || num < 3) num = 3;
            if (num > poolSize) num = poolSize;
            this.questionCount = num;
            this.renderSetupControls();
        },

        setTimerLimit(sec) {
            this.sound.playClick();
            this.timeLimit = sec;
            this.renderSetupControls();
        },

        renderLocalPlayersList() {
            const list = document.getElementById('local-players-list');
            if (!list) return;
            list.innerHTML = this.localPlayers.map((p, idx) => `
                <div class="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <button type="button" onclick="app.cycleLocalPlayerAvatar(${idx})" class="w-11 h-11 rounded-xl bg-white border border-slate-200 text-2xl flex items-center justify-center hover:scale-105 transition shrink-0" title="Αλλαγή συμβόλου">
                        ${p.avatar}
                    </button>
                    <input type="text" maxlength="22" value="${p.name.replace(/"/g, '&quot;')}" oninput="app.updateLocalPlayerName(${idx}, this.value)"
                        class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-sm text-jw-navy focus:outline-none focus:border-jw-blue">
                    ${this.localPlayers.length > 2 ? `
                        <button type="button" onclick="app.removeLocalPlayer(${idx})" class="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-sm shrink-0">✕</button>
                    ` : ''}
                </div>
            `).join('');
        },

        addLocalPlayer() {
            this.sound.playClick();
            if (this.localPlayers.length >= 8) {
                this.showToast('Μέγιστος αριθμός: 8 παίκτες ή ομάδες.', 'warning');
                return;
            }
            const nextIdx = this.localPlayers.length;
            const greekLetters = ['Α', 'Β', 'Γ', 'Δ', 'Ε', 'ΣΤ', 'Ζ', 'Η'];
            this.localPlayers.push({
                id: 'p' + (nextIdx + 1) + '_' + Date.now(),
                name: `Ομάδα ${greekLetters[nextIdx] || nextIdx + 1}`,
                avatar: this.avatars[nextIdx % this.avatars.length],
                score: 0,
                streak: 0,
                correct: 0
            });
            this.renderLocalPlayersList();
        },

        removeLocalPlayer(idx) {
            this.sound.playClick();
            if (this.localPlayers.length <= 2) return;
            this.localPlayers.splice(idx, 1);
            this.renderLocalPlayersList();
        },

        cycleLocalPlayerAvatar(idx) {
            this.sound.playClick();
            const current = this.localPlayers[idx].avatar;
            const nextPos = (this.avatars.indexOf(current) + 1) % this.avatars.length;
            this.localPlayers[idx].avatar = this.avatars[nextPos];
            this.renderLocalPlayersList();
        },

        updateLocalPlayerName(idx, val) {
            this.localPlayers[idx].name = val.trim() || `Παίκτης ${idx + 1}`;
        },

        getFilteredQuestionsPool() {
            return this.getAllQuestions().filter(q => {
                const catOk = this.selectedCategories.has(q.category);
                const diffOk = this.selectedDifficulty === 'all' || q.difficulty === this.selectedDifficulty;
                return catOk && diffOk;
            });
        },

        shuffleArray(arr) {
            const copy = [...arr];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        },

        buildBalancedQuestionPool(pool, count) {
            const types = ['multiple_choice', 'riddle', 'scenario', 'image_choice', 'true_false', 'fill_blank'];
            const buckets = new Map(types.map(type => [type, this.shuffleArray(pool.filter(q => (q.questionType || 'multiple_choice') === type))]));
            const chosen = [];
            const chosenIds = new Set();
            while (chosen.length < count) {
                let added = false;
                for (const type of this.shuffleArray(types)) {
                    const bucket = buckets.get(type);
                    if (bucket && bucket.length && chosen.length < count) {
                        const item = bucket.pop();
                        chosen.push(item);
                        chosenIds.add(String(item.id));
                        added = true;
                    }
                }
                if (!added) break;
            }
            const remainder = this.shuffleArray(pool.filter(q => !chosenIds.has(String(q.id))));
            return [...this.shuffleArray(chosen), ...remainder];
        }
    });
})();

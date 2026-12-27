// Βιβλικό Κουίζ — leaderboard module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        initGlobalLeaderboardCloudSync() {
            // Το παλιό δημόσιο MQTT leaderboard αφαιρέθηκε. Τα δεδομένα έρχονται μόνο από Firestore.
        },

        mergeLeaderboardEntries(newEntries) {
            if (!Array.isArray(newEntries)) return;
            const map = new Map(this.leaderboard.entries.map(e => [e.id, e]));
            for (const item of newEntries) {
                // Αγνοούμε seed/demo entries και malformed/άγνωστες εγγραφές.
                if (!item || typeof item.id !== 'string' || !item.id.startsWith('lb_')) continue;
                if (typeof item.name !== 'string' || !item.name.trim() ||
                    !Number.isFinite(item.score) || item.score <= 0 ||
                    !['solo', 'online', 'survival'].includes(item.mode) ||
                    !['easy', 'medium', 'hard', 'all'].includes(item.difficulty) ||
                    !Number.isFinite(item.accuracy) || item.accuracy < 0 || item.accuracy > 100 ||
                    !Number.isFinite(item.ts)) continue;
                map.set(item.id, item);
            }
            this.leaderboard.entries = Array.from(map.values())
                .sort((a, b) => b.score - a.score)
                .slice(0, 100);
        
            const modal = document.getElementById('leaderboard-modal');
            if (modal && !modal.classList.contains('hidden')) {
                this.renderLeaderboardModal();
            }
        },

        async publishLeaderboardEntry(entry) {
            if (!window.__JW_CLOUD_BRIDGE__?.enabled) throw new Error('Δεν έχει ρυθμιστεί το Firebase.');
            const result = await window.__JW_CLOUD_BRIDGE__.writeLeaderboardEntry(entry.id, entry);
            return !!result?.ok;
        },

        openLeaderboard() {
            this.sound.playClick();
            this.renderLeaderboardModal();
            document.getElementById('leaderboard-modal')?.classList.remove('hidden');
            this.refreshLeaderboard(true);
        },

        closeLeaderboard() {
            this.sound.playClick();
            document.getElementById('leaderboard-modal')?.classList.add('hidden');
        },

        setLeaderboardFilter(filterKey) {
            this.sound.playClick();
            this.leaderboard.filter = filterKey;
            this.renderLeaderboardModal();
        },

        async refreshLeaderboard(silent = false) {
            if (!silent) this.sound.playClick();
            try {
                const entries = await window.__JW_CLOUD_BRIDGE__.fetchLeaderboard();
                this.mergeLeaderboardEntries(entries);
                if (!silent) this.showToast('🔄 Η παγκόσμια κατάταξη ενημερώθηκε!', 'success');
            } catch (error) {
                if (!silent) this.showToast(error.message || 'Δεν ήταν δυνατή η φόρτωση του Leaderboard.', 'warning');
            }
            this.renderLeaderboardModal();
        },

        renderLeaderboardModal() {
            const tabsEl = document.getElementById('lb-filter-tabs');
            const listEl = document.getElementById('lb-list-container');
            if (!tabsEl || !listEl) return;
        
            const filters = [
                { key: 'all', label: '🌍 Όλοι' },
                { key: 'hard', label: '🔴 Δύσκολο' },
                { key: 'medium', label: '🟡 Μεσαίο' },
                { key: 'easy', label: '🟢 Εύκολο' },
                { key: 'online', label: '🌐 Online Αγώνες' },
                { key: 'survival', label: this.language === 'en' ? '🛡️ Survival' : '🛡️ Επιβίωση' }
            ];
        
            tabsEl.innerHTML = filters.map(f => {
                const active = this.leaderboard.filter === f.key;
                return `
                    <button type="button" onclick="app.setLeaderboardFilter('${f.key}')"
                        class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${active ? 'bg-jw-navy text-white' : 'bg-white border border-slate-200 text-jw-navy hover:bg-slate-100'}">
                        ${f.label}
                    </button>
                `;
            }).join('');
        
            const fKey = this.leaderboard.filter;
            const filtered = this.leaderboard.entries.filter(e => {
                if (fKey === 'all') return true;
                if (fKey === 'online') return e.mode === 'online';
                if (fKey === 'survival') return e.mode === 'survival';
                return e.difficulty === fKey;
            });
        
            const medals = ['🥇', '🥈', '🥉'];
            listEl.innerHTML = filtered.map((entry, idx) => {
                const dMeta = this.difficultyMeta[entry.difficulty] || this.difficultyMeta.all;
                const isTop3 = idx < 3;
                return `
                    <div class="p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-3 ${idx === 0 ? 'bg-jw-goldLight border-jw-gold/50' : isTop3 ? 'bg-jw-light/50 border-jw-blue/20' : 'bg-slate-50 border-slate-200'}">
                        <div class="flex items-center gap-3 min-w-0">
                            <span class="w-8 text-center font-black text-base sm:text-lg text-jw-navy shrink-0">
                                ${medals[idx] || `#${idx + 1}`}
                            </span>
                            <span class="text-2xl shrink-0">${entry.avatar || '🎯'}</span>
                            <div class="min-w-0">
                                <div class="font-extrabold text-sm sm:text-base text-jw-navy truncate">${entry.name}</div>
                                <div class="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold ${dMeta.badgeCls}">${dMeta.short}</span>
                                    <span class="text-[11px] font-semibold text-jw-muted">
                                        ${entry.mode === 'online' ? '🌐 Online' : entry.mode === 'survival' ? (this.language === 'en' ? '🛡️ Survival' : '🛡️ Επιβίωση') : '🎯 Solo'} • Ακρίβεια ${entry.accuracy || 0}%
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div class="text-right shrink-0">
                            <div class="text-base sm:text-lg font-black text-jw-navy">${entry.score.toLocaleString('el-GR')} π.</div>
                        </div>
                    </div>
                `;
            }).join('') || '<p class="text-center text-sm text-jw-muted py-8">Δεν υπάρχουν ακόμα καταχωρήσεις σε αυτή την κατηγορία. Παίξτε πρώτοι!</p>';
        }
    });
})();

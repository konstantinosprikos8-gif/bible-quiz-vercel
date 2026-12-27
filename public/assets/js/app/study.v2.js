// Βιβλικό Κουίζ — study module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        beginStudyTracking() {
            this.resultAnswerLogs = {};
            this.aiStudyGuidanceLoaded = false;
            this.studyAnswers = [];
            this.studyMode = this.mode;
            this.studyMatchId = `match_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
            this.studySaveStarted = false;
            this.studySaved = false;
            this.studySavePromise = null;
        },

        async savePersonalStudyMatch() {
            if (this.studySaved) return true;
            if (this.studySavePromise) return this.studySavePromise;
            if (this.studySaveStarted || !['solo', 'online'].includes(this.studyMode) || !this.studyAnswers.length) return false;
            this.studySaveStarted = true;
            const player = this.getCurrentActivePlayer();
            const answerRows = this.studyAnswers;
            const match = {
                id: this.studyMatchId || `match_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`,
                mode: this.studyMode,
                score: Math.max(0, Number(player?.score) || 0),
                difficulty: ['easy', 'medium', 'hard', 'all'].includes(this.selectedDifficulty) ? this.selectedDifficulty : 'all',
                answers: answerRows.map(a => ({ reference: a.reference, category: a.category, isCorrect: a.isCorrect })),
                mistakes: answerRows.filter(a => !a.isCorrect).map(a => ({
                    questionId: a.questionId,
                    question: a.question,
                    options: a.options,
                    selectedIdx: a.selectedIdx,
                    correctIdx: a.correctIdx,
                    selectedAnswer: a.selectedAnswer,
                    correctAnswer: a.correctAnswer,
                    reference: a.reference,
                    explanation: a.explanation,
                    category: a.category,
                    difficulty: a.difficulty
                }))
            };
            this.studySavePromise = (async () => {
                try {
                    if (!window.__JW_CLOUD_BRIDGE__?.enabled) throw new Error('Δεν υπάρχει σύνδεση με το Firebase. Έλεγξε τη σύνδεση και δοκίμασε ξανά.');
                    await window.__JW_CLOUD_BRIDGE__.saveStudyMatch(match);
                    this.studySaved = true;
                    return true;
                } catch (error) {
                    this.studySaveStarted = false;
                    this.studySavePromise = null;
                    console.error('Personal study save failed:', error);
                    this.showToast('Δεν αποθηκεύτηκαν ακόμη τα στοιχεία μελέτης. Μπορείς να δοκιμάσεις ξανά από την Προσωπική Μελέτη.', 'warning');
                    return false;
                }
            })();
            return this.studySavePromise;
        },

        openPersonalStudy() {
            this.sound.playClick();
            const modal = document.getElementById('personal-study-modal');
            const content = document.getElementById('personal-study-content');
            if (!modal || !content) return;
            modal.classList.remove('hidden');
            content.innerHTML = '<div class="text-center text-sm text-jw-muted py-8">⏳ Φόρτωση της προσωπικής σου μελέτης...</div>';
            this.loadPersonalStudy();
        },

        closePersonalStudy() {
            this.sound.playClick();
            document.getElementById('personal-study-modal')?.classList.add('hidden');
        },

        async loadPersonalStudy() {
            const content = document.getElementById('personal-study-content');
            if (!content) return;
            try {
                if (this.studyAnswers?.length && ['solo', 'online'].includes(this.studyMode) && !this.studySaved) {
                    await this.savePersonalStudyMatch();
                }
                const data = await window.__JW_CLOUD_BRIDGE__?.fetchPersonalStudy();
                if (!data) throw new Error('Η σύνδεση Firebase δεν είναι διαθέσιμη.');
                this.renderPersonalStudy(data);
            } catch (error) {
                content.innerHTML = `<div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">${this.escapeStudyHtml(error.message || 'Δεν ήταν δυνατή η φόρτωση της προσωπικής μελέτης.')}</div><button type="button" onclick="app.loadPersonalStudy()" class="px-4 py-2.5 rounded-xl bg-jw-navy text-white text-sm font-bold">🔄 Δοκιμή ξανά</button>`;
            }
        },

        escapeStudyHtml(value) {
            return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        },

        renderPersonalStudy(data) {
            const content = document.getElementById('personal-study-content');
            if (!content) return;
            this.personalStudyData = data;
            const matches = Array.isArray(data.matches) ? data.matches : [];
            const mistakes = Array.isArray(data.mistakes) ? data.mistakes : [];
            const topics = Array.isArray(data.topChapters) ? data.topChapters : [];
            const books = Array.isArray(data.bookStats) ? data.bookStats : [];
            const esc = value => this.escapeStudyHtml(value);
            const totalMatches = matches.length;
            const totalWrong = matches.reduce((sum, item) => sum + (Number(item.mistakesCount) || 0), 0);
            const totalQuestions = matches.reduce((sum, item) => sum + (Number(item.totalQuestions) || 0), 0);
            const totalCorrect = matches.reduce((sum, item) => sum + (Number(item.correct) || 0), 0);
            const accuracy = totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : 0;
            let dailyPlan = '';
            if (topics.length) {
                const rotatingTopics = topics.slice(0, Math.min(3, topics.length));
                const dayIndex = Math.floor(Date.now() / 86400000) % rotatingTopics.length;
                const focus = rotatingTopics[dayIndex];
                const chapterLabel = focus.chapter ? `κεφάλαιο ${focus.chapter}` : 'το συγκεκριμένο βιβλικό σημείο';
                const refs = (focus.references || []).slice(0, 4);
                dailyPlan = `
                    <div class="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
                        <div class="flex items-center gap-2"><span class="text-2xl">🌱</span><h4 class="font-extrabold text-jw-navy text-lg">Η σημερινή σου μελέτη</h4></div>
                        <p class="text-sm text-slate-700">Με βάση τις απαντήσεις σου, αξίζει να επαναλάβεις το βιβλίο <strong>${esc(focus.book)}</strong>, ${esc(chapterLabel)}.</p>
                        ${refs.length ? `<div><div class="text-xs font-extrabold text-emerald-900 mb-1">Εδάφια για ξαναδιάβασμα</div><div class="flex flex-wrap gap-2">${refs.map(ref => `<span class="rounded-full bg-white border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-900">${esc(ref)}</span>`).join('')}</div></div>` : ''}
                        <div class="rounded-2xl bg-white/80 p-3 text-sm text-slate-700"><strong>Μικρή πρόταση:</strong> Διάβασε το κεφάλαιο με ηρεμία, προσπάθησε να θυμηθείς τα βασικά γεγονότα και εξήγησε με δικά σου λόγια τι διδάσκεις από τα εδάφια. Έπειτα ξανακοίτα τις ερωτήσεις που έχασες.</div>
                        <p class="text-[11px] text-emerald-900">Η πρόταση ανανεώνεται καθημερινά και προσαρμόζεται στα πρόσφατα λάθη σου.</p>
                    </div>`;
            } else if (totalMatches) {
                dailyPlan = `<div class="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-2"><h4 class="font-extrabold text-jw-navy text-lg">🌱 Συνέχισε τη μελέτη σου!</h4><p class="text-sm text-slate-700">Μέχρι στιγμής δεν εντοπίστηκαν επαναλαμβανόμενα λάθη με σαφή βιβλική παραπομπή. Συνέχισε να παίζεις και θα προσαρμόζουμε τις προτάσεις στις απαντήσεις σου.</p></div>`;
            } else {
                dailyPlan = `<div class="rounded-3xl border border-blue-200 bg-jw-light/70 p-5 space-y-2"><h4 class="font-extrabold text-jw-navy text-lg">🌱 Η μελέτη σου θα ξεκινήσει εδώ</h4><p class="text-sm text-slate-700">Παίξε έναν ατομικό ή online αγώνα. Θα καταγράψουμε τις λανθασμένες απαντήσεις σου και θα σου προτείνουμε συγκεκριμένα βιβλία, κεφάλαια και εδάφια για επανάληψη.</p></div>`;
            }
            const bookHtml = books.length ? books.slice(0, 5).map(book => {
                const pct = book.attempted ? Math.round(book.correct / book.attempted * 100) : 0;
                return `<div class="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0"><div class="min-w-0"><div class="font-bold text-sm text-jw-navy">${esc(book.book)}</div><div class="text-[11px] text-jw-muted">${Number(book.wrong)||0} λάθη σε ${Number(book.attempted)||0} ερωτήσεις</div></div><div class="text-sm font-extrabold ${pct < 60 ? 'text-amber-700' : 'text-emerald-700'}">${pct}% σωστά</div></div>`;
            }).join('') : '<p class="text-xs text-jw-muted">Θα εμφανιστούν εδώ αφού ολοκληρώσεις αγώνες.</p>';
            const mistakeHtml = mistakes.length ? mistakes.slice(0, 12).map(item => `
                <article class="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-[11px] font-bold text-jw-muted">${esc(item.category || 'Βιβλική ερώτηση')}</span><span class="text-[11px] font-bold text-jw-blue">📖 ${esc(item.reference || 'Χωρίς παραπομπή')}</span></div>
                    <p class="font-bold text-sm text-jw-navy">${esc(item.question)}</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"><div class="rounded-xl bg-rose-50 p-2 text-rose-900"><strong>Η απάντησή σου:</strong> ${esc(item.selectedAnswer || 'Δεν απαντήθηκε')}</div><div class="rounded-xl bg-emerald-50 p-2 text-emerald-900"><strong>Σωστή απάντηση:</strong> ${esc(item.correctAnswer || '')}</div></div>
                    ${item.explanation ? `<p class="text-xs text-slate-600 leading-relaxed">${esc(item.explanation)}</p>` : ''}
                </article>`).join('') : '<p class="text-xs text-jw-muted">Δεν υπάρχουν ακόμη λάθη για επανάληψη. Καλή προσπάθεια!</p>';
            content.innerHTML = `
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3"><div class="text-[10px] font-bold text-jw-muted">ΠΡΟΣΦΑΤΟΙ ΑΓΩΝΕΣ (ΕΩΣ 100)</div><div class="text-xl font-black text-jw-navy">${totalMatches}</div></div>
                    <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3"><div class="text-[10px] font-bold text-jw-muted">ΕΡΩΤΗΣΕΙΣ (ΕΩΣ 100 ΑΓΩΝΕΣ)</div><div class="text-xl font-black text-jw-navy">${totalQuestions}</div></div>
                    <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-3"><div class="text-[10px] font-bold text-emerald-800">ΣΩΣΤΕΣ (ΕΩΣ 100 ΑΓΩΝΕΣ)</div><div class="text-xl font-black text-emerald-700">${totalCorrect}</div></div>
                    <div class="rounded-2xl bg-amber-50 border border-amber-200 p-3"><div class="text-[10px] font-bold text-amber-800">ΕΠΙΤΥΧΙΑ (ΕΩΣ 100 ΑΓΩΝΕΣ)</div><div class="text-xl font-black text-amber-700">${accuracy}%</div></div>
                </div>
                ${typeof this.renderAiStudyPanel === 'function' ? this.renderAiStudyPanel() : ''}
                <p class="text-[11px] text-jw-muted">Η προσωπική καταγραφή περιλαμβάνει ατομικούς και online αγώνες. Τα στοιχεία συνδέονται με τον ανώνυμο λογαριασμό Firebase αυτού του browser· οι τοπικοί αγώνες ομάδων στην ίδια συσκευή δεν αποδίδονται σε συγκεκριμένο παίκτη.</p>
                ${dailyPlan}
                <section class="rounded-3xl border border-slate-200 p-5 space-y-3"><div><h4 class="font-extrabold text-jw-navy">📚 Βιβλία για περισσότερη επανάληψη</h4><p class="text-xs text-jw-muted">Με βάση τις επιδόσεις σου στους πρόσφατους αποθηκευμένους αγώνες.</p></div>${bookHtml}</section>
                <section class="space-y-3"><div><h4 class="font-extrabold text-jw-navy">📝 Ερωτήσεις που χρειάζονται επανάληψη</h4><p class="text-xs text-jw-muted">Βλέπεις τη δική σου απάντηση, τη σωστή απάντηση και τη βιβλική παραπομπή.</p></div>${mistakeHtml}</section>
                <div class="flex justify-end"><button type="button" onclick="app.loadPersonalStudy()" class="px-4 py-2.5 rounded-xl bg-jw-light hover:bg-blue-100 text-jw-navy text-xs font-bold">🔄 Ανανέωση στοιχείων</button></div>
                `;
            if (!this.aiStudyGuidanceLoaded) window.setTimeout(() => this.generateAiStudyGuidance?.(false), 80);
        }
    });
})();

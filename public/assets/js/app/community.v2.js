// Βιβλικό Κουίζ — community module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        openQuestionManager() {
            this.sound.playClick();
            const catSelect = document.getElementById('qm-cat');
            if (catSelect) {
                catSelect.innerHTML = this.categories.map(c => `<option value="${c}">${c}</option>`).join('');
            }
            document.getElementById('qm-count-label').textContent = this.getAllQuestions().length.toLocaleString('el-GR');
            this.renderQuestionManagerList();
            document.getElementById('q-manager-modal')?.classList.remove('hidden');
        },

        closeQuestionManager() {
            this.sound.playClick();
            document.getElementById('q-manager-modal')?.classList.add('hidden');
            this.renderHomeStats();
            this.renderSetupControls();
        },

        async submitQuestionSuggestion() {
            this.sound.playClick();
            const suggestion = {
                category: document.getElementById('qm-cat')?.value || this.categories[0],
                difficulty: document.getElementById('qm-diff')?.value || 'medium',
                reference: document.getElementById('qm-ref')?.value.trim() || '',
                question: document.getElementById('qm-q')?.value.trim() || '',
                options: [0,1,2,3].map(i => document.getElementById(`qm-opt${i}`)?.value.trim() || ''),
                correct: parseInt(document.getElementById('qm-correct')?.value || '0', 10),
                explanation: document.getElementById('qm-exp')?.value.trim() || ''
            };
            if (!suggestion.question || suggestion.options.some(x => !x) || !suggestion.reference) {
                this.showToast('Συμπλήρωσε ερώτηση, 4 επιλογές και βιβλική αναφορά.', 'warning'); return;
            }
            try {
                if (!window.__JW_CLOUD_BRIDGE__?.enabled) throw new Error('Δεν υπάρχει σύνδεση με το σύστημα προτάσεων.');
                await window.__JW_CLOUD_BRIDGE__.submitQuestionSuggestion(suggestion);
                ['qm-q','qm-opt0','qm-opt1','qm-opt2','qm-opt3','qm-ref','qm-exp'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
                this.showToast('Η πρότασή σου στάλθηκε για έλεγχο. Ευχαριστούμε!', 'success');
            } catch (error) { this.showToast(error.message || 'Δεν στάλθηκε η πρόταση.', 'warning'); }
        },

        openBugReport() {
            this.sound.playClick();
            document.getElementById('bug-report-modal')?.classList.remove('hidden');
        },

        closeBugReport() {
            document.getElementById('bug-report-modal')?.classList.add('hidden');
        },

        async submitBugReport() {
            const type = document.getElementById('bug-report-type')?.value || 'bug';
            const title = document.getElementById('bug-report-title')?.value.trim() || '';
            const details = document.getElementById('bug-report-details')?.value.trim() || '';
            const contact = document.getElementById('bug-report-contact')?.value.trim() || '';
            if (!title || details.length < 10) {
                this.showToast('Γράψε έναν σύντομο τίτλο και περιγραφή τουλάχιστον 10 χαρακτήρων.', 'warning');
                return;
            }
            try {
                if (!window.__JW_CLOUD_BRIDGE__?.enabled) throw new Error('Δεν υπάρχει σύνδεση με το σύστημα αναφορών.');
                const current = this.activeQuestions?.[this.currentQuestionIdx];
                await window.__JW_CLOUD_BRIDGE__.submitBugReport({
                    type, title, details, contact,
                    context: {
                        mode: String(this.mode || 'home'),
                        view: String(this.currentView || 'home'),
                        questionId: current ? String(current.id ?? '').slice(0, 100) : '',
                        questionText: current ? String(current.question || '').slice(0, 300) : '',
                        roomCode: this.online?.roomCode ? String(this.online.roomCode).slice(0, 4) : ''
                    },
                    userAgent: navigator.userAgent || ''
                });
                ['bug-report-title','bug-report-details','bug-report-contact'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
                this.closeBugReport();
                this.showToast('Η αναφορά σου στάλθηκε στον διαχειριστή. Ευχαριστούμε!', 'success');
            } catch (error) {
                this.showToast(error.message || 'Δεν στάλθηκε η αναφορά. Δοκίμασε ξανά.', 'warning');
            }
        },

        async loadBugReports() {
            const target = document.getElementById('qm-bug-reports');
            if (target) target.textContent = 'Φόρτωση αναφορών...';
            try {
                const items = await window.__JW_CLOUD_BRIDGE__.listBugReports();
                if (!target) return;
                if (!items.length) { target.textContent = 'Δεν υπάρχουν ακόμη αναφορές.'; return; }
                const esc = value => String(value ?? '').replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
                target.innerHTML = items.map(item => {
                    const context = item.context || {};
                    const date = item.createdAt ? new Date(item.createdAt).toLocaleString('el-GR') : 'Άγνωστη ημερομηνία';
                    const status = ['open','reading','resolved'].includes(item.status) ? item.status : 'open';
                    const label = status === 'resolved' ? 'Επιλύθηκε' : status === 'reading' ? 'Σε εξέταση' : 'Νέα';
                    const typeLabel = item.type === 'auto_bug' ? 'Αυτόματο τεχνικό σφάλμα' : item.type === 'wrong_question' ? 'Λανθασμένη ερώτηση' : item.type === 'suggestion' ? 'Πρόταση' : item.type === 'other' ? 'Άλλο' : 'Αναφορά παίκτη';
                    const technical = item.type === 'auto_bug' ? `<div class="rounded-lg bg-slate-50 p-2 text-[10px] text-slate-600">Έκδοση: ${esc(context.appVersion || '—')} · Συμβάν: ${esc(context.errorType || '—')} · Αρχείο: ${esc(context.file || '—')}${context.line ? `:${esc(context.line)}` : ''} · Συσκευή: ${esc(item.userAgent || '—')}</div>` : '';
                    return `<article class="rounded-xl border border-slate-200 p-3 space-y-2"><div class="flex flex-wrap items-start justify-between gap-2"><div class="font-extrabold text-jw-navy">${esc(item.title)}</div><span class="text-[10px] font-bold rounded-full px-2 py-1 bg-rose-50 text-rose-800">${label}</span></div><div class="text-[11px] text-slate-500">${typeLabel}${item.type === 'auto_bug' && Number(item.occurrences) > 1 ? ` · ${Number(item.occurrences)} εμφανίσεις` : ''} · ${esc(date)} · ${esc(context.mode || '')} / ${esc(context.view || '')}</div><p class="text-xs text-slate-700 whitespace-pre-wrap">${esc(item.details)}</p>${technical}${item.contact ? `<p class="text-xs text-jw-blue">Επικοινωνία: ${esc(item.contact)}</p>` : ''}${context.questionText ? `<p class="text-xs text-slate-500">Σχετική ερώτηση: ${esc(context.questionText)}</p>` : ''}<div class="flex flex-wrap gap-2"><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','reading')" class="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-bold">Σε εξέταση</button><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','resolved')" class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold">Επιλύθηκε</button><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','open')" class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">Νέα</button></div></article>`;
                }).join('');
            } catch (error) {
                if (target) target.textContent = error.message || 'Δεν ήταν δυνατή η φόρτωση. Ελέγξτε τη ρύθμιση QUIZ_ADMIN_UID στο Vercel.';
            }
        },

        async setBugReportStatus(id, status) {
            try {
                await window.__JW_CLOUD_BRIDGE__.updateBugReport(id, status);
                await this.loadBugReports();
                this.showToast('Η κατάσταση της αναφοράς ενημερώθηκε.', 'success');
            } catch (error) { this.showToast(error.message || 'Δεν ενημερώθηκε η αναφορά.', 'warning'); }
        },

        copyAdminUid() {
            const uid = window.__JW_CLOUD_BRIDGE__?.user?.uid;
            if (!uid) { this.showToast('Δεν έχει συνδεθεί ο λογαριασμός Firebase.', 'warning'); return; }
            this.copyTextFallback(uid, 'Αντιγράφηκε το ID. Βάλ’ το στο Vercel ως QUIZ_ADMIN_UID.');
        },

        async loadQuestionSuggestions() {
            const target = document.getElementById('qm-suggestions');
            if (target) target.textContent = 'Φόρτωση...';
            try {
                const items = await window.__JW_CLOUD_BRIDGE__.listQuestionSuggestions();
                if (!target) return;
                if (!items.length) { target.textContent = 'Δεν υπάρχουν ακόμη προτάσεις.'; return; }
                const esc = value => String(value ?? '').replace(/[&<>\"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
                target.innerHTML = items.map(item => `<div class="rounded-xl border border-slate-200 p-3"><div class="font-bold text-jw-navy">${esc(item.question || '')}</div><div class="text-slate-500 mt-1">${esc(item.category || '')} · ${esc(item.reference || '')} · ${esc(item.difficulty || '')}</div><div class="mt-1">${(item.options || []).map((o,i)=>`${'ΑΒΓΔ'[i]}. ${esc(o)}`).join(' · ')}</div><div class="mt-1 text-emerald-700">Σωστή: ${'ΑΒΓΔ'[Number(item.correct)||0]}</div></div>`).join('');
            } catch (error) { if (target) target.textContent = error.message || 'Δεν ήταν δυνατή η φόρτωση. Ο διαχειριστής πρέπει να ρυθμίσει QUIZ_ADMIN_UID στο Vercel.'; }
        },

        addCustomQuestion() {
            this.sound.playClick();
            const category = document.getElementById('qm-cat').value;
            const difficulty = document.getElementById('qm-diff')?.value || 'medium';
            const reference = document.getElementById('qm-ref').value.trim() || 'Αγία Γραφή';
            const question = document.getElementById('qm-q').value.trim();
            const opts = [
                document.getElementById('qm-opt0').value.trim(),
                document.getElementById('qm-opt1').value.trim(),
                document.getElementById('qm-opt2').value.trim(),
                document.getElementById('qm-opt3').value.trim()
            ];
            const correct = parseInt(document.getElementById('qm-correct').value, 10) || 0;
            const explanation = document.getElementById('qm-exp').value.trim();
        
            if (!question || opts.some(o => !o)) {
                this.showToast('Συμπληρώστε την ερώτηση και τις 4 επιλογές απάντησης.', 'warning');
                return;
            }
        
            this.customQuestions.unshift({
                id: 10000 + this.customQuestions.length + 1,
                category,
                difficulty,
                question,
                options: opts,
                correct,
                reference,
                explanation: explanation || `Σωστή απάντηση: ${opts[correct]} (${reference}).`,
                isCustom: true
            });
        
            ['qm-q', 'qm-opt0', 'qm-opt1', 'qm-opt2', 'qm-opt3', 'qm-ref', 'qm-exp'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = '';
            });
        
            document.getElementById('qm-count-label').textContent = this.getAllQuestions().length.toLocaleString('el-GR');
            this.renderQuestionManagerList();
            this.showToast('✅ Η ερώτηση προστέθηκε στη βάση σας!', 'success');
        },

        deleteCustomQuestion(id) {
            this.sound.playClick();
            this.customQuestions = this.customQuestions.filter(q => String(q.id) !== String(id));
            document.getElementById('qm-count-label').textContent = this.getAllQuestions().length.toLocaleString('el-GR');
            this.renderQuestionManagerList();
            this.showToast('Η προσαρμοσμένη ερώτηση διαγράφηκε.', 'info');
        },

        renderQuestionManagerList() {
            const listEl = document.getElementById('qm-list');
            if (!listEl) return;
            const term = (document.getElementById('qm-search')?.value || '').trim().toLowerCase();
            const all = this.getAllQuestions();
            const filtered = term
                ? all.filter(q => q.question.toLowerCase().includes(term) || q.reference.toLowerCase().includes(term) || q.category.toLowerCase().includes(term)).slice(0, 60)
                : all.slice(0, 45);
        
            listEl.innerHTML = filtered.map(q => {
                const dMeta = this.difficultyMeta[q.difficulty] || this.difficultyMeta.medium;
                return `
                    <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
                        <div class="space-y-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-2 py-0.5 rounded-md bg-jw-light text-jw-blue text-[10px] font-extrabold">${q.category}</span>
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold ${dMeta.badgeCls}">${dMeta.short}</span>
                                <span class="text-[11px] font-bold text-jw-muted">📖 ${q.reference}</span>
                                ${q.isCustom ? '<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Δική σας</span>' : ''}
                            </div>
                            <div class="text-[10px] font-extrabold text-jw-blue">${q.questionType === 'true_false' ? 'ΣΩΣΤΟ / ΛΑΘΟΣ' : q.questionType === 'fill_blank' ? 'ΣΥΜΠΛΗΡΩΣΗ ΚΕΝΟΥ' : 'ΠΟΛΛΑΠΛΗΣ ΕΠΙΛΟΓΗΣ'}</div>
                            <div class="font-bold text-xs sm:text-sm text-jw-navy">${q.question}</div>
                            <div class="text-xs text-emerald-700 font-semibold">✓ ${q.options[q.correct]}</div>
                        </div>
                        ${q.isCustom ? `
                            <button type="button" onclick="app.deleteCustomQuestion('${q.id}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold shrink-0">Διαγραφή</button>
                        ` : ''}
                    </div>
                `;
            }).join('') || '<p class="text-xs text-jw-muted text-center py-4">Δεν βρέθηκαν ερωτήσεις με αυτόν τον όρο.</p>';
        }
    });
})();

// Adaptive AI Bible-study tutor. The NVIDIA key is kept on the Vercel server.
(function registerAiStudyFeature() {
    if (!window.BibleQuizApp) throw new Error('BibleQuizApp core must load before the AI study module.');

    Object.assign(window.BibleQuizApp.prototype, {
        renderAiStudyPanel() {
            const messages = Array.isArray(this.aiStudyMessages) ? this.aiStudyMessages : [];
            const messagesHtml = messages.map(message => this.renderAiStudyMessageHtml(message)).join('');
            return `
                <section id="ai-study-tutor" class="ai-study-card rounded-3xl border border-blue-200 bg-white p-4 sm:p-5 space-y-4">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="space-y-1">
                            <div class="inline-flex items-center gap-2 rounded-full bg-blue-50 text-blue-800 px-3 py-1 text-[10px] font-extrabold tracking-wide">✨ ΠΡΟΣΩΠΙΚΗ ΜΕΛΕΤΗ ΜΕ AI</div>
                            <h4 class="font-extrabold text-jw-navy text-lg">Ο βοηθός μελέτης σου</h4>
                            <p class="text-xs text-jw-muted leading-relaxed">Προσαρμόζει τις επόμενες ερωτήσεις στις απαντήσεις και στα σημεία που χρειάζεσαι επανάληψη.</p>
                        </div>
                        <span class="shrink-0 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600">NVIDIA AI</span>
                    </div>

                    <div id="ai-study-messages" class="ai-study-chat-log" role="log" aria-live="polite" aria-relevant="additions">
                        ${messagesHtml || '<div class="ai-study-message ai-study-message-assistant"><span class="ai-study-message-label">AI Βοηθός</span>Γεια σου! Μπορούμε να μελετήσουμε ένα βιβλικό θέμα ή να ξεκινήσουμε από τις ερωτήσεις που σε δυσκόλεψαν. Τι θα ήθελες να εξετάσουμε πρώτα;</div>'}
                    </div>

                    <div class="flex flex-wrap gap-2" aria-label="Προτεινόμενα θέματα μελέτης">
                        <button type="button" class="ai-study-suggestion" onclick="app.sendAiStudySuggestion('Βοήθησέ με να καταλάβω τα πρόσφατα λάθη μου και ξεκίνα με μία ερώτηση.')">Μελέτησε τα λάθη μου</button>
                        <button type="button" class="ai-study-suggestion" onclick="app.sendAiStudySuggestion('Κάνε μου μία εύκολη βιβλική ερώτηση και προσαρμόσου στην απάντησή μου.')">Κάνε μου μία ερώτηση</button>
                        <button type="button" class="ai-study-suggestion" onclick="app.sendAiStudySuggestion('Θέλω να μελετήσω ένα βιβλικό εδάφιο. Πρότεινέ μου ένα και εξήγησέ το.')">Μελέτη εδαφίου</button>
                    </div>

                    <div class="space-y-2">
                        <label for="ai-study-input" class="block text-xs font-extrabold text-jw-navy">Η ερώτησή σου</label>
                        <textarea id="ai-study-input" rows="2" maxlength="1000" class="ai-study-input w-full rounded-2xl border border-slate-300 p-3 text-sm text-slate-800 focus:outline-none focus:border-jw-blue" placeholder="Γράψε τι θέλεις να μάθεις ή να συζητήσουμε…"></textarea>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <a href="https://www.jw.org/el/%CE%B1%CE%BD%CE%B1%CE%B6%CE%AE%CF%84%CE%B7%CF%83%CE%B7/" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-jw-blue hover:underline">Αναζήτηση στο επίσημο jw.org ↗</a>
                            <button id="ai-study-send" type="button" onclick="app.sendAiStudyMessage()" class="rounded-xl bg-jw-navy hover:bg-jw-blue text-white px-5 py-2.5 text-xs font-extrabold transition disabled:opacity-50 disabled:cursor-not-allowed">Αποστολή</button>
                        </div>
                        <p id="ai-study-status" class="ai-study-status text-[11px] text-jw-muted" aria-live="polite">Οι απαντήσεις δημιουργούνται από AI και χρειάζονται επαλήθευση στη Γραφή και στο jw.org.</p>
                    </div>
                    <p class="text-[10px] text-slate-400 leading-relaxed">Ανεξάρτητη λειτουργία με AI, όχι επίσημη υπηρεσία ή εφαρμογή του jw.org. Το μήνυμα και περιορισμένα στατιστικά μελέτης αποστέλλονται στη NVIDIA για τη δημιουργία απάντησης. Μην εισάγεις προσωπικά ή ευαίσθητα στοιχεία.</p>
                </section>`;
        },

        renderAiStudyMessageHtml(message) {
            const role = message?.role === 'user' ? 'user' : 'assistant';
            const label = role === 'user' ? 'Εσύ' : 'AI Βοηθός';
            return `<div class="ai-study-message ${role === 'user' ? 'ai-study-message-user' : 'ai-study-message-assistant'}"><span class="ai-study-message-label">${label}</span>${this.escapeStudyHtml(message?.content || '')}</div>`;
        },

        renderAiStudyMessages() {
            const host = document.getElementById('ai-study-messages');
            if (!host) return;
            const messages = Array.isArray(this.aiStudyMessages) ? this.aiStudyMessages : [];
            host.innerHTML = messages.length
                ? messages.map(message => this.renderAiStudyMessageHtml(message)).join('')
                : '<div class="ai-study-message ai-study-message-assistant"><span class="ai-study-message-label">AI Βοηθός</span>Γεια σου! Μπορούμε να μελετήσουμε ένα βιβλικό θέμα ή να ξεκινήσουμε από τις ερωτήσεις που σε δυσκόλεψαν. Τι θα ήθελες να εξετάσουμε πρώτα;</div>';
            host.scrollTop = host.scrollHeight;
        },

        buildAiStudyContext() {
            const data = this.personalStudyData || {};
            const matches = Array.isArray(data.matches) ? data.matches : [];
            const totalQuestions = matches.reduce((sum, item) => sum + (Number(item.totalQuestions) || 0), 0);
            const totalCorrect = matches.reduce((sum, item) => sum + (Number(item.correct) || 0), 0);
            return {
                stats: {
                    recentMatches: matches.length,
                    recentQuestions: totalQuestions,
                    accuracyPercent: totalQuestions ? Math.round(totalCorrect / totalQuestions * 100) : 0
                },
                topChapters: (Array.isArray(data.topChapters) ? data.topChapters : []).slice(0, 4),
                recentMistakes: (Array.isArray(data.mistakes) ? data.mistakes : []).slice(0, 4)
            };
        },

        setAiStudyStatus(message, isError = false) {
            const status = document.getElementById('ai-study-status');
            if (!status) return;
            status.textContent = message;
            status.classList.toggle('text-rose-700', !!isError);
            status.classList.toggle('text-jw-muted', !isError);
        },

        setAiStudyBusy(isBusy) {
            this.aiStudyBusy = !!isBusy;
            const button = document.getElementById('ai-study-send');
            const input = document.getElementById('ai-study-input');
            if (button) {
                button.disabled = this.aiStudyBusy;
                button.textContent = this.aiStudyBusy ? 'Σκέφτομαι…' : 'Αποστολή';
            }
            if (input) input.disabled = this.aiStudyBusy;
        },

        sendAiStudySuggestion(text) {
            const input = document.getElementById('ai-study-input');
            if (!input || this.aiStudyBusy) return;
            input.value = String(text || '').slice(0, 1000);
            this.sendAiStudyMessage();
        },

        async sendAiStudyMessage() {
            if (this.aiStudyBusy) return;
            const input = document.getElementById('ai-study-input');
            const message = String(input?.value || '').trim();
            if (!message) {
                this.setAiStudyStatus('Γράψε πρώτα την ερώτησή σου.', true);
                return;
            }
            if (message.length > 1000) {
                this.setAiStudyStatus('Το μήνυμα δεν μπορεί να ξεπερνά τους 1.000 χαρακτήρες.', true);
                return;
            }

            const bridge = window.__JW_CLOUD_BRIDGE__;
            if (!bridge) {
                this.setAiStudyStatus('Δεν είναι διαθέσιμη η σύνδεση. Κάνε ανανέωση της σελίδας και δοκίμασε ξανά.', true);
                return;
            }

            this.setAiStudyBusy(true);
            this.setAiStudyStatus('Ο βοηθός μελετά την ερώτησή σου…');
            if (!Array.isArray(this.aiStudyMessages)) this.aiStudyMessages = [];
            const history = this.aiStudyMessages.slice(-8).map(item => ({ role: item.role, content: item.content }));
            this.aiStudyMessages.push({ role: 'user', content: message });
            if (input) input.value = '';
            this.renderAiStudyMessages();

            try {
                if (!bridge.enabled) {
                    const ready = await bridge.init();
                    if (!ready) throw new Error('Δεν ολοκληρώθηκε η σύνδεση Firebase. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.');
                }
                const result = await bridge.askAiStudy({
                    message,
                    history,
                    context: this.buildAiStudyContext()
                });
                if (!result?.reply) throw new Error('Ο AI βοηθός δεν επέστρεψε απάντηση. Δοκίμασε ξανά.');
                this.aiStudyMessages.push({ role: 'assistant', content: String(result.reply).slice(0, 8000) });
                this.renderAiStudyMessages();
                this.setAiStudyStatus('Μπορείς να συνεχίσεις με μία ακόμη ερώτηση ή να απαντήσεις στην ερώτηση του βοηθού.');
            } catch (error) {
                console.error('AI study request failed:', error);
                this.setAiStudyStatus(error?.message || 'Δεν ήταν δυνατή η επικοινωνία με τον AI βοηθό.', true);
            } finally {
                this.setAiStudyBusy(false);
            }
        }
    });
})();

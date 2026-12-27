// Firebase browser bridge. Network-backed features remain online-only.

        import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, doc, onSnapshot, collection, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

        window.__JW_CLOUD_BRIDGE__ = {
            enabled: false, db: null, auth: null, user: null, app: null, initPromise: null,
            async init() {
                if (this.enabled && this.user) return true;
                if (this.initPromise) return this.initPromise;
                this.initPromise = (async () => {
                    try {
                        const cfg = window.JW_FIREBASE_CONFIG;
                        if (!cfg || !cfg.apiKey || cfg.apiKey.startsWith('YOUR_') || !cfg.projectId || cfg.projectId.startsWith('YOUR_')) {
                            console.warn('Firebase config missing. Add values to firebase-config.js');
                            return false;
                        }
                        // Reuse the default app if another initialization is already in flight.
                        this.app = getApps().length ? getApps()[0] : initializeApp(cfg);
                        this.auth = getAuth(this.app);
                        this.db = getFirestore(this.app);
                        const cred = await signInAnonymously(this.auth);
                        this.user = cred.user;
                        this.enabled = !!this.user;
                        // Warm the first ID token in the background. Do not make room
                        // entry wait for this extra token request; api() will await it
                        // only when the first room request actually needs it.
                        if (this.user) this.user.getIdToken().catch(() => {});
                        return this.enabled;
                    } catch (error) {
                        console.error('Firebase initialization failed:', error);
                        this.enabled = false;
                        return false;
                    }
                })();
                try { return await this.initPromise; }
                finally { this.initPromise = null; }
            },
            async api(path, payload, timeoutMs = 12000) {
                if (!this.user) throw new Error('Δεν υπάρχει σύνδεση Firebase.');
                const token = await this.user.getIdToken();
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), Math.max(1000, Math.min(35000, Number(timeoutMs) || 12000)));
                try {
                    const response = await fetch(path, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                        body: JSON.stringify(payload),
                        signal: controller.signal
                    });
                    const data = await response.json().catch(() => ({}));
                    if (!response.ok) throw new Error(data.error || `Σφάλμα server (${response.status})`);
                    return data;
                } catch (error) {
                    if (error?.name === 'AbortError') throw new Error('Η σύνδεση καθυστέρησε. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.');
                    throw error;
                } finally {
                    clearTimeout(timeoutId);
                }
            },
            async joinRoom(roomCode, isHost, player) {
                return this.api('/api/room', { action: isHost ? 'create' : 'join', roomCode, player });
            },
            subscribeRoom(roomCode, onData, onStatus) {
                if (!this.enabled || !this.db) return null;
                const roomRef = doc(this.db, 'rooms', roomCode);
                const eventsRef = query(collection(this.db, 'rooms', roomCode, 'events'), orderBy('createdAt', 'desc'), limit(20));
                let unsubRoom = null;
                let unsubEvents = null;
                let retryTimer = null;
                let retryAttempt = 0;
                let stopped = false;

                const detach = () => {
                    if (typeof unsubRoom === 'function') { try { unsubRoom(); } catch (_) {} }
                    if (typeof unsubEvents === 'function') { try { unsubEvents(); } catch (_) {} }
                    unsubRoom = null;
                    unsubEvents = null;
                };
                const scheduleRetry = error => {
                    if (stopped || retryTimer) return;
                    console.error('Room live listener:', error);
                    detach();
                    onStatus?.('reconnecting');
                    const delay = Math.min(30000, 1000 * (2 ** Math.min(retryAttempt, 5)));
                    retryAttempt += 1;
                    retryTimer = window.setTimeout(() => {
                        retryTimer = null;
                        attach();
                    }, delay);
                };
                const attach = () => {
                    if (stopped) return;
                    detach();
                    let firstEventsSnapshot = true;
                    unsubRoom = onSnapshot(roomRef, snap => {
                        retryAttempt = 0;
                        if (!snap.exists()) { onStatus?.('missing'); return; }
                        onStatus?.('connected');
                        const d = snap.data();
                        // The retained room snapshot is authoritative reconciliation data.
                        // Process it again after reconnect, even when updatedAt is unchanged.
                        onData({ type: 'ROOM_STATE', roomCode, status: d.status, gameType: d.gameType === 'audio' ? 'audio' : 'classic', teamsEnabled: d.teamsEnabled === true, teamCount: Number(d.teamCount) || 0, audioBreak: d.audioBreak?.active === true ? d.audioBreak : null, audioBreakUsed: d.audioBreakUsed === true, round: Number(d.round) || 1, countdownUntil: Number(d.countdownUntil) || 0, players: Object.values(d.players || {}), questionIds: d.questionIds || [], currentQuestionIdx: d.currentQuestionIdx || 0, timeLimit: d.timeLimit || 25, difficulty: d.difficulty || 'all', category: d.category || 'all', senderId: null });
                    }, scheduleRetry);
                    unsubEvents = onSnapshot(eventsRef, snap => {
                        if (firstEventsSnapshot) { firstEventsSnapshot = false; return; }
                        snap.docChanges().forEach(change => { if (change.type === 'added') onData(change.doc.data()); });
                    }, scheduleRetry);
                };
                const onBrowserOnline = () => {
                    if (stopped) return;
                    if (retryTimer) window.clearTimeout(retryTimer);
                    retryTimer = null;
                    retryAttempt = 0;
                    attach();
                };
                window.addEventListener('online', onBrowserOnline);
                attach();
                return () => {
                    stopped = true;
                    window.removeEventListener('online', onBrowserOnline);
                    if (retryTimer) window.clearTimeout(retryTimer);
                    retryTimer = null;
                    detach();
                };
            },
            async writeRoom(roomCode, payload) { return this.api('/api/room', { action: 'state', roomCode, payload }); },
            async updatePresence(roomCode, player) { return this.api('/api/room', { action: 'presence', roomCode, player }); },
            async publishRoomEvent(roomCode, payload) { return this.api('/api/room', { action: 'event', roomCode, payload }); },
            async leaveRoom(roomCode) { return this.api('/api/room', { action: 'leave', roomCode }); },
            async rematchRoom(roomCode) { return this.api('/api/room', { action: 'rematch', roomCode }); },
            async fetchLeaderboard() {
                if (!this.user) throw new Error('Δεν υπάρχει σύνδεση Firebase.');
                const token = await this.user.getIdToken();
                const response = await fetch('/api/leaderboard', { headers: { Authorization: `Bearer ${token}` } });
                const data = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(data.error || `Σφάλμα leaderboard (${response.status})`);
                return data.entries || [];
            },
            subscribeLeaderboard(onEntries) {
                if (!this.enabled || !this.db) return null;
                const ref = query(collection(this.db, 'leaderboard'), orderBy('score', 'desc'), limit(100));
                return onSnapshot(ref, snap => onEntries(snap.docs.map(d => d.data())), error => console.error('Leaderboard listener:', error));
            },
            async writeLeaderboardEntry(_entryId, entry) { return this.api('/api/leaderboard', { ...entry, runId: entry.id, correct: entry.correct, totalQuestions: entry.totalQuestions }); },
            async submitQuestionSuggestion(suggestion) { return this.api('/api/suggestions', { action: 'submit', suggestion }); },
            async saveStudyMatch(match) { return this.api('/api/study', { action: 'save', match }); },
            async getAiStudyHealth() {
                const response = await fetch('/api/ai-study', { method: 'GET', cache: 'no-store', headers: { 'Accept': 'application/json' } });
                const data = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(data.error || `Σφάλμα ελέγχου AI (${response.status})`);
                return data;
            },
            async askAiStudy(payload) { return this.api('/api/ai-study', payload, 30000); },
            async fetchPersonalStudy() {
                if (!this.user) throw new Error('Δεν υπάρχει σύνδεση Firebase.');
                const token = await this.user.getIdToken();
                const response = await fetch('/api/study', { headers: { Authorization: `Bearer ${token}` } });
                const data = await response.json().catch(() => ({}));
                if (!response.ok) throw new Error(data.error || 'Δεν ήταν δυνατή η φόρτωση της προσωπικής μελέτης.');
                return data;
            },
            async listQuestionSuggestions() { const token = await this.user.getIdToken(); const r = await fetch('/api/suggestions?action=list', { headers: { Authorization: `Bearer ${token}` } }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Δεν ήταν δυνατή η φόρτωση προτάσεων'); return d.items || []; },
            async submitBugReport(report) { return this.api('/api/bug-reports', { action: 'submit', report }); },
            async submitAutoBugReport(report) { return this.api('/api/bug-reports', { action: 'auto', report }, 8000); },
            async specialGameAction(payload) { return this.api('/api/special-games', payload, 15000); },
            async listBugReports() {
                if (!this.user) throw new Error('Δεν υπάρχει σύνδεση Firebase.');
                const token = await this.user.getIdToken();
                const r = await fetch('/api/bug-reports', { headers: { Authorization: `Bearer ${token}` } });
                const d = await r.json().catch(() => ({}));
                if (!r.ok) throw new Error(d.error || 'Δεν ήταν δυνατή η φόρτωση αναφορών.');
                return d.items || [];
            },
            async updateBugReport(id, status) { return this.api('/api/bug-reports', { action: 'update', id, status }); }
        };
        window.dispatchEvent(new Event('jw-cloud-bridge-ready'));
    
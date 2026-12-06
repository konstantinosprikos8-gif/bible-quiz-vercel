// Βιβλικό Κουίζ — main application controller and UI interactions.

// Apply answer feedback with inline styles as well as CSS classes. This keeps
// feedback visible even when a browser has an older cached stylesheet.
function setBibleQuizAnswerButtonState(button, state) {
    if (!button) return;
    const palette = {
        correct: {
            border: '#16a34a', background: '#ecfdf5', text: '#065f46',
            badge: '#16a34a', shadow: '0 0 0 1px rgba(22,163,74,.18), 0 5px 16px rgba(22,163,74,.08)',
            opacity: '1', icon: '✓'
        },
        wrong: {
            border: '#e11d48', background: '#fff1f2', text: '#9f1239',
            badge: '#e11d48', shadow: '0 0 0 1px rgba(225,29,72,.18), 0 5px 16px rgba(225,29,72,.08)',
            opacity: '1', icon: '✕'
        },
        muted: {
            border: '#e2e8f0', background: '#f8fafc', text: '#64748b',
            badge: '#cbd5e1', shadow: 'none', opacity: '.48', icon: ''
        }
    };
    const colors = palette[state] || palette.muted;
    button.disabled = true;
    button.dataset.answerState = state;
    button.classList.remove('hover:border-jw-blue', 'hover:bg-jw-light/50', 'answer-state-correct', 'answer-state-wrong', 'answer-state-muted');
    button.classList.add(`answer-state-${state}`);
    button.style.setProperty('border-color', colors.border, 'important');
    button.style.setProperty('background-color', colors.background, 'important');
    button.style.setProperty('color', colors.text, 'important');
    button.style.setProperty('box-shadow', colors.shadow, 'important');
    button.style.setProperty('opacity', colors.opacity, 'important');
    button.style.setProperty('filter', state === 'muted' ? 'saturate(.55)' : 'none', 'important');
    button.style.setProperty('cursor', 'default', 'important');

    const letter = button.children[0];
    if (letter) {
        letter.style.setProperty('background-color', colors.badge, 'important');
        letter.style.setProperty('color', state === 'muted' ? '#475569' : '#ffffff', 'important');
    }
    const answerText = button.children[1];
    if (answerText) answerText.style.setProperty('color', colors.text, 'important');
    const icon = button.querySelector('.answer-state-icon');
    if (icon) {
        icon.textContent = colors.icon;
        icon.style.setProperty('display', state === 'muted' ? 'none' : 'inline-flex', 'important');
        icon.style.setProperty('align-items', 'center', 'important');
        icon.style.setProperty('justify-content', 'center', 'important');
        icon.style.setProperty('width', '1.65rem', 'important');
        icon.style.setProperty('height', '1.65rem', 'important');
        icon.style.setProperty('min-width', '1.65rem', 'important');
        icon.style.setProperty('margin-left', 'auto', 'important');
        icon.style.setProperty('border-radius', '999px', 'important');
        icon.style.setProperty('background-color', colors.badge, 'important');
        icon.style.setProperty('color', '#ffffff', 'important');
        icon.style.setProperty('font-weight', '900', 'important');
    }
}

class BibleQuizApp {
            constructor() {
                this.sound = new SoundEffects();
                this.confetti = new ConfettiManager('confetti-canvas');

                this.avatars = ['🦁', '🕊️', '🌿', '⭐', '📜', '🐑', '⚓', '🏛️', '👑', '🍇'];
                this.categories = [
                    "Βιβλικά Πρόσωπα",
                    "Βιβλία & Προφητείες",
                    "Γεγονότα & Θαύματα",
                    "Γεωγραφία & Ιστορία",
                    "Παραβολές & Διδασκαλίες του Ιησού",
                    "Βιβλικές Αρχές & Χριστιανική Ζωή",
                    "Βιβλικά Εδάφια & Αναφορές"
                ];

                this.difficultyMeta = {
                    all: { label: '🌈 Όλα τα Επίπεδα', short: 'Όλα', mult: 1.0, desc: 'Μίξη εύκολων, μεσαίων & δύσκολων', badgeCls: 'bg-jw-light text-jw-navy' },
                    easy: { label: '🟢 Εύκολο', short: 'Εύκολο', mult: 1.0, desc: 'Βασικές βιβλικές γνώσεις (1.0x)', badgeCls: 'bg-emerald-50 text-emerald-700' },
                    medium: { label: '🟡 Μεσαίο', short: 'Μεσαίο', mult: 1.25, desc: 'Για τακτικούς αναγνώστες (1.25x)', badgeCls: 'bg-amber-50 text-amber-800' },
                    hard: { label: '🔴 Δύσκολο', short: 'Δύσκολο', mult: 1.5, desc: 'Βαθιές λεπτομέρειες & προφητείες (1.5x)', badgeCls: 'bg-rose-50 text-rose-700' }
                };

                // Ρυθμίσεις Παιχνιδιού
                this.mode = 'solo';
                this.selectedDifficulty = 'all';
                this.selectedCategories = new Set(this.categories);
                this.questionCount = 10;
                this.timeLimit = 25;

                // Τοπικοί Παίκτες
                this.localPlayers = [
                    { id: 'p1', name: 'Ομάδα Α', avatar: '🦁', score: 0, streak: 0, correct: 0 },
                    { id: 'p2', name: 'Ομάδα Β', avatar: '🕊️', score: 0, streak: 0, correct: 0 }
                ];

                // Custom Ερωτήσεις & Στατιστικά Συνεδρίας
                this.customQuestions = [];
                this.soloRecord = 0;
                this.gamesPlayed = 0;
                this.studyAnswers = [];
                this.studyMatchId = null;
                this.studyMode = null;
                this.studySaveStarted = false;
                this.studySaved = false;
                this.studySavePromise = null;
                this.isDailyChallenge = false;
                this.dailyChallengeDate = null;
                this.sessionBestStreak = 0;

                // Κατάσταση Ενεργού Παιχνιδιού
                this.currentView = 'home';
                this.activeQuestions = [];
                this.unusedQuestionPool = [];
                this.currentQuestionIdx = 0;
                this.currentTurnPlayerIdx = 0;
                this.timerInterval = null;
                this.timeLeft = 25;
                this.hasAnsweredCurrent = false;
                this.lastAnswerIdx = null;
                this.timerResumeSeconds = null;
                this.lifelines = { fifty: false, hint: false, swap: false };

                // =============================================================
                // MULTI-CLOUD REAL-TIME ENGINE (ONLINE ΔΩΜΑΤΙΑ & LEADERBOARD)
                // =============================================================
                this.online = {
                    myId: getPersistentOnlinePlayerId(),
                    myName: '',
                    myAvatar: '🦁',
                    roomCode: null,
                    isHost: false,
                    status: 'lobby', // 'lobby' | 'playing' | 'finished'
                    category: 'all',
                    round: 1,
                    countdownUntil: 0,
                    countdownTimer: null,
                    countdownTimeout: null,
                    countdownKey: null,
                    startedMatchKey: null,
                    failedMatchKey: null,
                    isRestoring: false,
                    restoreView: null,
                    joinInFlight: false,
                    wantsRoomRestore: false,
                    advancing: false,
                    advanceRequestInFlight: false,
                    finishHandled: false,
                    clients: [], // Πολλαπλοί WSS MQTT brokers σε παράλληλη σύνδεση
                    activeBrokersCount: 0,
                    bc: null,
                    fbUnsubRoom: null,
                    playersMap: new Map(), // playerId -> { id, name, avatar, score, streak, correct, isHost, answeredQIdx, lastSeen }
                    seenMsgIds: new Set(),
                    heartbeatTimer: null
                };

                // Παγκόσμιο Leaderboard (Cloud-Synced)
                this.leaderboard = {
                    filter: 'all',
                    // Ξεκινά κενό: εμφανίζονται μόνο πραγματικές καταχωρήσεις παιχνιδιού.
                    entries: [],
                    globalClients: [],
                    fbUnsubLb: null
                };

                this._restoredSession = null;
                this.restoreSavedSession();
                this.init();
            }

            restoreSavedSession() {
                try {
                    const raw = localStorage.getItem('jw_bible_quiz_session_v2');
                    if (!raw) return;
                    const saved = JSON.parse(raw);
                    if (!saved || saved.version !== 2 || !Number.isFinite(saved.savedAt) || Date.now() - saved.savedAt > 7 * 24 * 60 * 60 * 1000) return;
                    const allowedViews = new Set(['home', 'setup', 'online-lobby', 'game', 'results']);
                    if (['solo', 'local', 'online'].includes(saved.mode)) this.mode = saved.mode;
                    if (['all', 'easy', 'medium', 'hard'].includes(saved.selectedDifficulty)) this.selectedDifficulty = saved.selectedDifficulty;
                    if (Array.isArray(saved.selectedCategories)) {
                        const valid = saved.selectedCategories.filter(x => this.categories.includes(x));
                        this.selectedCategories = new Set(valid.length ? valid : this.categories);
                    }
                    if (Number.isFinite(saved.questionCount)) this.questionCount = Math.max(1, Math.min(10000, Math.round(saved.questionCount)));
                    if (Number.isFinite(saved.timeLimit)) this.timeLimit = Math.max(5, Math.min(120, Math.round(saved.timeLimit)));
                    if (Array.isArray(saved.localPlayers) && saved.localPlayers.length) this.localPlayers = saved.localPlayers.slice(0, 8);
                    if (saved.soloPlayer && typeof saved.soloPlayer === 'object') this.soloPlayer = saved.soloPlayer;
                    if (Number.isFinite(saved.gamesPlayed)) this.gamesPlayed = Math.max(0, Math.round(saved.gamesPlayed));
                    if (Number.isFinite(saved.soloRecord)) this.soloRecord = Math.max(0, Math.round(saved.soloRecord));
                    this.isDailyChallenge = !!saved.isDailyChallenge;
                    this.dailyChallengeDate = typeof saved.dailyChallengeDate === 'string' ? saved.dailyChallengeDate : null;
                    const byId = new Map(this.getAllQuestions().map(q => [String(q.id), q]));
                    if (Array.isArray(saved.activeQuestionIds)) this.activeQuestions = saved.activeQuestionIds.map(id => byId.get(String(id))).filter(Boolean);
                    if (Array.isArray(saved.unusedQuestionIds)) this.unusedQuestionPool = saved.unusedQuestionIds.map(id => byId.get(String(id))).filter(Boolean);
                    if (Number.isFinite(saved.currentQuestionIdx)) this.currentQuestionIdx = Math.max(0, Math.min(this.activeQuestions.length, Math.round(saved.currentQuestionIdx)));
                    if (Number.isFinite(saved.currentTurnPlayerIdx)) this.currentTurnPlayerIdx = Math.max(0, saved.currentTurnPlayerIdx);
                    const elapsedSinceSave = Math.max(0, Math.floor((Date.now() - saved.savedAt) / 1000));
                    const savedTimeLeft = Number.isFinite(saved.timeLeft) ? saved.timeLeft : this.timeLimit;
                    this.timeLeft = Math.max(0, Math.min(this.timeLimit, savedTimeLeft - (saved.hasAnsweredCurrent ? 0 : elapsedSinceSave)));
                    this.timerResumeSeconds = this.timeLeft;
                    this.hasAnsweredCurrent = !!saved.hasAnsweredCurrent;
                    this.lastAnswerIdx = Number.isInteger(saved.lastAnswerIdx) ? saved.lastAnswerIdx : null;
                    if (saved.lifelines && typeof saved.lifelines === 'object') this.lifelines = { fifty: !!saved.lifelines.fifty, hint: !!saved.lifelines.hint, swap: !!saved.lifelines.swap };
                    if (Array.isArray(saved.studyAnswers)) this.studyAnswers = saved.studyAnswers.slice(-2000);
                    this.studyMatchId = typeof saved.studyMatchId === 'string' ? saved.studyMatchId : null;
                    this.studyMode = ['solo', 'online'].includes(saved.studyMode) ? saved.studyMode : null;
                    this.studySaved = !!saved.studySaved;
                    if (saved.online && typeof saved.online === 'object') {
                        this.online.myId = typeof saved.online.myId === 'string' ? saved.online.myId : this.online.myId;
                        this.online.myName = String(saved.online.myName || '').slice(0, 20);
                        this.online.myAvatar = String(saved.online.myAvatar || '🦁').slice(0, 8);
                        this.online.roomCode = /^\d{4}$/.test(String(saved.online.roomCode || '')) ? String(saved.online.roomCode) : null;
                        this.online.isHost = !!saved.online.isHost;
                        this.online.category = String(saved.online.category || 'all');
                        this.online.round = Number.isInteger(saved.online.round) ? Math.max(1, saved.online.round) : 1;
                        if (Array.isArray(saved.online.players)) this.online.playersMap = new Map(saved.online.players.filter(row => Array.isArray(row) && row.length === 2));
                    }
                    this.currentView = allowedViews.has(saved.currentView) ? saved.currentView : 'home';
                    this._restoredSession = saved;
                } catch (error) {
                    console.warn('Δεν ήταν δυνατή η επαναφορά της προηγούμενης συνεδρίας:', error);
                }
            }

            persistAppState() {
                try {
                    const snapshot = {
                        version: 2,
                        savedAt: Date.now(),
                        currentView: this.currentView,
                        scrollY: Math.max(0, window.scrollY || 0),
                        mode: this.mode,
                        selectedDifficulty: this.selectedDifficulty,
                        selectedCategories: Array.from(this.selectedCategories || []),
                        questionCount: this.questionCount,
                        timeLimit: this.timeLimit,
                        localPlayers: this.localPlayers,
                        soloPlayer: this.soloPlayer || null,
                        gamesPlayed: this.gamesPlayed,
                        soloRecord: this.soloRecord,
                        isDailyChallenge: !!this.isDailyChallenge,
                        dailyChallengeDate: this.dailyChallengeDate,
                        activeQuestionIds: this.activeQuestions.map(q => q.id),
                        unusedQuestionIds: this.unusedQuestionPool.map(q => q.id),
                        currentQuestionIdx: this.currentQuestionIdx,
                        currentTurnPlayerIdx: this.currentTurnPlayerIdx,
                        timeLeft: this.timeLeft,
                        hasAnsweredCurrent: this.hasAnsweredCurrent,
                        lastAnswerIdx: this.lastAnswerIdx,
                        lifelines: this.lifelines,
                        studyAnswers: (this.studyAnswers || []).slice(-2000),
                        studyMatchId: this.studyMatchId,
                        studyMode: this.studyMode,
                        studySaved: this.studySaved,
                        online: {
                            myId: this.online.myId,
                            myName: this.online.myName,
                            myAvatar: this.online.myAvatar,
                            roomCode: this.online.roomCode,
                            isHost: this.online.isHost,
                            category: this.online.category,
                            round: this.online.round,
                            players: Array.from(this.online.playersMap.entries())
                        }
                    };
                    localStorage.setItem('jw_bible_quiz_session_v2', JSON.stringify(snapshot));
                } catch (error) {
                    console.warn('Δεν ήταν δυνατή η αποθήκευση της προόδου:', error);
                }
            }

            async restoreOnlineRoomSession() {
                const saved = this._restoredSession?.online;
                if (!saved?.roomCode || !window.__JW_CLOUD_BRIDGE__?.enabled) return false;
                const roomCode = saved.roomCode;
                this.mode = 'online';
                this.online.roomCode = roomCode;
                this.online.isHost = !!saved.isHost;
                this.online.status = 'lobby';
                this.online.isRestoring = true;
                this.online.restoreView = this._restoredSession.currentView || 'online-lobby';
                this.online.myName = String(saved.myName || this.online.playersMap.get(this.online.myId)?.name || 'Παίκτης').slice(0, 20);
                const me = {
                    ...(this.online.playersMap.get(this.online.myId) || {}),
                    id: this.online.myId,
                    name: this.online.myName,
                    avatar: this.online.myAvatar,
                    isHost: this.online.isHost,
                    lastSeen: Date.now()
                };
                this.online.playersMap.set(me.id, me);
                try {
                    await window.__JW_CLOUD_BRIDGE__.joinRoom(roomCode, this.online.isHost, me);
                } catch (error) {
                    this.online.isRestoring = false;
                    this.online.roomCode = null;
                    this.online.playersMap.clear();
                    this.showToast(error.message || 'Δεν ήταν δυνατή η επανασύνδεση στο προηγούμενο δωμάτιο.', 'warning');
                    return false;
                }
                document.getElementById('online-entry-box')?.classList.add('hidden');
                document.getElementById('online-room-box')?.classList.remove('hidden');
                document.getElementById('online-display-code').textContent = roomCode;
                document.getElementById('online-host-controls')?.classList.toggle('hidden', !this.online.isHost);
                document.getElementById('online-guest-waiting')?.classList.toggle('hidden', this.online.isHost);
                this.renderOnlinePlayersList();
                this.showView('online-lobby', { keepScroll: true });
                this.connectMultiCloudRoom(roomCode);
                this.persistAppState();
                return true;
            }

            restoreNonOnlineSessionView() {
                if (!this._restoredSession || this.mode === 'online') return false;
                const view = this._restoredSession.currentView || 'home';
                if (view === 'game' && this.activeQuestions.length) {
                    this.showView('game', { keepScroll: true });
                    this.renderCurrentQuestion({ restore: true });
                } else if (view === 'results' && this.activeQuestions.length) {
                    this.finishGame({ restore: true });
                } else if (view === 'setup') {
                    this.showView('setup', { keepScroll: true });
                } else {
                    this.showView('home', { keepScroll: true });
                }
                const scrollY = Number(this._restoredSession.scrollY) || 0;
                setTimeout(() => window.scrollTo({ top: scrollY, behavior: 'auto' }), 100);
                return true;
            }

            async init() {
                this.updateSoundButtonUI();
                this.renderHomeStats();
                this.renderSetupControls();
                this.renderOnlineAvatarPicker();
                this.bindKeyboardShortcuts();
                window.addEventListener('beforeunload', () => this.persistAppState());

                // Render the local quiz first; cloud readiness must not block first interaction.
                try { await window.__JW_CLOUD_BRIDGE_READY__; } catch (_) {}

                // Εκκίνηση Firebase Cloud Bridge + συγχρονισμός κατάταξης.
                let cloudReady = false;
                if (window.__JW_CLOUD_BRIDGE__) {
                    cloudReady = await window.__JW_CLOUD_BRIDGE__.init();
                    if (cloudReady) {
                        this.leaderboard.fbUnsubLb = window.__JW_CLOUD_BRIDGE__.subscribeLeaderboard((cloudList) => {
                            this.mergeLeaderboardEntries(cloudList);
                        });
                    }
                }

                this.renderHomeStats();

                // Με F5 δεν επανασυνδέουμε αυτόματα τον παίκτη στο ίδιο δωμάτιο.
                // Τον επιστρέφουμε στην online είσοδο και αφαιρούμε την παλιά συμμετοχή,
                // ώστε να ξαναβάλει τον κωδικό και να μη μένουν ξεχασμένες θέσεις.
                const params = new URLSearchParams(window.location.search);
                const roomParam = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
                const savedRoom = this._restoredSession?.online?.roomCode || null;
                let handledOnlineEntry = false;
                if (savedRoom && this._restoredSession?.mode === 'online') {
                    if (cloudReady) {
                        try { await window.__JW_CLOUD_BRIDGE__.leaveRoom(savedRoom); }
                        catch (error) { console.warn('Η παλιά online συμμετοχή θα καθαριστεί από τον μηχανισμό αδρανών παικτών:', error); }
                    }
                    this.online.roomCode = null;
                    this.online.isHost = false;
                    this.online.status = 'lobby';
                    this.online.playersMap.clear();
                    this.online.isRestoring = false;
                    this.online.wantsRoomRestore = true;
                    this.online.startedMatchKey = null;
                    this.online.failedMatchKey = null;
                    document.getElementById('online-entry-box')?.classList.remove('hidden');
                    document.getElementById('online-room-box')?.classList.add('hidden');
                    const nameInput = document.getElementById('online-player-name');
                    if (nameInput && this.online.myName) nameInput.value = this.online.myName;
                    const joinInput = document.getElementById('online-join-code');
                    if (joinInput) joinInput.value = '';
                    this.mode = 'online';
                    this.showView('online-lobby');
                    this.showToast('Αποσυνδέθηκες από το προηγούμενο δωμάτιο λόγω ανανέωσης. Βάλε ξανά τον κωδικό για να συνδεθείς.', 'info');
                    handledOnlineEntry = true;
                } else if (this._restoredSession?.mode === 'online' && !savedRoom) {
                    document.getElementById('online-entry-box')?.classList.remove('hidden');
                    document.getElementById('online-room-box')?.classList.add('hidden');
                    this.mode = 'online';
                    this.showView('online-lobby', { keepScroll: true });
                    handledOnlineEntry = true;
                }

                if (!handledOnlineEntry) {
                    this.restoreNonOnlineSessionView();
                    if (roomParam.length === 4) {
                        this.selectMode('online');
                        const joinInput = document.getElementById('online-join-code');
                        if (joinInput) joinInput.value = roomParam;
                        this.showToast(`Συμπληρώθηκε ο κωδικός δωματίου ${roomParam}! Γράψτε το όνομά σας και πατήστε Είσοδος.`, 'info');
                    }
                }

                // Το παλιό δημόσιο MQTT leaderboard έχει απενεργοποιηθεί· τα δεδομένα έρχονται από Firestore.
                this.persistAppState();
                if (this._restoredSession && !resumedOnline) {
                    const scrollY = Number(this._restoredSession.scrollY) || 0;
                    setTimeout(() => window.scrollTo({ top: scrollY, behavior: 'auto' }), 120);
                }
            }

            // =================================================================
            // ΠΛΟΗΓΗΣΗ & ΓΕΝΙΚΑ ΒΟΗΘΗΤΙΚΑ
            // =================================================================
            showView(viewName, options = {}) {
                this.currentView = viewName;
                const views = ['home', 'setup', 'online-lobby', 'game', 'results'];
                views.forEach(v => {
                    const el = document.getElementById('view-' + v);
                    if (el) el.classList.toggle('hidden', v !== viewName);
                });
                const homeBtn = document.getElementById('btn-home-nav');
                if (homeBtn) homeBtn.classList.toggle('hidden', viewName === 'home');
                if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
                this.persistAppState();
            }

            confirmGoHome() {
                this.sound.playClick();
                if (this.currentView === 'home') return;
                if (this.currentView === 'game') {
                    this.openConfirmModal(
                        'Έξοδος από το Παιχνίδι;',
                        'Αν επιστρέψετε στην αρχική οθόνη, η πρόοδος του τρέχοντος γύρου θα χαθεί.',
                        () => {
                            this.stopTimer();
                            if (this.mode === 'online') this.leaveOnlineRoom(true);
                            this.renderHomeStats();
                            this.showView('home');
                        }
                    );
                } else {
                    if (this.mode === 'online' && this.online.roomCode) {
                        this.leaveOnlineRoom(true);
                    }
                    this.renderHomeStats();
                    this.showView('home');
                }
            }

            toggleSound() {
                this.sound.enabled = !this.sound.enabled;
                this.updateSoundButtonUI();
                if (this.sound.enabled) this.sound.playClick();
            }

            updateSoundButtonUI() {
                const icon = document.getElementById('sound-icon');
                const label = document.getElementById('sound-label');
                if (icon) icon.textContent = this.sound.enabled ? '🔊' : '🔇';
                if (label) label.textContent = this.sound.enabled ? 'Ήχος' : 'Σίγαση';
            }

            getAllQuestions() {
                return [...BUILTIN_QUESTIONS, ...this.customQuestions];
            }

            getLocalDateKey(date = new Date()) {
                const y = date.getFullYear();
                const m = String(date.getMonth() + 1).padStart(2, '0');
                const d = String(date.getDate()).padStart(2, '0');
                return `${y}-${m}-${d}`;
            }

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
            }

            saveGamificationData(data) {
                try { localStorage.setItem('jw_bible_quiz_gamification_v1', JSON.stringify(data)); }
                catch (error) { console.warn('Δεν αποθηκεύτηκε η τοπική πρόοδος:', error); }
            }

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
            }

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
            }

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
            }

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
            }

            recordGamificationResult(ranking) {
                const data = this.getGamificationData();
                const totalQuestions = this.activeQuestions.length;
                const player = this.mode === 'solo' ? this.soloPlayer
                    : this.mode === 'online' ? (this.online.playersMap?.get(this.online.myId) || ranking.find(p => p.id === this.online.myId) || ranking[0])
                    : ranking[0];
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
            }

            renderHomeStats() {
                const totalEl = document.getElementById('home-total-questions');
                const bestEl = document.getElementById('home-best-score');
                if (totalEl) totalEl.textContent = this.getAllQuestions().length.toLocaleString('el-GR');
                if (bestEl) bestEl.textContent = `${this.soloRecord} π.`;
                this.renderEngagementWidgets();
            }

            showToast(message, type = 'info') {
                const container = document.getElementById('toast-container');
                if (!container) return;
                const colors = {
                    info: 'bg-jw-navy text-white border-white/15',
                    success: 'bg-emerald-600 text-white border-emerald-400/30',
                    error: 'bg-rose-600 text-white border-rose-400/30',
                    warning: 'bg-amber-600 text-white border-amber-400/30'
                };
                const toast = document.createElement('div');
                toast.className = `pointer-events-auto px-4 py-3 rounded-2xl shadow-lg border text-xs sm:text-sm font-bold animate-pop ${colors[type] || colors.info}`;
                toast.textContent = message;
                container.appendChild(toast);
                setTimeout(() => {
                    toast.style.opacity = '0';
                    toast.style.transition = 'opacity 0.25s ease';
                    setTimeout(() => toast.remove(), 260);
                }, 3600);
            }

            openConfirmModal(title, message, onConfirm) {
                const modal = document.getElementById('confirm-modal');
                const titleEl = document.getElementById('confirm-title');
                const msgEl = document.getElementById('confirm-message');
                const okBtn = document.getElementById('confirm-ok-btn');
                const cancelBtn = document.getElementById('confirm-cancel-btn');
                if (!modal) return;

                titleEl.textContent = title;
                msgEl.textContent = message;
                modal.classList.remove('hidden');

                const close = () => modal.classList.add('hidden');
                cancelBtn.onclick = () => { this.sound.playClick(); close(); };
                okBtn.onclick = () => {
                    this.sound.playClick();
                    close();
                    if (typeof onConfirm === 'function') onConfirm();
                };
            }

            openRulesModal() {
                this.sound.playClick();
                document.getElementById('rules-modal')?.classList.remove('hidden');
            }

            closeRulesModal() {
                this.sound.playClick();
                document.getElementById('rules-modal')?.classList.add('hidden');
            }

            bindKeyboardShortcuts() {
                document.addEventListener('keydown', (e) => {
                    if (this.currentView !== 'game') return;
                    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

                    if (!this.hasAnsweredCurrent) {
                        const keyMap = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3, 'α': 0, 'β': 1, 'γ': 2, 'δ': 3 };
                        const k = e.key.toLowerCase();
                        if (k in keyMap) {
                            e.preventDefault();
                            this.submitAnswer(keyMap[k]);
                        }
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        const nextBtn = document.getElementById('btn-next-question');
                        if (nextBtn && !nextBtn.classList.contains('hidden')) {
                            e.preventDefault();
                            this.nextQuestion();
                        }
                    }
                });
            }

            // =================================================================
            // 5. ΡΥΘΜΙΣΕΙΣ ΠΑΙΧΝΙΔΙΟΥ & ΕΠΙΛΟΓΗ ΒΑΘΜΟΥ ΔΥΣΚΟΛΙΑΣ
            // =================================================================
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
            }

            setDifficulty(diffKey) {
                this.sound.playClick();
                this.selectedDifficulty = diffKey;
                this.renderSetupControls();
                this.persistAppState();
            }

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
            }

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
            }

            toggleAllCategories(selectAll) {
                this.sound.playClick();
                this.selectedCategories = selectAll ? new Set(this.categories) : new Set([this.categories[0]]);
                this.renderSetupControls();
            }

            setPresetQuestionCount(num) {
                this.sound.playClick();
                this.questionCount = num;
                this.renderSetupControls();
            }

            setCustomQuestionCount(val) {
                const poolSize = this.getFilteredQuestionsPool().length;
                let num = parseInt(val, 10);
                if (isNaN(num) || num < 3) num = 3;
                if (num > poolSize) num = poolSize;
                this.questionCount = num;
                this.renderSetupControls();
            }

            setTimerLimit(sec) {
                this.sound.playClick();
                this.timeLimit = sec;
                this.renderSetupControls();
            }

            // Τοπικοί Παίκτες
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
            }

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
            }

            removeLocalPlayer(idx) {
                this.sound.playClick();
                if (this.localPlayers.length <= 2) return;
                this.localPlayers.splice(idx, 1);
                this.renderLocalPlayersList();
            }

            cycleLocalPlayerAvatar(idx) {
                this.sound.playClick();
                const current = this.localPlayers[idx].avatar;
                const nextPos = (this.avatars.indexOf(current) + 1) % this.avatars.length;
                this.localPlayers[idx].avatar = this.avatars[nextPos];
                this.renderLocalPlayersList();
            }

            updateLocalPlayerName(idx, val) {
                this.localPlayers[idx].name = val.trim() || `Παίκτης ${idx + 1}`;
            }

            getFilteredQuestionsPool() {
                return this.getAllQuestions().filter(q => {
                    const catOk = this.selectedCategories.has(q.category);
                    const diffOk = this.selectedDifficulty === 'all' || q.difficulty === this.selectedDifficulty;
                    return catOk && diffOk;
                });
            }

            shuffleArray(arr) {
                const copy = [...arr];
                for (let i = copy.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [copy[i], copy[j]] = [copy[j], copy[i]];
                }
                return copy;
            }

            // =================================================================
            // ΠΡΟΣΩΠΙΚΗ ΜΕΛΕΤΗ: ΚΑΤΑΓΡΑΦΗ ΑΠΑΝΤΗΣΕΩΝ & ΠΡΟΤΑΣΕΙΣ
            // =================================================================
            beginStudyTracking() {
                this.studyAnswers = [];
                this.studyMode = this.mode;
                this.studyMatchId = `match_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
                this.studySaveStarted = false;
                this.studySaved = false;
                this.studySavePromise = null;
            }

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
            }

            openPersonalStudy() {
                this.sound.playClick();
                const modal = document.getElementById('personal-study-modal');
                const content = document.getElementById('personal-study-content');
                if (!modal || !content) return;
                modal.classList.remove('hidden');
                content.innerHTML = '<div class="text-center text-sm text-jw-muted py-8">⏳ Φόρτωση της προσωπικής σου μελέτης...</div>';
                this.loadPersonalStudy();
            }

            closePersonalStudy() {
                this.sound.playClick();
                document.getElementById('personal-study-modal')?.classList.add('hidden');
            }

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
            }

            escapeStudyHtml(value) {
                return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
            }

            renderPersonalStudy(data) {
                const content = document.getElementById('personal-study-content');
                if (!content) return;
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
                    <p class="text-[11px] text-jw-muted">Η προσωπική καταγραφή περιλαμβάνει ατομικούς και online αγώνες. Τα στοιχεία συνδέονται με τον ανώνυμο λογαριασμό Firebase αυτού του browser· οι τοπικοί αγώνες ομάδων στην ίδια συσκευή δεν αποδίδονται σε συγκεκριμένο παίκτη.</p>
                    ${dailyPlan}
                    <section class="rounded-3xl border border-slate-200 p-5 space-y-3"><div><h4 class="font-extrabold text-jw-navy">📚 Βιβλία για περισσότερη επανάληψη</h4><p class="text-xs text-jw-muted">Με βάση τις επιδόσεις σου στους πρόσφατους αποθηκευμένους αγώνες.</p></div>${bookHtml}</section>
                    <section class="space-y-3"><div><h4 class="font-extrabold text-jw-navy">📝 Ερωτήσεις που χρειάζονται επανάληψη</h4><p class="text-xs text-jw-muted">Βλέπεις τη δική σου απάντηση, τη σωστή απάντηση και τη βιβλική παραπομπή.</p></div>${mistakeHtml}</section>
                    <div class="flex justify-end"><button type="button" onclick="app.loadPersonalStudy()" class="px-4 py-2.5 rounded-xl bg-jw-light hover:bg-blue-100 text-jw-navy text-xs font-bold">🔄 Ανανέωση στοιχείων</button></div>`;
            }

            // =================================================================
            // 6. ΕΝΑΡΞΗ & ΡΟΗ ΠΑΙΧΝΙΔΙΟΥ
            // =================================================================
            // Όταν επιλέγονται όλα τα θέματα, επιλέγουμε ισορροπημένα διαφορετικούς τύπους ερωτήσεων.
            // Οι παλιές ερωτήσεις χωρίς questionType θεωρούνται πολλαπλής επιλογής.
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

            startLocalOrSoloGame() {
                this.sound.playClick();
                this.isDailyChallenge = false;
                this.dailyChallengeDate = null;
                this.sessionBestStreak = 0;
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
                if (this.mode === 'solo') this.beginStudyTracking();
                else {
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
            }

            renderCurrentQuestion(options = {}) {
                const q = this.activeQuestions[this.currentQuestionIdx];
                if (!q) {
                    this.finishGame();
                    return;
                }

                const restoreAnswered = !!options.restore && this.hasAnsweredCurrent;
                const restoredAnswerIdx = this.lastAnswerIdx;
                if (!restoreAnswered) {
                    this.hasAnsweredCurrent = false;
                    this.lastAnswerIdx = null;
                }

                // Πρόοδος & Μπάρα
                const total = this.activeQuestions.length;
                const currentNum = this.currentQuestionIdx + 1;
                document.getElementById('game-progress-text').textContent = `Ερώτηση ${currentNum} από ${total}`;
                document.getElementById('game-progress-bar').style.width = `${(currentNum / total) * 100}%`;

                // Streak Badge
                const activePlayer = this.getCurrentActivePlayer();
                const streakBadge = document.getElementById('game-streak-badge');
                if (activePlayer && activePlayer.streak >= 2) {
                    streakBadge.textContent = `🔥 Σερί x${activePlayer.streak}`;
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
                document.getElementById('game-q-category').textContent = `📖 ${q.category}`;
                const qDiffEl = document.getElementById('game-q-difficulty');
                const dMeta = this.difficultyMeta[q.difficulty] || this.difficultyMeta.medium;
                if (qDiffEl) {
                    qDiffEl.textContent = dMeta.label;
                    qDiffEl.className = `px-3 py-1.5 rounded-full text-xs font-extrabold ${dMeta.badgeCls}`;
                }
                const typeLabel = q.questionType === 'riddle' ? '🕵️ ΓΡΙΦΟΣ ΠΡΟΣΩΠΟΥ · '
                    : q.questionType === 'scenario' ? '💡 ΠΡΑΚΤΙΚΗ ΕΦΑΡΜΟΓΗ · '
                    : q.questionType === 'true_false' ? '⚖️ ΣΩΣΤΟ / ΛΑΘΟΣ · '
                    : q.questionType === 'fill_blank' ? '✍️ ΣΥΜΠΛΗΡΩΣΗ ΚΕΝΟΥ · '
                    : q.questionType === 'image_choice' ? '🖼️ ΕΡΩΤΗΣΗ ΜΕ ΕΙΚΟΝΑ · ' : '';
                document.getElementById('game-question-text').textContent = typeLabel + q.question;
                const imageWrap = document.getElementById('game-question-image-wrapper');
                const questionImage = document.getElementById('game-question-image');
                if (imageWrap && questionImage) {
                    const imagePath = typeof q.image === 'string' && /^\/images\/[a-z0-9._-]+\.svg$/i.test(q.image) ? q.image : '';
                    if (imagePath) {
                        questionImage.src = imagePath;
                        questionImage.alt = String(q.imageAlt || 'Ενδεικτική βιβλική εικονογράφηση').slice(0, 180);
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
                document.getElementById('lifeline-5050').disabled = this.lifelines.fifty;
                document.getElementById('lifeline-hint').disabled = this.lifelines.hint;
                document.getElementById('lifeline-swap').disabled = this.lifelines.swap || this.unusedQuestionPool.length === 0;

                // Επιλογές Απάντησης
                const letters = ['Α', 'Β', 'Γ', 'Δ'];
                const optionsGrid = document.getElementById('game-options-grid');
                optionsGrid.innerHTML = q.options.map((optText, idx) => `
                    <button type="button" id="opt-btn-${idx}" onclick="app.submitAnswer(${idx})"
                        class="group w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-jw-blue bg-white hover:bg-jw-light/50 text-left transition-all active:scale-[0.98] flex items-center gap-3.5 shadow-2xs">
                        <span class="w-9 h-9 rounded-xl bg-jw-light group-hover:bg-jw-blue group-hover:text-white text-jw-navy font-black text-sm flex items-center justify-center shrink-0 transition-colors">
                            ${letters[idx]}
                        </span>
                        <span class="font-bold text-sm sm:text-base text-slate-800 leading-snug">${optText}</span>
                        <span class="answer-state-icon" aria-hidden="true"></span>
                    </button>
                `).join('');

                if (restoreAnswered) {
                    this.restoreAnsweredQuestionUI(restoredAnswerIdx);
                } else {
                    this.startTimer(options.restore ? this.timerResumeSeconds : null);
                }
                this.timerResumeSeconds = null;
                this.persistAppState();
            }

            restoreAnsweredQuestionUI(selectedIdx) {
                const q = this.activeQuestions[this.currentQuestionIdx];
                if (!q) return;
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
                document.getElementById('game-feedback-title').textContent = isCorrect ? 'Η σωστή απάντηση καταγράφηκε.' : 'Δείτε τη σωστή απάντηση:';
                document.getElementById('game-feedback-ref').textContent = `📖 ${q.reference || 'Βιβλική αναφορά'}`;
                document.getElementById('game-feedback-explanation').textContent = q.explanation || `Η σωστή απάντηση είναι: ${q.options[correctIdx]}.`;
                const nextBtn = document.getElementById('btn-next-question');
                const waitStatus = document.getElementById('game-online-wait-status');
                if (this.mode === 'online') {
                    nextBtn.classList.add('hidden');
                    waitStatus.classList.remove('hidden');
                    waitStatus.textContent = 'Η απάντησή σου έχει διατηρηθεί. Περιμένουμε τους υπόλοιπους παίκτες…';
                } else {
                    waitStatus.classList.add('hidden');
                    nextBtn.classList.remove('hidden');
                    nextBtn.textContent = this.currentQuestionIdx + 1 >= this.activeQuestions.length ? '🏆 Δείτε τα Αποτελέσματα →' : 'Επόμενη Ερώτηση →';
                }
            }

            getOnlinePlayersArray() {
                return Array.from(this.online.playersMap.values());
            }

            getOnlineActivePlayersArray() {
                const now = Date.now();
                const activeWindowMs = 60000; // Firebase presence heartbeat runs every 8 seconds.
                return this.getOnlinePlayersArray().filter(p => {
                    const lastSeen = Number(p.lastSeen);
                    return Number.isFinite(lastSeen) && lastSeen > 0 && now - lastSeen <= activeWindowMs;
                });
            }

            getCurrentActivePlayer() {
                if (this.mode === 'solo') return this.soloPlayer;
                if (this.mode === 'local') return this.localPlayers[this.currentTurnPlayerIdx];
                if (this.mode === 'online') return this.online.playersMap.get(this.online.myId) || null;
                return null;
            }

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
            }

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
                timerText.textContent = `${this.timeLeft}δ`;
                timerBar.style.width = '100%';

                this.timerInterval = setInterval(() => {
                    this.timeLeft -= 1;
                    const pct = Math.max(0, (this.timeLeft / this.timeLimit) * 100);
                    timerText.textContent = `${Math.max(0, this.timeLeft)}δ`;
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
            }

            stopTimer() {
                if (this.timerInterval) {
                    clearInterval(this.timerInterval);
                    this.timerInterval = null;
                }
            }

            useLifeline5050() {
                if (this.hasAnsweredCurrent || this.lifelines.fifty) return;
                this.lifelines.fifty = true;
                this.sound.playLifeline();
                document.getElementById('lifeline-5050').disabled = true;

                const q = this.activeQuestions[this.currentQuestionIdx];
                const wrongIndices = q.options.map((_, i) => i).filter(i => i !== q.correct);
                const toHide = this.shuffleArray(wrongIndices).slice(0, Math.min(2, wrongIndices.length));

                toHide.forEach(idx => {
                    const btn = document.getElementById(`opt-btn-${idx}`);
                    if (btn) {
                        btn.disabled = true;
                        btn.classList.add('opacity-25', 'pointer-events-none', 'line-through');
                    }
                });
                this.showToast('✂️ 50:50: Αφαιρέθηκαν 2 λανθασμένες απαντήσεις!', 'info');
            }

            useLifelineHint() {
                if (this.hasAnsweredCurrent || this.lifelines.hint) return;
                this.lifelines.hint = true;
                this.sound.playLifeline();
                document.getElementById('lifeline-hint').disabled = true;

                const q = this.activeQuestions[this.currentQuestionIdx];
                const bookName = (q.reference || '').replace(/\s+\d+.*$/, '').trim() || 'Αγία Γραφή';
                const banner = document.getElementById('game-hint-banner');
                const text = document.getElementById('game-hint-text');
                if (text) text.textContent = `Υπόδειξη Γραφής: Ανατρέξτε στο βιβλίο «${bookName}»`;
                if (banner) banner.classList.remove('hidden');
            }

            useLifelineSwap() {
                if (this.hasAnsweredCurrent || this.lifelines.swap || this.unusedQuestionPool.length === 0) return;
                this.lifelines.swap = true;
                this.sound.playLifeline();
                const replacement = this.unusedQuestionPool.shift();
                this.activeQuestions[this.currentQuestionIdx] = replacement;
                this.showToast('⏩ Η ερώτηση αντικαταστάθηκε με νέα!', 'info');
                this.renderCurrentQuestion();
            }

            submitAnswer(selectedIdx) {
                if (this.hasAnsweredCurrent) return;
                selectedIdx = Number.isInteger(selectedIdx) ? selectedIdx : -1;
                this.hasAnsweredCurrent = true;
                this.lastAnswerIdx = selectedIdx;
                this.stopTimer();

                const q = this.activeQuestions[this.currentQuestionIdx];
                const correctIdx = Number(q.correct);
                const isCorrect = selectedIdx === correctIdx;
                const player = this.getCurrentActivePlayer();
                if (['solo', 'online'].includes(this.mode)) {
                    this.studyAnswers.push({
                        questionId: String(q.id ?? this.currentQuestionIdx).slice(0, 80),
                        question: String(q.question || '').slice(0, 500),
                        options: Array.isArray(q.options) ? q.options.slice(0, 4).map(x => String(x || '').slice(0, 180)) : [],
                        selectedIdx: Number.isInteger(selectedIdx) ? selectedIdx : -1,
                        correctIdx,
                        selectedAnswer: selectedIdx >= 0 ? String(q.options?.[selectedIdx] || '') : 'Δεν απαντήθηκε (έληξε ο χρόνος)',
                        correctAnswer: String(q.options?.[correctIdx] || ''),
                        reference: String(q.reference || '').slice(0, 100),
                        explanation: String(q.explanation || '').slice(0, 500),
                        category: String(q.category || '').slice(0, 100),
                        difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
                        isCorrect
                    });
                }
                const diffMult = (this.difficultyMeta[q.difficulty]?.mult) || 1.0;

                let pointsEarned = 0;
                if (isCorrect) {
                    const speedBonus = this.timeLimit > 0 ? Math.round((this.timeLeft / this.timeLimit) * 50) : 25;
                    const newStreak = (player ? player.streak : 0) + 1;
                    const streakBonus = newStreak >= 2 ? 25 : 0;
                    pointsEarned = Math.round((100 + speedBonus + streakBonus) * diffMult);

                    if (player) {
                        player.score += pointsEarned;
                        player.streak = newStreak;
                        player.correct += 1;
                    }
                    this.sessionBestStreak = Math.max(Number(this.sessionBestStreak) || 0, newStreak);
                    this.sound.playCorrect(player ? player.streak : 1);
                } else {
                    if (player) player.streak = 0;
                    this.sound.playWrong();
                }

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
                    fbTitle.textContent = `Σωστά! +${pointsEarned} πόντοι`;
                    fbTitle.className = 'font-extrabold text-base sm:text-lg text-emerald-800';
                } else {
                    fbBox.classList.add('border-rose-300', 'bg-rose-50/70');
                    fbIcon.textContent = selectedIdx === -1 ? '⏰' : '📖';
                    fbTitle.textContent = selectedIdx === -1 ? 'Έληξε ο χρόνος!' : 'Όχι ακριβώς — Δείτε τη Γραφή:';
                    fbTitle.className = 'font-extrabold text-base sm:text-lg text-rose-800';
                }

                fbRef.textContent = `📖 ${q.reference}`;
                fbExp.textContent = q.explanation || `Η σωστή απάντηση είναι: ${q.options[correctIdx]}.`;

                const nextBtn = document.getElementById('btn-next-question');
                const waitStatus = document.getElementById('game-online-wait-status');
                this.persistAppState();

                if (this.mode === 'online') {
                    nextBtn.classList.add('hidden');
                    waitStatus.classList.remove('hidden');
                    waitStatus.textContent = '⏳ Η απάντησή σας καταχωρίστηκε. Περιμένουμε να ολοκληρώσουν και οι υπόλοιποι παίκτες...';
                    // The answer event is the authoritative acknowledgement. The server
                    // persists the answer marker and score atomically before advancing.
                    this.broadcastRoomEvent({ type: 'PLAYER_ANSWERED', player: player }).then(accepted => {
                        if (accepted) this.maybeAdvanceOnlineQuestion();
                    });
                } else {
                    waitStatus.classList.add('hidden');
                    nextBtn.classList.remove('hidden');
                    nextBtn.textContent = this.currentQuestionIdx + 1 >= this.activeQuestions.length
                        ? '🏆 Δείτε τα Αποτελέσματα →'
                        : 'Επόμενη Ερώτηση →';
                }
            }

            maybeAdvanceOnlineQuestion() {
                if (this.mode !== 'online' || !this.online.isHost || this.online.status !== 'playing' || this.online.advancing || this.online.advanceRequestInFlight) return;
                const players = this.getOnlineActivePlayersArray();
                if (!players.length) return;
                // Wait for every recently connected player; stale roster entries are ignored.
                if (players.some(p => Number(p.answeredQIdx ?? -1) < this.currentQuestionIdx)) return;
                this.online.advancing = true;
                // The server validates every active player's answer before accepting the next step.
                this.nextQuestion();
            }

            async nextQuestion() {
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
                            // Ask the server first. Do not show results unless it confirms everyone is done.
                            const accepted = await this.broadcastRoomEvent({ type: 'FINISH_GAME', players: playersList });
                            if (!accepted) return;
                            // FINISH_GAME atomically marks the room finished on the server.
                            this.currentQuestionIdx = nextIdx;
                            this.online.status = 'finished';
                            this.finishGame();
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
                        this.renderCurrentQuestion();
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
            }

            // =================================================================
            // 7. ΟΛΟΚΛΗΡΩΣΗ ΠΑΙΧΝΙΔΙΟΥ & ΔΗΜΟΣΙΕΥΣΗ ΣΤΟ ΠΑΓΚΟΣΜΙΟ LEADERBOARD
            // =================================================================
            finishGame(options = {}) {
                // Firebase may deliver FINISH_GAME more than once (event + room state).
                // Render results and play end effects only once per game.
                if (this.online && this.mode === 'online') {
                    if (this.online.finishHandled) return;
                    this.online.finishHandled = true;
                    this.online.status = 'finished';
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
                    const totalQ = this.activeQuestions.length;
                    const accuracy = totalQ > 0 ? Math.round((p.correct / totalQ) * 100) : 0;
                    document.getElementById('results-title').textContent = accuracy >= 70 ? 'Εξαιρετική Επίδοση!' : 'Πολύ Καλή Προσπάθεια!';
                    document.getElementById('results-subtitle').textContent = `Συγκεντρώσατε ${p.score} πόντους (${p.correct}/${totalQ} σωστές απαντήσεις)`;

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
                                    <div class="text-xs text-jw-muted">${p.correct} σωστές απαντήσεις</div>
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
		
                const totalQ = this.activeQuestions.length;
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
            }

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
                const totalQ = Math.max(1, this.activeQuestions.length);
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
                    mode: this.mode === 'online' ? 'online' : 'solo',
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
            }

            async playAgainSameSettings() {
                this.sound.playClick();
                if (this.mode === 'online') {
                    await this.rematchOnlineRoom();
                } else {
                    this.startLocalOrSoloGame();
                }
            }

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

            // =================================================================
            // 8. ONLINE ΔΩΜΑΤΙΟ (MULTI-BROKER WSS MQTT + RETAINED STATE + FB)
            // =================================================================
            hideOnlineCountdown() {
                if (this.online.countdownTimer) clearInterval(this.online.countdownTimer);
                if (this.online.countdownTimeout) clearTimeout(this.online.countdownTimeout);
                this.online.countdownTimer = null;
                this.online.countdownTimeout = null;
                this.online.countdownKey = null;
                document.getElementById('online-countdown-overlay')?.classList.add('hidden');
            }

            getOnlineMatchKey(questionIds) {
                // A match is unique per room round, not per snapshot payload.
                // Firestore state and START_GAME events can deliver the question IDs
                // in separate updates; they must never start competing countdowns.
                return `${this.online.roomCode || 'room'}:${this.online.round || 1}`;
            }

            scheduleOnlineStart(questionIds, timeLimit, difficulty, startIdx = 0, category = 'all', countdownUntil = 0, immediate = false) {
                if (!Array.isArray(questionIds) || !questionIds.length) return;
                const key = this.getOnlineMatchKey(questionIds);
                if (this.online.startedMatchKey === key || this.online.failedMatchKey === key || this.online.countdownKey === key) return;

                // Cancel only an older round's timer. Duplicate updates for this round
                // are ignored by the stable room+round key above.
                this.hideOnlineCountdown();
                this.online.countdownKey = key;

                const suppliedStart = Number(countdownUntil);
                const startAt = immediate
                    ? Date.now()
                    : (Number.isFinite(suppliedStart) && suppliedStart > Date.now()
                        ? suppliedStart
                        : Date.now() + 3000);

                let completed = false;
                const finishStart = () => {
                    if (completed || this.online.countdownKey !== key) return;
                    completed = true;
                    if (this.online.countdownTimer) clearInterval(this.online.countdownTimer);
                    if (this.online.countdownTimeout) clearTimeout(this.online.countdownTimeout);
                    this.online.countdownTimer = null;
                    this.online.countdownTimeout = null;
                    this.online.countdownKey = null;

                    const overlay = document.getElementById('online-countdown-overlay');
                    overlay?.classList.add('hidden');

                    // Mark the round as started only after the local question bank
                    // has successfully resolved every question ID.
                    const started = this.startOnlineGameFromIds(
                        questionIds, timeLimit, difficulty, startIdx, category
                    );
                    if (started === true) {
                        this.online.startedMatchKey = key;
                    } else {
                        this.online.startedMatchKey = null;
                        this.online.failedMatchKey = key;
                        this.online.status = 'lobby';
                        this.stopTimer();
                        this.showView('online-lobby');
                    }
                };

                const overlay = document.getElementById('online-countdown-overlay');
                const numberEl = document.getElementById('online-countdown-number');
                const headingEl = overlay?.querySelector('.text-sm');
                const updateNumber = () => {
                    if (completed || this.online.countdownKey !== key) {
                        if (this.online.countdownTimer) clearInterval(this.online.countdownTimer);
                        this.online.countdownTimer = null;
                        return;
                    }
                    const msLeft = startAt - Date.now();
                    if (msLeft <= 0) {
                        finishStart();
                        return;
                    }
                    overlay?.classList.remove('hidden');
                    if (headingEl) headingEl.textContent = 'Ετοιμαστείτε!';
                    if (numberEl) {
                        numberEl.textContent = String(Math.max(1, Math.min(3, Math.ceil(msLeft / 1000))));
                    }
                };

                updateNumber();
                if (!completed) {
                    this.online.countdownTimer = setInterval(updateNumber, 50);
                    // Watchdog fallback: the interval itself also calls finishStart,
                    // so throttled browser timers cannot leave the overlay stuck at 1.
                    this.online.countdownTimeout = setTimeout(finishStart, Math.max(0, startAt - Date.now()) + 250);
                }
            }

            renderOnlineAvatarPicker() {
                const container = document.getElementById('online-player-avatar-picker');
                if (!container) return;
                container.innerHTML = this.avatars.map(av => {
                    const selected = this.online.myAvatar === av;
                    return `
                        <button type="button" onclick="app.selectOnlineAvatar('${av}')"
                            class="w-11 h-11 rounded-xl text-2xl flex items-center justify-center border-2 transition active:scale-90 ${selected ? 'border-jw-blue bg-jw-light scale-105' : 'border-slate-200 bg-white hover:border-slate-300'}">
                            ${av}
                        </button>
                    `;
                }).join('');
            }

            selectOnlineAvatar(av) {
                this.sound.playClick();
                this.online.myAvatar = av;
                this.renderOnlineAvatarPicker();
            }

            getOnlinePlayerName() {
                const input = document.getElementById('online-player-name');
                const val = (input?.value || '').trim();
                return val || 'Παίκτης ' + Math.floor(10 + Math.random() * 89);
            }

            createOnlineRoom() {
                if (this.online.joinInFlight) return;
                this.sound.playClick();
                const name = this.getOnlinePlayerName();
                const code = String(Math.floor(1000 + Math.random() * 9000));
                this.enterOnlineRoom(code, true, name);
            }

            joinOnlineRoom() {
                if (this.online.joinInFlight) return;
                this.sound.playClick();
                const codeInput = document.getElementById('online-join-code');
                const code = (codeInput?.value || '').replace(/\D/g, '').slice(0, 4);
                if (code.length !== 4) {
                    this.showToast('Πληκτρολογήστε τον 4ψήφιο κωδικό δωματίου (π.χ. 4829).', 'warning');
                    codeInput?.focus();
                    return;
                }
                const name = this.getOnlinePlayerName();
                this.enterOnlineRoom(code, false, name);
            }

            async enterOnlineRoom(roomCode, isHost, playerName) {
                if (this.online.joinInFlight) return;
                this.online.joinInFlight = true;
                const actionButtons = [document.getElementById('btn-online-create-room'), document.getElementById('btn-online-join-room')].filter(Boolean);
                const originalLabels = actionButtons.map(btn => btn.innerHTML);
                actionButtons.forEach(btn => { btn.disabled = true; btn.classList.add('opacity-60'); btn.innerHTML = '⏳ Σύνδεση…'; });
                try {
                    // The page can be interactive before Firebase anonymous sign-in finishes.
                    // Wait for the bridge and share a single initialization request.
                    try { await window.__JW_CLOUD_BRIDGE_READY__; } catch (_) {}
                    const bridge = window.__JW_CLOUD_BRIDGE__;
                    if (!bridge) throw new Error('Η σύνδεση online δεν είναι ακόμη έτοιμη. Δοκίμασε ξανά σε λίγα δευτερόλεπτα.');
                    if (!bridge.enabled) await bridge.init();
                    if (!bridge.enabled) throw new Error('Δεν ολοκληρώθηκε η σύνδεση Firebase. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.');

                    this.cleanupOnlineConnections();
                    this.online.roomCode = roomCode;
                    this.online.isHost = !!isHost;
                    this.online.status = 'lobby';
                    this.online.round = Math.max(1, this.online.round || 1);
                    this.online.startedMatchKey = null;
                    this.online.failedMatchKey = null;
                    this.online.countdownUntil = 0;
                    this.online.myName = playerName;
                    this.online.playersMap.clear();
                    this.online.seenMsgIds.clear();

                    const me = {
                        id: this.online.myId,
                        name: playerName,
                        avatar: this.online.myAvatar,
                        score: 0,
                        streak: 0,
                        correct: 0,
                        isHost: !!isHost,
                        answeredQIdx: -1,
                        lastSeen: Date.now()
                    };
                    this.online.playersMap.set(me.id, me);
                    const joinResult = await bridge.joinRoom(roomCode, isHost, me);
                    // The server is authoritative: a host who refreshed and re-entered
                    // the room with its code must regain host controls.
                    this.online.isHost = joinResult?.isHost === true;
                    me.isHost = this.online.isHost;
                    this.online.isRestoring = !!this.online.wantsRoomRestore;
                    this.online.wantsRoomRestore = false;

                    document.getElementById('online-entry-box')?.classList.add('hidden');
                    document.getElementById('online-room-box')?.classList.remove('hidden');
                    document.getElementById('online-display-code').textContent = roomCode;
                    document.getElementById('online-host-controls')?.classList.toggle('hidden', !this.online.isHost);
                    document.getElementById('online-guest-waiting')?.classList.toggle('hidden', this.online.isHost);

                    this.renderOnlinePlayersList();
                    this.connectMultiCloudRoom(roomCode);
                    this.persistAppState();
                } catch (error) {
                    // A timed-out request may have reached the server; best-effort cleanup
                    // prevents a phantom player from occupying a slot.
                    try { if (window.__JW_CLOUD_BRIDGE__?.enabled) await window.__JW_CLOUD_BRIDGE__.leaveRoom(roomCode); } catch (_) {}
                    this.online.roomCode = null;
                    this.online.isHost = false;
                    this.online.playersMap.clear();
                    this.showToast(error.message || 'Δεν ήταν δυνατή η είσοδος στο δωμάτιο. Δοκίμασε ξανά.', 'warning');
                } finally {
                    this.online.joinInFlight = false;
                    actionButtons.forEach((btn, index) => {
                        btn.disabled = false;
                        btn.classList.remove('opacity-60');
                        btn.innerHTML = originalLabels[index];
                    });
                }
            }

            connectMultiCloudRoom(roomCode) {
                const badge = document.getElementById('online-connection-badge');
                const brokersText = document.getElementById('online-active-brokers-text');
                if (badge) {
                    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold';
                    badge.textContent = '🟡 Σύνδεση με Firebase...';
                }
                if (!window.__JW_CLOUD_BRIDGE__?.enabled) {
                    if (badge) badge.textContent = '🔴 Απαιτείται Firebase';
                    return;
                }
                this.online.fbUnsubRoom = window.__JW_CLOUD_BRIDGE__.subscribeRoom(roomCode, data => this.handleIncomingRoomPayload(data));
                this.online.activeBrokersCount = 1;
                if (badge) {
                    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold';
                    badge.textContent = '🟢 Συνδεδεμένο Live';
                }
                if (brokersText) brokersText.textContent = 'Κωδικός Δωματίου (Firebase Live):';
                this.forceSyncOnlinePresence();
                this.online.heartbeatTimer = setInterval(() => {
                    if (this.online.roomCode) this.publishMyRetainedPresence();
                }, 8000);
            }

            forceSyncOnlinePresence() {
                this.publishMyRetainedPresence();
                if (this.online.isHost) {
                    this.publishRetainedRoomState();
                } else {
                    this.broadcastRoomEvent({
                        type: 'JOIN_REQUEST',
                        player: this.online.playersMap.get(this.online.myId)
                    });
                }
            }

            // Κάθε παίκτης γράφει τη δική του παρουσία σε Retained Topic (μηδενικά race conditions!)
            publishMyRetainedPresence() {
                if (!this.online.roomCode) return;
                const me = this.online.playersMap.get(this.online.myId);
                if (!me || !window.__JW_CLOUD_BRIDGE__?.enabled) return;
                me.lastSeen = Date.now();
                return window.__JW_CLOUD_BRIDGE__.updatePresence(this.online.roomCode, me).catch(error => { console.warn('Presence update:', error); throw error; });
            }

            // Ο Host διατηρεί την επίσημη κατάσταση του δωματίου σε Retained Topic
            async publishRetainedRoomState() {
                if (!this.online.roomCode || !this.online.isHost || !window.__JW_CLOUD_BRIDGE__?.enabled) return false;
                const statePayload = {
                    status: this.online.status,
                    questionIds: this.activeQuestions.map(q => q.id),
                    currentQuestionIdx: this.currentQuestionIdx,
                    timeLimit: this.timeLimit,
                    difficulty: this.selectedDifficulty,
                    category: this.online.category || 'all',
                    round: this.online.round || 1,
                    countdownUntil: this.online.countdownUntil || 0
                };
                try {
                    await window.__JW_CLOUD_BRIDGE__.writeRoom(this.online.roomCode, statePayload);
                    return true;
                } catch (error) {
                    this.showToast(error.message || 'Αποτυχία συγχρονισμού δωματίου.', 'warning');
                    return false;
                }
            }

            async broadcastRoomEvent(eventObj) {
                if (!this.online.roomCode || !window.__JW_CLOUD_BRIDGE__?.enabled) return false;
                const envelope = {
                    ...eventObj,
                    msgId: `ev_${this.online.myId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    senderId: this.online.myId
                };
                try {
                    await window.__JW_CLOUD_BRIDGE__.publishRoomEvent(this.online.roomCode, envelope);
                    return true;
                } catch (error) {
                    this.showToast(error.message || 'Αποτυχία αποστολής online συμβάντος.', 'warning');
                    return false;
                }
            }

            handleIncomingRoomPayload(msg) {
                if (!msg || typeof msg !== 'object') return;
                if (msg.msgId) {
                    if (this.online.seenMsgIds.has(msg.msgId)) return;
                    this.online.seenMsgIds.add(msg.msgId);
                    if (this.online.seenMsgIds.size > 400) {
                        const first = this.online.seenMsgIds.values().next().value;
                        this.online.seenMsgIds.delete(first);
                    }
                }
                if (msg.senderId === this.online.myId) return;

                if (msg.type === 'PLAYER_PRESENCE' || msg.type === 'JOIN_REQUEST') {
                    const p = msg.player;
                    if (p && p.id) {
                        const isNew = !this.online.playersMap.has(p.id);
                        const existing = this.online.playersMap.get(p.id) || {};
                        this.online.playersMap.set(p.id, { ...existing, ...p, lastSeen: Date.now() });
                        if (isNew) {
                            this.sound.playClick();
                            this.showToast(`👋 Ο/Η ${p.name} συνδέθηκε στο δωμάτιο!`, 'success');
                            if (this.online.isHost) this.publishRetainedRoomState();
                        }
                        this.renderOnlinePlayersList();
                        if (this.currentView === 'game') this.renderScoreboardStrip();
                        this.persistAppState();
                    }
                } else if (msg.type === 'ROOM_STATE') {
                    const incomingRound = Number(msg.round) || 1;
                    const isNewRound = incomingRound > (Number(this.online.round) || 1);
                    if (isNewRound) {
                        this.hideOnlineCountdown();
                        this.online.round = incomingRound;
                        this.online.finishHandled = false;
                        this.online.startedMatchKey = null;
                        this.online.failedMatchKey = null;
                        this.online.status = 'lobby';
                        this.online.countdownUntil = 0;
                        this.activeQuestions = [];
                        this.unusedQuestionPool = [];
                        this.currentQuestionIdx = 0;
                        this.hasAnsweredCurrent = false;
                        this.lastAnswerIdx = null;
                        this.studyAnswers = [];
                        this.studyMatchId = null;
                        this.studyMode = null;
                        this.studySaveStarted = false;
                        this.studySaved = false;
                        this.studySavePromise = null;
                        if (this.currentView === 'results' || this.currentView === 'game') this.showView('online-lobby');
                    } else {
                        this.online.round = incomingRound;
                    }

                    if (Array.isArray(msg.players)) {
                        const authoritativePlayers = new Map();
                        for (const p of msg.players) {
                            if (p && p.id) {
                                const prev = this.online.playersMap.get(p.id) || {};
                                authoritativePlayers.set(p.id, { ...prev, ...p });
                            }
                        }
                        this.online.playersMap = authoritativePlayers;
                        // The room document is authoritative, including the local player's score.
                        this.renderOnlinePlayersList();
                        if (this.currentView === 'game') this.renderScoreboardStrip();
                    }

                    const stateIdx = Number.isInteger(msg.currentQuestionIdx) ? msg.currentQuestionIdx : 0;
                    if (msg.status === 'playing' && Array.isArray(msg.questionIds) && msg.questionIds.length > 0) {
                        this.online.status = 'playing';
                        this.online.countdownUntil = Number(msg.countdownUntil) || 0;
                        if (this.online.isRestoring) {
                            const savedIdx = Number(this._restoredSession?.currentQuestionIdx);
                            if (Number.isInteger(savedIdx) && savedIdx !== stateIdx) {
                                this.hasAnsweredCurrent = false;
                                this.lastAnswerIdx = null;
                                this.timerResumeSeconds = Number(msg.timeLimit) || 25;
                            }
                            this.online.isRestoring = false;
                            const key = this.getOnlineMatchKey(msg.questionIds);
                            this.online.startedMatchKey = key;
                            this.startOnlineGameFromIds(msg.questionIds, msg.timeLimit, msg.difficulty, stateIdx, msg.category || 'all', { preserveScores: true, preserveStudy: true, restore: true });
                        } else if (this.currentView !== 'game') {
                            this.scheduleOnlineStart(msg.questionIds, msg.timeLimit, msg.difficulty, stateIdx, msg.category || 'all', msg.countdownUntil);
                        } else if (stateIdx > this.currentQuestionIdx && stateIdx < this.activeQuestions.length) {
                            // Recover a missed NEXT_QUESTION event from the authoritative room document.
                            this.currentQuestionIdx = stateIdx;
                            this.online.advancing = false;
                            this.renderCurrentQuestion();
                        } else if (this.currentView === 'game') {
                            this.renderScoreboardStrip();
                        }
                        this.maybeAdvanceOnlineQuestion();
                    } else if (msg.status === 'finished') {
                        this.online.status = 'finished';
                        this.hideOnlineCountdown();
                        if (this.online.isRestoring && Array.isArray(msg.questionIds) && msg.questionIds.length) {
                            this.online.isRestoring = false;
                            const byId = new Map(this.getAllQuestions().map(q => [String(q.id), q]));
                            const restoredQuestions = msg.questionIds.map(id => byId.get(String(id))).filter(Boolean);
                            if (restoredQuestions.length === msg.questionIds.length) {
                                this.activeQuestions = restoredQuestions;
                                this.timeLimit = Number(msg.timeLimit) || this.timeLimit || 25;
                                this.selectedDifficulty = msg.difficulty || this.selectedDifficulty || 'all';
                                this.online.category = msg.category || 'all';
                                this.currentQuestionIdx = Math.max(0, Math.min(restoredQuestions.length, stateIdx));
                                this.online.finishHandled = false;
                                this.finishGame({ restore: true });
                            } else {
                                this.showToast('Ο αγώνας ολοκληρώθηκε, αλλά λείπουν ερωτήσεις από αυτή τη συσκευή.', 'warning');
                                this.showView('online-lobby');
                            }
                        } else if (this.mode === 'online' && this.currentView === 'game') {
                            this.finishGame();
                        }
                    } else if (msg.status === 'lobby') {
                        // Ignore a delayed lobby snapshot after this round has already
                        // transitioned to playing. Otherwise it can cancel the countdown
                        // or return the player to the waiting screen.
                        if (this.online.status === 'playing' || this.online.countdownKey) {
                            return;
                        }
                        this.online.status = 'lobby';
                        this.hideOnlineCountdown();
                        if (this.currentView === 'results' || this.currentView === 'game') this.showView('online-lobby');
                        if (this.online.isRestoring) this.online.isRestoring = false;
                    }
                    this.persistAppState();
                } else if (msg.type === 'START_GAME' && Array.isArray(msg.questionIds) && this.online.status !== 'finished') {
                    this.online.status = 'playing';
                    if (this.online.isRestoring) {
                        this.online.isRestoring = false;
                        const key = this.getOnlineMatchKey(msg.questionIds);
                        this.online.startedMatchKey = key;
                        this.startOnlineGameFromIds(msg.questionIds, msg.timeLimit, msg.difficulty, 0, msg.category || 'all', { preserveScores: true, preserveStudy: true, restore: true });
                    } else if (this.currentView !== 'game') {
                        this.scheduleOnlineStart(msg.questionIds, msg.timeLimit, msg.difficulty, 0, msg.category || 'all', msg.countdownUntil);
                    }
                } else if (msg.type === 'PLAYER_ANSWERED' && msg.player) {
                    const p = msg.player;
                    if (p.id) {
                        this.online.playersMap.set(p.id, { ...this.online.playersMap.get(p.id), ...p });
                        this.renderScoreboardStrip();
                        this.maybeAdvanceOnlineQuestion();
                        this.persistAppState();
                    }
                } else if (msg.type === 'NEXT_QUESTION') {
                    if (Array.isArray(msg.players)) {
                        for (const p of msg.players) {
                            if (p && p.id) this.online.playersMap.set(p.id, { ...this.online.playersMap.get(p.id), ...p });
                        }
                    }
                    const nextIdx = Number(msg.qIdx);
                    if (Number.isInteger(nextIdx) && nextIdx > this.currentQuestionIdx && nextIdx < this.activeQuestions.length) {
                        this.currentQuestionIdx = nextIdx;
                        this.online.advancing = false;
                        this.renderCurrentQuestion();
                    }
                } else if (msg.type === 'FINISH_GAME') {
                    if (Array.isArray(msg.players)) {
                        for (const p of msg.players) {
                            if (p && p.id) this.online.playersMap.set(p.id, { ...this.online.playersMap.get(p.id), ...p });
                        }
                    }
                    this.online.status = 'finished';
                    this.hideOnlineCountdown();
                    this.persistAppState();
                    this.finishGame();
                }
            }

            startOnlineGameFromIds(questionIds, timeLimit, difficulty, startIdx = 0, category = 'all', options = {}) {
                // Firestore stores question IDs as strings. Built-in IDs may be numbers,
                // while additional/custom IDs are strings, so normalize both sides.
                const byId = new Map(this.getAllQuestions().map(q => [String(q.id), q]));
                const resolved = questionIds.map(id => byId.get(String(id))).filter(Boolean);
                if (resolved.length === 0) {
                    this.showToast('Δεν βρέθηκαν οι ερωτήσεις του αγώνα σε αυτή τη συσκευή. Ελέγξτε ότι όλοι έχουν την ίδια ενημερωμένη έκδοση.', 'warning');
                    return false;
                }
                if (resolved.length !== questionIds.length) {
                    this.showToast('Λείπουν ορισμένες ερωτήσεις από αυτή τη συσκευή. Ελέγξτε ότι όλοι έχουν την ίδια ενημερωμένη έκδοση.', 'warning');
                    return false;
                }

                this.hideOnlineCountdown();
                this.online.status = 'playing';
                this.online.finishHandled = false;
                this.online.advanceRequestInFlight = false;
                if (!options.preserveStudy) this.beginStudyTracking();
                this.activeQuestions = resolved;
                this.unusedQuestionPool = [];
                this.timeLimit = typeof timeLimit === 'number' ? timeLimit : 25;
                this.selectedDifficulty = difficulty || 'all';
                this.online.category = category || 'all';
                this.currentQuestionIdx = startIdx;
                this.lifelines = { fifty: false, hint: false, swap: false };

                if (!options.preserveScores) {
                    this.online.playersMap.forEach((p) => {
                        p.score = 0;
                        p.streak = 0;
                        p.correct = 0;
                        p.answeredQIdx = -1;
                    });
                }
                this.publishMyRetainedPresence();

                this.showView('game', { keepScroll: !!options.restore });
                this.renderCurrentQuestion({ restore: !!options.restore });
                return true;
            }

            renderOnlinePlayersList() {
                const listEl = document.getElementById('online-players-list');
                const countEl = document.getElementById('online-players-count');
                const now = Date.now();
                const players = this.getOnlinePlayersArray().filter(p => {
                    const lastSeen = Number(p.lastSeen) || 0;
                    return lastSeen > 0 && now - lastSeen <= 60000;
                });
                if (countEl) countEl.textContent = players.length;
                if (!listEl) return;

                listEl.innerHTML = players.map(p => `
                    <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="text-2xl shrink-0">${p.avatar}</span>
                            <div class="truncate">
                                <div class="font-extrabold text-sm text-jw-navy truncate">${p.name}</div>
                                <div class="text-[11px] font-bold ${p.isHost ? 'text-emerald-700' : 'text-jw-muted'}">
                                    ${this.currentView === 'game' ? (p.answeredQIdx === this.currentQuestionIdx ? '✅ Απάντησε' : '⏳ Απαντά...') : (p.isHost ? '👑 Δημιουργός' : '🟢 Συνδεδεμένος')}
                                </div>
                            </div>
                        </div>
                        ${p.id === this.online.myId ? '<span class="px-2 py-0.5 rounded-md bg-jw-light text-jw-blue text-[10px] font-extrabold">Εσείς</span>' : ''}
                    </div>
                `).join('');
            }

            async startOnlineGameAsHost() {
                if (!this.online.isHost || this.online.status === 'playing') return;
                this.sound.playClick();

                const diff = document.getElementById('online-difficulty')?.value || 'all';
                const category = document.getElementById('online-category')?.value || 'all';
                const requestedCount = parseInt(document.getElementById('online-q-count')?.value || '10', 10);
                const availableCount = this.getAllQuestions().length;
                const qCount = Math.max(1, Math.min(availableCount, Number.isFinite(requestedCount) ? requestedCount : 10));
                const tSec = parseInt(document.getElementById('online-timer-sec')?.value || '25', 10);

                this.selectedDifficulty = diff;
                const filtered = this.getAllQuestions().filter(q => (diff === 'all' || q.difficulty === diff) && (category === 'all' || q.category === category));
                const pool = category === 'all' ? this.buildBalancedQuestionPool(filtered, Math.min(qCount, filtered.length)) : this.shuffleArray(filtered);
                const selectedQ = pool.slice(0, Math.min(qCount, pool.length));
                if (!selectedQ.length) { this.showToast('Δεν υπάρχουν ερωτήσεις με αυτά τα φίλτρα.', 'warning'); return; }
                if (selectedQ.length < qCount) this.showToast(`Υπάρχουν μόνο ${selectedQ.length} διαθέσιμες ερωτήσεις με αυτά τα φίλτρα.`, 'info');
                const questionIds = selectedQ.map(q => q.id);

                this.online.status = 'playing';
                this.online.failedMatchKey = null;
                this.online.finishHandled = false;
                this.online.advanceRequestInFlight = false;
                this.online.countdownUntil = Date.now() + 6000;
                this.online.category = category;
                this.online.advancing = false;
                this.activeQuestions = selectedQ;
                this.unusedQuestionPool = [];
                this.timeLimit = tSec;
                this.currentQuestionIdx = 0;
                this.lifelines = { fifty: false, hint: false, swap: false };

                this.online.playersMap.forEach((p) => {
                    p.score = 0;
                    p.streak = 0;
                    p.correct = 0;
                    p.answeredQIdx = -1;
                });

                // Keep the lobby visible while every connected device counts down together.
                this.showView('online-lobby');
                try { await this.publishMyRetainedPresence(); } catch (error) {
                    this.showToast('Η παρουσία του παίκτη δεν συγχρονίστηκε ακόμη. Θα γίνει νέα προσπάθεια.', 'warning');
                }
                const stateSaved = await this.publishRetainedRoomState();
                if (!stateSaved) {
                    this.online.status = 'lobby';
                    this.stopTimer();
                    this.showView('online-lobby');
                    return;
                }
                // State is saved before the event, so late clients can recover from the room document.
                await this.broadcastRoomEvent({
                    type: 'START_GAME',
                    questionIds,
                    timeLimit: tSec,
                    difficulty: diff,
                    category,
                    round: this.online.round || 1,
                    countdownUntil: this.online.countdownUntil
                });
                this.scheduleOnlineStart(questionIds, tSec, diff, 0, category, this.online.countdownUntil);
                this.persistAppState();
            }

            copyRoomCodeOnly() {
                this.sound.playClick();
                if (!this.online.roomCode) return;
                this.copyTextFallback(this.online.roomCode, `Αντιγράφηκε ο κωδικός: ${this.online.roomCode}`);
            }

            copyRoomInviteLink() {
                this.sound.playClick();
                if (!this.online.roomCode) return;
                const baseUrl = window.location.href.split('?')[0];
                const inviteUrl = `${baseUrl}?room=${this.online.roomCode}`;
                this.copyTextFallback(inviteUrl, 'Ο σύνδεσμος πρόσκλησης αντιγράφηκε! Στείλτε τον στους φίλους σας.');
            }

            cleanupOnlineConnections() {
                this.hideOnlineCountdown();
                if (this.online.heartbeatTimer) {
                    clearInterval(this.online.heartbeatTimer);
                    this.online.heartbeatTimer = null;
                }
                if (typeof this.online.fbUnsubRoom === 'function') {
                    try { this.online.fbUnsubRoom(); } catch (_) {}
                    this.online.fbUnsubRoom = null;
                }
                if (this.online.roomCode && window.__JW_CLOUD_BRIDGE__?.enabled) {
                    window.__JW_CLOUD_BRIDGE__.leaveRoom(this.online.roomCode).catch(() => {});
                }
                this.online.clients = [];
                this.online.bc = null;
            }

            leaveOnlineRoom(silent = false) {
                if (!silent) this.sound.playClick();
                this.cleanupOnlineConnections();
                this.online.roomCode = null;
                this.online.isHost = false;
                this.online.playersMap.clear();
                this.online.status = 'lobby';
                this.online.isRestoring = false;
                this.online.startedMatchKey = null;
                this.online.failedMatchKey = null;
                document.getElementById('online-room-box')?.classList.add('hidden');
                document.getElementById('online-entry-box')?.classList.remove('hidden');
                if (!silent) this.showView('home');
                this.persistAppState();
            }

            // =================================================================
            // 9. ΠΑΓΚΟΣΜΙΟ LEADERBOARD (GLOBAL LEADERBOARD ENGINE)
            // =================================================================
            initGlobalLeaderboardCloudSync() {
                // Το παλιό δημόσιο MQTT leaderboard αφαιρέθηκε. Τα δεδομένα έρχονται μόνο από Firestore.
            }

            mergeLeaderboardEntries(newEntries) {
                if (!Array.isArray(newEntries)) return;
                const map = new Map(this.leaderboard.entries.map(e => [e.id, e]));
                for (const item of newEntries) {
                    // Αγνοούμε seed/demo entries και malformed/άγνωστες εγγραφές.
                    if (!item || typeof item.id !== 'string' || !item.id.startsWith('lb_')) continue;
                    if (typeof item.name !== 'string' || !item.name.trim() ||
                        !Number.isFinite(item.score) || item.score <= 0 ||
                        !['solo', 'online'].includes(item.mode) ||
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
            }

            async publishLeaderboardEntry(entry) {
                if (!window.__JW_CLOUD_BRIDGE__?.enabled) throw new Error('Δεν έχει ρυθμιστεί το Firebase.');
                const result = await window.__JW_CLOUD_BRIDGE__.writeLeaderboardEntry(entry.id, entry);
                return !!result?.ok;
            }

            openLeaderboard() {
                this.sound.playClick();
                this.renderLeaderboardModal();
                document.getElementById('leaderboard-modal')?.classList.remove('hidden');
                this.refreshLeaderboard(true);
            }

            closeLeaderboard() {
                this.sound.playClick();
                document.getElementById('leaderboard-modal')?.classList.add('hidden');
            }

            setLeaderboardFilter(filterKey) {
                this.sound.playClick();
                this.leaderboard.filter = filterKey;
                this.renderLeaderboardModal();
            }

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
            }

            renderLeaderboardModal() {
                const tabsEl = document.getElementById('lb-filter-tabs');
                const listEl = document.getElementById('lb-list-container');
                if (!tabsEl || !listEl) return;

                const filters = [
                    { key: 'all', label: '🌍 Όλοι' },
                    { key: 'hard', label: '🔴 Δύσκολο' },
                    { key: 'medium', label: '🟡 Μεσαίο' },
                    { key: 'easy', label: '🟢 Εύκολο' },
                    { key: 'online', label: '🌐 Online Αγώνες' }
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
                                            ${entry.mode === 'online' ? '🌐 Online' : '🎯 Solo'} • Ακρίβεια ${entry.accuracy || 0}%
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

            // =================================================================
            // 10. ΔΙΑΧΕΙΡΙΣΤΗΣ ΕΡΩΤΗΣΕΩΝ (QUESTION MANAGER)
            // =================================================================
            openQuestionManager() {
                this.sound.playClick();
                const catSelect = document.getElementById('qm-cat');
                if (catSelect) {
                    catSelect.innerHTML = this.categories.map(c => `<option value="${c}">${c}</option>`).join('');
                }
                document.getElementById('qm-count-label').textContent = this.getAllQuestions().length.toLocaleString('el-GR');
                this.renderQuestionManagerList();
                document.getElementById('q-manager-modal')?.classList.remove('hidden');
            }

            closeQuestionManager() {
                this.sound.playClick();
                document.getElementById('q-manager-modal')?.classList.add('hidden');
                this.renderHomeStats();
                this.renderSetupControls();
            }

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
            }

            openBugReport() {
                this.sound.playClick();
                document.getElementById('bug-report-modal')?.classList.remove('hidden');
            }

            closeBugReport() {
                document.getElementById('bug-report-modal')?.classList.add('hidden');
            }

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
            }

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
                        return `<article class="rounded-xl border border-slate-200 p-3 space-y-2"><div class="flex flex-wrap items-start justify-between gap-2"><div class="font-extrabold text-jw-navy">${esc(item.title)}</div><span class="text-[10px] font-bold rounded-full px-2 py-1 bg-rose-50 text-rose-800">${label}</span></div><div class="text-[11px] text-slate-500">${esc(item.type)} · ${esc(date)} · ${esc(context.mode || '')} / ${esc(context.view || '')}</div><p class="text-xs text-slate-700 whitespace-pre-wrap">${esc(item.details)}</p>${item.contact ? `<p class="text-xs text-jw-blue">Επικοινωνία: ${esc(item.contact)}</p>` : ''}${context.questionText ? `<p class="text-xs text-slate-500">Σχετική ερώτηση: ${esc(context.questionText)}</p>` : ''}<div class="flex flex-wrap gap-2"><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','reading')" class="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-bold">Σε εξέταση</button><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','resolved')" class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold">Επιλύθηκε</button><button type="button" onclick="app.setBugReportStatus('${esc(item.id)}','open')" class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">Νέα</button></div></article>`;
                    }).join('');
                } catch (error) {
                    if (target) target.textContent = error.message || 'Δεν ήταν δυνατή η φόρτωση. Ελέγξτε τη ρύθμιση QUIZ_ADMIN_UID στο Vercel.';
                }
            }

            async setBugReportStatus(id, status) {
                try {
                    await window.__JW_CLOUD_BRIDGE__.updateBugReport(id, status);
                    await this.loadBugReports();
                    this.showToast('Η κατάσταση της αναφοράς ενημερώθηκε.', 'success');
                } catch (error) { this.showToast(error.message || 'Δεν ενημερώθηκε η αναφορά.', 'warning'); }
            }

            copyAdminUid() {
                const uid = window.__JW_CLOUD_BRIDGE__?.user?.uid;
                if (!uid) { this.showToast('Δεν έχει συνδεθεί ο λογαριασμός Firebase.', 'warning'); return; }
                this.copyTextFallback(uid, 'Αντιγράφηκε το ID. Βάλ’ το στο Vercel ως QUIZ_ADMIN_UID.');
            }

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
            }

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
            }

            deleteCustomQuestion(id) {
                this.sound.playClick();
                this.customQuestions = this.customQuestions.filter(q => String(q.id) !== String(id));
                document.getElementById('qm-count-label').textContent = this.getAllQuestions().length.toLocaleString('el-GR');
                this.renderQuestionManagerList();
                this.showToast('Η προσαρμοσμένη ερώτηση διαγράφηκε.', 'info');
            }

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

            copyTextFallback(text, successMsg) {
                const temp = document.createElement('textarea');
                temp.value = text;
                temp.style.position = 'fixed';
                temp.style.opacity = '0';
                document.body.appendChild(temp);
                temp.focus();
                temp.select();
                try {
                    document.execCommand('copy');
                    this.showToast(`✅ ${successMsg}`, 'success');
                } catch (_) {
                    this.showToast(`Κωδικός: ${text}`, 'info');
                }
                document.body.removeChild(temp);
            }
        }

        // Ασφαλής εκκίνηση της εφαρμογής
        window.app = new BibleQuizApp();

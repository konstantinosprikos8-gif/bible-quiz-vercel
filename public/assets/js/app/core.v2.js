// Βιβλικό Κουίζ — shared application core and controller constructor.
// Feature methods live in separate files under /assets/js/app/.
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

window.BibleQuizApp = class BibleQuizApp {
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
        this.gameMode = 'classic'; // 'classic' | 'survival'
        this.survivalLives = 3;
        this.survivalWrongAnswers = 0;
        this.survivalFinishTimer = null;
    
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
            gameType: 'classic', // 'classic' | 'audio'
            teamsEnabled: false,
            teamCount: 0,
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
            heartbeatTimer: null,
            audioBreakActive: false,
            audioBreakUsed: false,
            audioBreakStarting: false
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
};

// Core lifecycle, persistence, navigation and shared UI methods.
(function registerBibleQuizCoreMethods() {
    Object.assign(window.BibleQuizApp.prototype, {
        restoreSavedSession() {
            try {
                const raw = localStorage.getItem('jw_bible_quiz_session_v2');
                if (!raw) return;
                const saved = JSON.parse(raw);
                if (!saved || saved.version !== 2 || !Number.isFinite(saved.savedAt) || Date.now() - saved.savedAt > 7 * 24 * 60 * 60 * 1000) return;
                const allowedViews = new Set(['home', 'setup', 'online-lobby', 'game', 'results', 'audio-quiz']);
                if (['solo', 'local', 'online'].includes(saved.mode)) this.mode = saved.mode;
                if (['all', 'easy', 'medium', 'hard'].includes(saved.selectedDifficulty)) this.selectedDifficulty = saved.selectedDifficulty;
                if (Array.isArray(saved.selectedCategories)) {
                    const valid = saved.selectedCategories.filter(x => this.categories.includes(x));
                    this.selectedCategories = new Set(valid.length ? valid : this.categories);
                }
                if (Number.isFinite(saved.questionCount)) this.questionCount = Math.max(1, Math.min(10000, Math.round(saved.questionCount)));
                if (Number.isFinite(saved.timeLimit)) this.timeLimit = Math.max(5, Math.min(120, Math.round(saved.timeLimit)));
                this.gameMode = saved.gameMode === 'survival' ? 'survival' : 'classic';
                this.survivalLives = Number.isFinite(saved.survivalLives) ? Math.max(0, Math.min(3, Math.round(saved.survivalLives))) : 3;
                this.survivalWrongAnswers = Number.isFinite(saved.survivalWrongAnswers) ? Math.max(0, Math.min(3, Math.round(saved.survivalWrongAnswers))) : 0;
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
                this.fiftyFiftyHidden = saved.fiftyFiftyHidden && typeof saved.fiftyFiftyHidden === 'object'
                    ? { questionId: String(saved.fiftyFiftyHidden.questionId ?? ''), indices: Array.isArray(saved.fiftyFiftyHidden.indices) ? saved.fiftyFiftyHidden.indices.filter(Number.isInteger).slice(0, 2) : [] }
                    : null;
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
                    this.online.teamsEnabled = !!saved.online.teamsEnabled;
                    this.online.teamCount = Number(saved.online.teamCount) || 0;
                    this.online.round = Number.isInteger(saved.online.round) ? Math.max(1, saved.online.round) : 1;
                    if (Array.isArray(saved.online.players)) this.online.playersMap = new Map(saved.online.players.filter(row => Array.isArray(row) && row.length === 2));
                }
                this.currentView = allowedViews.has(saved.currentView) ? saved.currentView : 'home';
                this._restoredSession = saved;
            } catch (error) {
                console.warn('Δεν ήταν δυνατή η επαναφορά της προηγούμενης συνεδρίας:', error);
            }
        },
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
                    gameMode: this.gameMode,
                    survivalLives: this.survivalLives,
                    survivalWrongAnswers: this.survivalWrongAnswers,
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
                    fiftyFiftyHidden: this.fiftyFiftyHidden,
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
                        teamsEnabled: !!this.online.teamsEnabled,
                        teamCount: Number(this.online.teamCount) || 0,
                        round: this.online.round,
                        players: Array.from(this.online.playersMap.entries())
                    }
                };
                localStorage.setItem('jw_bible_quiz_session_v2', JSON.stringify(snapshot));
            } catch (error) {
                console.warn('Δεν ήταν δυνατή η αποθήκευση της προόδου:', error);
            }
        },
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
        },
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
        },
        async init() {
            this.updateSoundButtonUI();
            this.renderHomeStats();
            this.renderSetupControls();
            this.renderOnlineAvatarPicker();
            this.bindKeyboardShortcuts();
            window.addEventListener('beforeunload', () => this.persistAppState());
        
            // Warm up Firebase in the background. The first screen and local play
            // must never wait for anonymous auth, Firestore, or leaderboard traffic.
            this.cloudReadyPromise = (async () => {
                try {
                    await window.__JW_CLOUD_BRIDGE_READY__;
                    const bridge = window.__JW_CLOUD_BRIDGE__;
                    return bridge ? !!(await bridge.init()) : false;
                } catch (error) {
                    console.warn('Firebase warm-up skipped:', error);
                    return false;
                }
            })();
            this.cloudReadyPromise.then((cloudReady) => {
                if (!cloudReady || !window.__JW_CLOUD_BRIDGE__ || this.leaderboard.fbUnsubLb) return;
                this.leaderboard.fbUnsubLb = window.__JW_CLOUD_BRIDGE__.subscribeLeaderboard((cloudList) => {
                    this.mergeLeaderboardEntries(cloudList);
                });
                this.renderHomeStats();
            }).catch(error => console.warn('Cloud background initialization:', error));
        
            this.renderHomeStats();

            // Με F5 δεν επανασυνδέουμε αυτόματα τον παίκτη στο ίδιο δωμάτιο.
            // Τον επιστρέφουμε στην online είσοδο και αφαιρούμε την παλιά συμμετοχή,
            // ώστε να ξαναβάλει τον κωδικό και να μη μένουν ξεχασμένες θέσεις.
            const params = new URLSearchParams(window.location.search);
            const roomParam = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
            const savedRoom = this._restoredSession?.online?.roomCode || null;
            let handledOnlineEntry = false;
            if (savedRoom && this._restoredSession?.mode === 'online') {
                // Clean up the previous tab asynchronously; don't hold the app startup.
                this.cloudReadyPromise.then(async (cloudReady) => {
                    if (!cloudReady || !window.__JW_CLOUD_BRIDGE__) return;
                    try { await window.__JW_CLOUD_BRIDGE__.leaveRoom(savedRoom); }
                    catch (error) { console.warn('Η παλιά online συμμετοχή θα καθαριστεί από τον μηχανισμό αδρανών παικτών:', error); }
                }).catch(() => {});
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
            if (this._restoredSession && !this.online.roomCode) {
                const scrollY = Number(this._restoredSession.scrollY) || 0;
                setTimeout(() => window.scrollTo({ top: scrollY, behavior: 'auto' }), 120);
            }
            this.bindAppViewHistory();
        },
        bindAppViewHistory() {
            if (this._appViewHistoryBound) return;
            this._appViewHistoryBound = true;
            const allowedViews = new Set(['home', 'setup', 'online-lobby', 'game', 'results', 'audio-quiz', 'mystery', 'palermo']);
            window.history.replaceState({ ...(window.history.state || {}), bibleQuizView: this.currentView }, '', window.location.href);
            window.addEventListener('popstate', (event) => {
                const activeGameView = ['game', 'audio-quiz', 'mystery', 'palermo'].includes(this.currentView);
                if (activeGameView) {
                    this._browserBackPending = true;
                    if (this.currentView === 'mystery' || this.currentView === 'palermo') this.exitSpecialMode();
                    else this.confirmGoHome();
                    return;
                }
                const previousView = allowedViews.has(event.state?.bibleQuizView) ? event.state.bibleQuizView : 'home';
                if (this.currentView === 'online-lobby' && this.online.roomCode) this.leaveOnlineRoom(true);
                this.showView(previousView, { keepScroll: true, fromHistory: true });
            });
        },
        showView(viewName, options = {}) {
            const previousView = this.currentView;
            if (this._appViewHistoryBound && previousView !== viewName) {
                const historyState = { ...(window.history.state || {}), bibleQuizView: viewName };
                if (options.fromHistory || this._browserBackPending) window.history.replaceState(historyState, '', window.location.href);
                else window.history.pushState(historyState, '', window.location.href);
                this._browserBackPending = false;
            }
            this.currentView = viewName;
            const views = ['home', 'setup', 'online-lobby', 'game', 'results', 'audio-quiz', 'mystery', 'palermo'];
            views.forEach(v => {
                const el = document.getElementById('view-' + v);
                if (el) el.classList.toggle('hidden', v !== viewName);
            });
            const homeBtn = document.getElementById('btn-home-nav');
            if (homeBtn) homeBtn.classList.toggle('hidden', viewName === 'home');
            if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
            this.persistAppState();
        },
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
                    },
                    () => {
                        if (!this._browserBackPending) return;
                        this._browserBackPending = false;
                        window.history.pushState({ ...(window.history.state || {}), bibleQuizView: this.currentView }, '', window.location.href);
                    }
                );
            } else {
                if (this.mode === 'online' && this.online.roomCode) {
                    this.leaveOnlineRoom(true);
                }
                this.renderHomeStats();
                this.showView('home');
            }
        },
        toggleSound() {
            this.sound.enabled = !this.sound.enabled;
            this.updateSoundButtonUI();
            if (this.sound.enabled) this.sound.playClick();
        },
        updateSoundButtonUI() {
            const icon = document.getElementById('sound-icon');
            const label = document.getElementById('sound-label');
            if (icon) icon.textContent = this.sound.enabled ? '🔊' : '🔇';
            if (label) label.textContent = this.sound.enabled ? 'Ήχος' : 'Σίγαση';
        },
        getAllQuestions() {
            return [...BUILTIN_QUESTIONS, ...this.customQuestions];
        },
        getLocalDateKey(date = new Date()) {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        },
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
        },
        openConfirmModal(title, message, onConfirm, onCancel) {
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
            cancelBtn.onclick = () => { this.sound.playClick(); close(); if (typeof onCancel === 'function') onCancel(); };
            okBtn.onclick = () => {
                this.sound.playClick();
                close();
                if (typeof onConfirm === 'function') onConfirm();
            };
        },
        openRulesModal() {
            this.sound.playClick();
            document.getElementById('rules-modal')?.classList.remove('hidden');
        },
        closeRulesModal() {
            this.sound.playClick();
            document.getElementById('rules-modal')?.classList.add('hidden');
        },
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
        },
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
    });
})();

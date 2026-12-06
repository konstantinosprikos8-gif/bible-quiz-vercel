// Βιβλικό Κουίζ — multiplayer module.
// This file extends the shared BibleQuizApp prototype; load after core.v2.js.
(function registerBibleQuizFeature() {
    if (!window.BibleQuizApp) throw new Error("BibleQuizApp core must load before feature modules.");
    Object.assign(window.BibleQuizApp.prototype, {
        hideOnlineCountdown() {
            if (this.online.countdownTimer) clearInterval(this.online.countdownTimer);
            if (this.online.countdownTimeout) clearTimeout(this.online.countdownTimeout);
            this.online.countdownTimer = null;
            this.online.countdownTimeout = null;
            this.online.countdownKey = null;
            document.getElementById('online-countdown-overlay')?.classList.add('hidden');
        },

        getOnlineMatchKey(questionIds) {
            // A match is unique per room round, not per snapshot payload.
            // Firestore state and START_GAME events can deliver the question IDs
            // in separate updates; they must never start competing countdowns.
            return `${this.online.roomCode || 'room'}:${this.online.round || 1}`;
        },

        scheduleOnlineStart(questionIds, timeLimit, difficulty, startIdx = 0, category = 'all', countdownUntil = 0, immediate = false, gameType = 'classic') {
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
                const started = gameType === 'audio'
                    ? this.startOnlineAudioGameFromIds(questionIds, timeLimit, startIdx)
                    : this.startOnlineGameFromIds(questionIds, timeLimit, difficulty, startIdx, category);
                this.online.gameType = gameType === 'audio' ? 'audio' : 'classic';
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
        },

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
        },

        selectOnlineAvatar(av) {
            this.sound.playClick();
            this.online.myAvatar = av;
            this.renderOnlineAvatarPicker();
        },

        getOnlinePlayerName() {
            const input = document.getElementById('online-player-name');
            const val = (input?.value || '').trim();
            return val || 'Παίκτης ' + Math.floor(10 + Math.random() * 89);
        },

        createOnlineRoom() {
            if (this.online.joinInFlight) return;
            this.sound.playClick();
            const name = this.getOnlinePlayerName();
            const code = String(Math.floor(1000 + Math.random() * 9000));
            this.enterOnlineRoom(code, true, name);
        },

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
        },

        async enterOnlineRoom(roomCode, isHost, playerName) {
            if (this.online.joinInFlight) return;
            this.online.joinInFlight = true;
            const actionButtons = [document.getElementById('btn-online-create-room'), document.getElementById('btn-online-join-room')].filter(Boolean);
            const originalLabels = actionButtons.map(btn => btn.innerHTML);
            actionButtons.forEach(btn => { btn.disabled = true; btn.classList.add('opacity-60'); btn.innerHTML = '⏳ Σύνδεση…'; });
            try {
                // Firebase is pre-warmed in the background on page load. Wait for the
                // actual bridge event (not only the short fallback promise), then reuse
                // the same auth promise so a player never starts a duplicate sign-in.
                if (!window.__JW_CLOUD_BRIDGE__) {
                    await new Promise(resolve => {
                        let settled = false;
                        const done = () => {
                            if (settled) return;
                            settled = true;
                            window.removeEventListener('jw-cloud-bridge-ready', done);
                            resolve();
                        };
                        window.addEventListener('jw-cloud-bridge-ready', done, { once: true });
                        window.setTimeout(done, 10000);
                    });
                }
                const bridge = window.__JW_CLOUD_BRIDGE__;
                if (!bridge) throw new Error('Δεν φορτώθηκε η υπηρεσία Online. Κάνε ανανέωση της σελίδας και δοκίμασε ξανά.');
                const withTimeout = (promise, ms, message) => new Promise((resolve, reject) => {
                    const timer = window.setTimeout(() => reject(new Error(message)), ms);
                    Promise.resolve(promise).then(value => { window.clearTimeout(timer); resolve(value); }, error => { window.clearTimeout(timer); reject(error); });
                });
                let cloudReady = bridge.enabled;
                if (!cloudReady) {
                    try {
                        cloudReady = await withTimeout(
                            this.cloudReadyPromise || bridge.init(),
                            12000,
                            'Η σύνδεση Online καθυστέρησε. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.'
                        );
                    } catch (error) {
                        if (!bridge.enabled) throw error;
                        cloudReady = true;
                    }
                }
                if (!cloudReady || !bridge.enabled) throw new Error('Δεν ολοκληρώθηκε η σύνδεση Firebase. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.');
        
                this.cleanupOnlineConnections();
                this.online.roomCode = roomCode;
                this.online.isHost = !!isHost;
                this.online.status = 'lobby';
                this.online.gameType = 'classic';
                this.refreshOnlineAudioStartButton?.();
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
                    language: this.language === 'en' ? 'en' : 'el',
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
                this.refreshOnlineAudioStartButton?.();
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
        },

        connectMultiCloudRoom(roomCode) {
            const badge = document.getElementById('online-connection-badge');
            const brokersText = document.getElementById('online-active-brokers-text');
            if (badge) {
                badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold';
                badge.textContent = this.language === 'en' ? '🟡 Connecting live room…' : '🟡 Σύνδεση με Firebase…';
            }
            if (!window.__JW_CLOUD_BRIDGE__?.enabled) {
                if (badge) badge.textContent = this.language === 'en' ? '🔴 Firebase is unavailable' : '🔴 Απαιτείται Firebase';
                return;
            }
            this.online.fbUnsubRoom = window.__JW_CLOUD_BRIDGE__.subscribeRoom(
                roomCode,
                data => this.handleIncomingRoomPayload(data),
                status => {
                    if (!badge) return;
                    if (status === 'connected') {
                        badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold';
                        badge.textContent = this.language === 'en' ? '🟢 Live connected' : '🟢 Συνδεδεμένο Live';
                        if (brokersText) brokersText.textContent = this.language === 'en' ? 'Room code (Firebase Live):' : 'Κωδικός Δωματίου (Firebase Live):';
                    } else if (status === 'error' || status === 'missing') {
                        badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold';
                        badge.textContent = this.language === 'en' ? '🔴 Live connection problem' : '🔴 Πρόβλημα ζωντανής σύνδεσης';
                    }
                }
            );
            this.online.activeBrokersCount = 1;
            // joinRoom already writes the player's presence (and creates the room
            // for the host). Avoid two immediate Firestore transactions here.
            this.online.heartbeatTimer = setInterval(() => {
                if (this.online.roomCode) this.publishMyRetainedPresence()?.catch?.(error => console.warn('Presence heartbeat:', error));
            }, 20000);
            this.refreshOnlineAudioStartButton?.();
        },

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
        },

        publishMyRetainedPresence() {
            if (!this.online.roomCode) return;
            const me = this.online.playersMap.get(this.online.myId);
            if (!me || !window.__JW_CLOUD_BRIDGE__?.enabled) return;
            me.language = this.language === 'en' ? 'en' : 'el';
            me.lastSeen = Date.now();
            return window.__JW_CLOUD_BRIDGE__.updatePresence(this.online.roomCode, me).catch(error => { console.warn('Presence update:', error); throw error; });
        },

        async publishRetainedRoomState() {
            if (!this.online.roomCode || !this.online.isHost || !window.__JW_CLOUD_BRIDGE__?.enabled) return false;
            const statePayload = {
                status: this.online.status,
                gameType: this.online.gameType === 'audio' ? 'audio' : 'classic',
                teamsEnabled: this.online.gameType === 'audio' && !!this.online.teamsEnabled,
                teamCount: this.online.gameType === 'audio' && this.online.teamsEnabled ? 2 : 0,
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
        },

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
        },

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
                    if (this.currentView === 'audio-quiz') this.renderAudioQuizOnlineScoreboard?.();
                    this.persistAppState();
                }
            } else if (msg.type === 'ROOM_STATE') {
                const incomingRound = Number(msg.round) || 1;
                const incomingGameType = msg.gameType === 'audio' ? 'audio' : 'classic';
                this.online.gameType = incomingGameType;
                this.online.teamsEnabled = incomingGameType === 'audio' && msg.teamsEnabled === true;
                this.online.teamCount = this.online.teamsEnabled ? 2 : 0;
                this.refreshOnlineAudioStartButton?.();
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
                    if (this.currentView === 'results' || this.currentView === 'game' || this.currentView === 'audio-quiz') this.showView('online-lobby');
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
                    this.refreshOnlineAudioStartButton?.();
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
                        if (incomingGameType === 'audio') {
                            this.startOnlineAudioGameFromIds(msg.questionIds, msg.timeLimit, stateIdx, { preserveScores: true, restore: true });
                        } else {
                            this.startOnlineGameFromIds(msg.questionIds, msg.timeLimit, msg.difficulty, stateIdx, msg.category || 'all', { preserveScores: true, preserveStudy: true, restore: true });
                        }
                    } else if (this.currentView !== (incomingGameType === 'audio' ? 'audio-quiz' : 'game')) {
                        this.scheduleOnlineStart(msg.questionIds, msg.timeLimit, msg.difficulty, stateIdx, msg.category || 'all', msg.countdownUntil, false, incomingGameType);
                    } else if (stateIdx > this.currentQuestionIdx && stateIdx < this.activeQuestions.length) {
                        // Recover a missed NEXT_QUESTION event from the authoritative room document.
                        this.currentQuestionIdx = stateIdx;
                        this.online.advancing = false;
                        if (incomingGameType === 'audio') this.advanceOnlineAudioQuestion(stateIdx);
                        else this.renderCurrentQuestion();
                    } else if (this.currentView === 'game') {
                        this.renderScoreboardStrip();
                    } else if (this.currentView === 'audio-quiz') {
                        this.renderAudioQuizOnlineScoreboard?.();
                    }
                    this.maybeAdvanceOnlineQuestion();
                } else if (msg.status === 'finished') {
                    this.online.status = 'finished';
                    this.refreshOnlineAudioStartButton?.();
                    this.hideOnlineCountdown();
                    if (incomingGameType === 'audio') {
                        if (this.online.isRestoring && Array.isArray(msg.questionIds) && msg.questionIds.length) {
                            this.online.isRestoring = false;
                            this.startOnlineAudioGameFromIds(msg.questionIds, msg.timeLimit, Math.max(0, Math.min(msg.questionIds.length - 1, stateIdx - 1)), { preserveScores: true, restore: true });
                        }
                        this.online.status = 'finished';
                        if (this.audioQuizState?.online) this.completeAudioQuiz();
                    } else if (this.online.isRestoring && Array.isArray(msg.questionIds) && msg.questionIds.length) {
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
                    this.refreshOnlineAudioStartButton?.();
                    this.hideOnlineCountdown();
                    if (this.currentView === 'results' || this.currentView === 'game' || this.currentView === 'audio-quiz') this.showView('online-lobby');
                    if (this.online.isRestoring) this.online.isRestoring = false;
                }
                this.persistAppState();
            } else if (msg.type === 'START_GAME' && Array.isArray(msg.questionIds) && this.online.status !== 'finished') {
                const incomingGameType = msg.gameType === 'audio' ? 'audio' : 'classic';
                this.online.gameType = incomingGameType;
                this.online.teamsEnabled = incomingGameType === 'audio' && msg.teamsEnabled === true;
                this.online.teamCount = this.online.teamsEnabled ? 2 : 0;
                if (this.online.teamsEnabled && msg.teamAssignments && typeof msg.teamAssignments === 'object') {
                    for (const [playerId, teamId] of Object.entries(msg.teamAssignments)) {
                        const member = this.online.playersMap.get(playerId);
                        if (member && (teamId === 'A' || teamId === 'B')) member.teamId = teamId;
                    }
                } else if (!this.online.teamsEnabled) {
                    this.online.playersMap.forEach(member => { member.teamId = null; });
                }
                this.online.status = 'playing';
                this.refreshOnlineAudioStartButton?.();
                if (this.online.isRestoring) {
                    this.online.isRestoring = false;
                    const key = this.getOnlineMatchKey(msg.questionIds);
                    this.online.startedMatchKey = key;
                    if (incomingGameType === 'audio') this.startOnlineAudioGameFromIds(msg.questionIds, msg.timeLimit, 0, { preserveScores: true, restore: true });
                    else this.startOnlineGameFromIds(msg.questionIds, msg.timeLimit, msg.difficulty, 0, msg.category || 'all', { preserveScores: true, preserveStudy: true, restore: true });
                } else if (this.currentView !== (incomingGameType === 'audio' ? 'audio-quiz' : 'game')) {
                    this.scheduleOnlineStart(msg.questionIds, msg.timeLimit, msg.difficulty, 0, msg.category || 'all', msg.countdownUntil, false, incomingGameType);
                }
            } else if (msg.type === 'PLAYER_ANSWERED' && msg.player) {
                const p = msg.player;
                if (p.id) {
                    this.online.playersMap.set(p.id, { ...this.online.playersMap.get(p.id), ...p });
                    this.renderScoreboardStrip();
                    if (this.currentView === 'audio-quiz') this.renderAudioQuizOnlineScoreboard?.();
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
                    if (this.online.gameType === 'audio') this.advanceOnlineAudioQuestion(nextIdx);
                    else this.renderCurrentQuestion();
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
                if (this.online.gameType === 'audio' && this.audioQuizState?.online) this.completeAudioQuiz();
                else this.finishGame();
            }
        },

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
            this.fiftyFiftyHidden = null;
        
            if (!options.preserveScores) {
                this.online.playersMap.forEach((p) => {
                    p.score = 0;
                    p.streak = 0;
                    p.correct = 0;
                    p.answeredQIdx = -1;
                });
            }
            // joinRoom already wrote this player's presence; don't send an extra API request at match start.
        
            this.showView('game', { keepScroll: !!options.restore });
            this.renderCurrentQuestion({ restore: !!options.restore });
            return true;
        },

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
                            <div class="font-extrabold text-sm text-jw-navy truncate flex items-center gap-1.5">
                                <span class="truncate">${p.name}</span>
                                <span class="shrink-0 rounded px-1 py-0.5 bg-white border border-slate-200 text-[9px] font-black text-slate-500">${p.language === 'en' ? '🇬🇧 EN' : '🇬🇷 EL'}</span>
                            </div>
                            <div class="text-[11px] font-bold ${p.isHost ? 'text-emerald-700' : 'text-jw-muted'}">
                                ${(this.currentView === 'game' || this.currentView === 'audio-quiz')
                                    ? (p.answeredQIdx === this.currentQuestionIdx ? (this.language === 'en' ? '✅ Answered' : '✅ Απάντησε') : (this.language === 'en' ? '⏳ Answering...' : '⏳ Απαντά...'))
                                    : (p.isHost ? (this.language === 'en' ? '👑 Host' : '👑 Δημιουργός') : (this.language === 'en' ? '🟢 Connected' : '🟢 Συνδεδεμένος'))}
                                ${this.online.teamsEnabled && (p.teamId === 'A' || p.teamId === 'B') ? `<span class="ml-1 inline-flex px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-800">${this.language === 'en' ? 'Team' : 'Ομάδα'} ${p.teamId}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    ${p.id === this.online.myId ? '<span class="px-2 py-0.5 rounded-md bg-jw-light text-jw-blue text-[10px] font-extrabold">Εσείς</span>' : ''}
                </div>
            `).join('');
        },

        async startOnlineGameAsHost() {
            // The host chooses the round type from Match Settings. Keep one Start button
            // so classic and audio games share the same room-lobby workflow.
            if (document.getElementById('online-game-type')?.value === 'audio') {
                return this.startOnlineAudioGameAsHost();
            }
            if (!this.online.isHost || this.online.status === 'playing') return;
            if (this.online.status === 'finished') {
                await this.rematchOnlineRoom();
                if (this.online.status !== 'lobby') return;
            }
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
            this.refreshOnlineAudioStartButton?.();
            this.online.gameType = 'classic';
            this.online.failedMatchKey = null;
            this.online.finishHandled = false;
            this.online.advanceRequestInFlight = false;
            this.online.countdownUntil = Date.now() + 3000;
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
        
            // One server transaction saves the room state and broadcasts START_GAME.
            // This removes the old second writeRoom round-trip before the countdown.
            this.showView('online-lobby');
            const started = await this.broadcastRoomEvent({
                type: 'START_GAME',
                gameType: 'classic',
                questionIds,
                timeLimit: tSec,
                difficulty: diff,
                category,
                round: this.online.round || 1,
                countdownUntil: this.online.countdownUntil
            });
            if (!started) {
                this.online.status = 'lobby';
                this.refreshOnlineAudioStartButton?.();
                this.stopTimer();
                this.showView('online-lobby');
                return;
            }
            this.scheduleOnlineStart(questionIds, tSec, diff, 0, category, this.online.countdownUntil);
            this.persistAppState();
        },

        async startOnlineAudioGameAsHost() {
            if (!this.online.isHost || this.online.status === 'playing') return;
            if (this.online.status === 'finished') {
                await this.rematchOnlineRoom();
                if (this.online.status !== 'lobby') return;
            }
            const source = window.BIBLE_QUIZ_AUDIO_QUESTIONS;
            if (!Array.isArray(source) || source.length !== 14) {
                this.showToast(this.language === 'en' ? 'The 14 audio questions are not available on this device.' : 'Δεν είναι διαθέσιμα τα 14 ηχητικά σε αυτή τη συσκευή.', 'warning');
                return;
            }
            this.sound.playClick();

            // Pick five unique recordings for each new match.
            const selected = this.shuffleArray(source).slice(0, 5);
            const teamMode = document.getElementById('online-audio-team-mode')?.value === 'teams';
            const activePlayers = this.shuffleArray(this.getOnlineActivePlayersArray());
            if (teamMode && activePlayers.length < 2) {
                this.showToast(this.language === 'en' ? 'Team mode needs at least two connected players.' : 'Το ομαδικό παιχνίδι χρειάζεται τουλάχιστον δύο συνδεδεμένους παίκτες.', 'warning');
                return;
            }

            const teamAssignments = {};
            this.online.playersMap.forEach(player => { player.teamId = null; });
            if (teamMode) {
                activePlayers.forEach((player, index) => {
                    const teamId = index % 2 === 0 ? 'A' : 'B';
                    teamAssignments[String(player.id)] = teamId;
                    player.teamId = teamId;
                    this.online.playersMap.set(player.id, player);
                });
            }
            this.online.teamsEnabled = teamMode;
            this.online.teamCount = teamMode ? 2 : 0;

            const questionIds = selected.map(question => `audio:${question.id}`);
            this.online.gameType = 'audio';
            this.online.status = 'playing';
            this.refreshOnlineAudioStartButton?.();
            this.online.failedMatchKey = null;
            this.online.finishHandled = false;
            this.online.advanceRequestInFlight = false;
            this.online.countdownUntil = Date.now() + 3000;
            this.online.category = 'all';
            this.online.advancing = false;
            this.activeQuestions = selected.map(question => ({ ...question, id: `audio:${question.id}` }));
            this.unusedQuestionPool = [];
            this.timeLimit = 25;
            this.selectedDifficulty = 'all';
            this.currentQuestionIdx = 0;
            this.lifelines = { fifty: false, hint: false, swap: false };
            this.online.playersMap.forEach(player => {
                player.score = 0;
                player.streak = 0;
                player.correct = 0;
                player.answeredQIdx = -1;
            });

            this.showView('online-lobby');
            const started = await this.broadcastRoomEvent({
                type: 'START_GAME',
                gameType: 'audio',
                teamsEnabled: teamMode,
                teamCount: teamMode ? 2 : 0,
                teamAssignments,
                questionIds,
                timeLimit: 25,
                difficulty: 'all',
                category: 'all',
                round: this.online.round || 1,
                countdownUntil: this.online.countdownUntil
            });
            if (!started) {
                this.online.status = 'lobby';
                this.online.gameType = 'classic';
                this.online.teamsEnabled = false;
                this.online.teamCount = 0;
                this.refreshOnlineAudioStartButton?.();
                this.showView('online-lobby');
                return;
            }
            this.scheduleOnlineStart(questionIds, 25, 'all', 0, 'all', this.online.countdownUntil, false, 'audio');
            this.persistAppState();
        },

        copyRoomCodeOnly() {
            this.sound.playClick();
            if (!this.online.roomCode) return;
            this.copyTextFallback(this.online.roomCode, `Αντιγράφηκε ο κωδικός: ${this.online.roomCode}`);
        },

        copyRoomInviteLink() {
            this.sound.playClick();
            if (!this.online.roomCode) return;
            const baseUrl = window.location.href.split('?')[0];
            const inviteUrl = `${baseUrl}?room=${this.online.roomCode}`;
            this.copyTextFallback(inviteUrl, 'Ο σύνδεσμος πρόσκλησης αντιγράφηκε! Στείλτε τον στους φίλους σας.');
        },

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
        },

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
    });
})();

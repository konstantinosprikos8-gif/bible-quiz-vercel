// Bible Quiz 2.0 — Μυστική Ταυτότητα & Βιβλικό Παλέρμο.
// Local pass-and-play engines and authenticated online rooms (server-authoritative).
(function registerSpecialModes() {
  if (!window.BibleQuizApp) throw new Error('BibleQuizApp core must load before special modes.');
  const proto = window.BibleQuizApp.prototype;
  const DATA = window.BQ_SPECIAL_DATA || { mysteryCases: [], roles: {} };
  const ROLE_INFO = DATA.roles || {};
  const ROLE_IMAGES = Object.fromEntries(Object.entries(ROLE_INFO).map(([id, role]) => [id, role.image]));
  const SPECIAL_ROLE_OPTIONS = [
    ['luke', 'Λουκάς — Γιατρός'],
    ['paul', 'Παύλος — Αστυνομικός'],
    ['delilah', 'Δαλιδά — Ρουφιάνα'],
    ['judas', 'Ιούδας — Προδότης'],
    ['abigail', 'Αβιγαία — Μεσολαβήτρια'],
    ['mordecai', 'Μαροδοχαίος — Παρατηρητής'],
    ['gehazi', 'Γιεζής — Κλέφτης'],
    ['absalom', 'Αβεσσαλώμ — Λαοπλάνος'],
    ['joseph', 'Ιωσήφ — Ερμηνευτής Ονείρων'],
    ['aquila', 'Ακύλας & Πρίσκιλλα — Ερωτευμένοι'],
    ['david', 'Δαβίδ & Ιωνάθαν — Φίλοι'],
    ['jezebel', 'Ιεζάβελ — Τρέλα']
  ];
  const LOCAL_NIGHT_TARGETABLE_ROLES = new Set(['cain', 'ahab', 'luke', 'mordecai', 'gehazi', 'joseph']);
  const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const attr = value => html(value).replace(/`/g, '&#96;');
  const shuffled = source => {
    const out = [...source];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const makeNames = value => {
    const names = String(value || '').split(/[\n,;]+/).map(x => x.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24)).filter(Boolean);
    return [...new Set(names)].slice(0, 16);
  };
  const roleImage = roleId => ROLE_IMAGES[roleId] || '/images/roles/disciples.webp';
  const roleCard = (role, extra = '') => `
    <article class="special-role-card">
      <img class="special-role-image" src="${attr(role.image || roleImage(role.roleId))}" alt="${attr(role.title || 'Κάρτα ρόλου')}" loading="lazy" onerror="this.src='/images/roles/disciples.webp'">
      <div class="min-w-0 flex-1"><div class="special-role-title">${html(role.title || 'Μαθητής του Ιησού')}</div><p class="text-sm text-slate-600 mt-1">${html(role.description || '')}</p>${role.reference ? `<div class="text-xs font-bold text-indigo-700 mt-2">📖 ${html(role.reference)}</div>` : ''}${extra}</div>
    </article>`;

  proto.openMysteryMode = function () {
    this.stopSpecialPolling?.();
    this.specialGame = { gameType: 'mystery', tab: 'local', mode: 'local', room: null, isHost: false, pollTimer: null, pollingBusy: false };
    this.showView('mystery');
    this.renderMysterySetup();
  };

  proto.openPalermoMode = function () {
    this.stopSpecialPolling?.();
    this.specialGame = { gameType: 'palermo', tab: 'local', mode: 'local', room: null, isHost: false, pollTimer: null, pollingBusy: false, selectedRoles: [] };
    this.showView('palermo');
    document.getElementById('btn-palermo-roles')?.classList.remove('hidden');
    this.renderPalermoSetup();
  };

  proto.exitSpecialMode = async function () {
    const state = this.specialGame;
    this.stopSpecialPolling?.();
    if (state?.room?.code) {
      try { await this.specialGameAction({ action: 'leave', roomCode: state.room.code }); }
      catch (_) { /* Presence expiry is the fallback if the tab closes offline. */ }
    }
    this.specialGame = null;
    document.getElementById('btn-palermo-roles')?.classList.add('hidden');
    this.showView('home');
  };

  proto.specialSetupTab = function (tab) {
    if (!this.specialGame) return;
    if (this.specialGame.gameType === 'palermo' && this.specialGame.tab === 'local' && document.querySelector('[data-palermo-role]')) this.specialGame.selectedRoles = this.readSelectedPalermoRoles();
    this.specialGame.tab = tab === 'online' ? 'online' : 'local';
    if (this.specialGame.gameType === 'mystery') this.renderMysterySetup();
    else this.renderPalermoSetup();
  };

  proto.specialRoomAction = async function (payload) {
    const bridge = window.__JW_CLOUD_BRIDGE__;
    if (!bridge) throw new Error('Δεν φορτώθηκε η υπηρεσία Online. Κάνε ανανέωση της σελίδας.');
    if (!bridge.enabled) {
      const ready = await (this.cloudReadyPromise || bridge.init());
      if (!ready || !bridge.enabled) throw new Error('Δεν ολοκληρώθηκε η σύνδεση Firebase. Έλεγξε το διαδίκτυο και δοκίμασε ξανά.');
    }
    if (typeof bridge.specialGameAction !== 'function') throw new Error('Η υπηρεσία ειδικών παιχνιδιών δεν είναι διαθέσιμη σε αυτή την έκδοση.');
    try { return await bridge.specialGameAction(payload); }
    catch (error) {
      window.__BQ_TELEMETRY__?.capture('special-game-api', error?.message || 'Special game API request failed');
      throw error;
    }
  };

  proto.connectSpecialRoom = async function (isHost) {
    const state = this.specialGame;
    if (!state || state.connectionBusy) return;
    state.connectionBusy = true;
    const prefix = state.gameType === 'mystery' ? 'mystery' : 'palermo';
    const name = (document.getElementById(`${prefix}-online-name`)?.value || '').trim().slice(0, 24);
    const code = (document.getElementById(`${prefix}-online-code`)?.value || '').replace(/\D/g, '').slice(0, 4);
    if (!name) {
      state.connectionBusy = false;
      this.showToast('Γράψε πρώτα το όνομά σου.', 'warning');
      return;
    }
    if (!isHost && code.length !== 4) {
      state.connectionBusy = false;
      this.showToast('Πληκτρολόγησε τον τετραψήφιο κωδικό του δωματίου.', 'warning');
      return;
    }
    const root = document.getElementById(`${prefix}-root`);
    if (root) root.querySelectorAll('button').forEach(button => { button.disabled = true; });
    try {
      const response = await this.specialRoomAction(isHost
        ? { action: 'create', gameType: state.gameType, player: { name, avatar: '📖' } }
        : { action: 'join', roomCode: code, player: { name, avatar: '📖' } });
      state.mode = 'online';
      state.room = response.room;
      state.isHost = !!response.isHost;
      state.myId = window.__JW_CLOUD_BRIDGE__?.user?.uid || null;
      state.tab = 'online';
      this.startSpecialPolling();
      if (state.gameType === 'mystery') this.renderMysteryOnline();
      else this.renderPalermoOnline();
      this.showToast(isHost ? 'Δημιουργήθηκε το online δωμάτιο!' : 'Συνδέθηκες στο δωμάτιο!', 'success');
    } catch (error) {
      this.showToast(error?.message || 'Δεν ήταν δυνατή η σύνδεση στο δωμάτιο.', 'warning');
      if (state.gameType === 'mystery') this.renderMysterySetup();
      else this.renderPalermoSetup();
    } finally {
      state.connectionBusy = false;
    }
  };

  proto.startSpecialPolling = function () {
    this.stopSpecialPolling();
    const state = this.specialGame;
    if (!state?.room?.code) return;
    const poll = async () => {
      if (!this.specialGame || this.specialGame.pollingBusy || this.specialGame.actionBusy) return;
      const roomCode = this.specialGame.room.code;
      const requestVersion = Number(this.specialGame.roomMutationVersion) || 0;
      this.specialGame.pollingBusy = true;
      try {
        const response = await this.specialRoomAction({ action: 'get', roomCode });
        if (!this.specialGame || this.specialGame.room?.code !== roomCode || (Number(this.specialGame.roomMutationVersion) || 0) !== requestVersion) return;
        this.specialGame.room = response.room;
        this.specialGame.isHost = !!response.isHost;
        if (this.specialGame.roleGuideOpen) return;
        if (this.specialGame.gameType === 'mystery') this.renderMysteryOnline();
        else this.renderPalermoOnline();
      } catch (error) {
        const message = error?.message || 'Η online σύνδεση καθυστέρησε.';
        if (this.specialGame && this.specialGame.lastPollError !== message && !/καθυστέρησε|timeout|network/i.test(message)) this.showToast(message, 'warning');
        if (this.specialGame) this.specialGame.lastPollError = message;
      } finally {
        if (this.specialGame) this.specialGame.pollingBusy = false;
      }
    };
    poll();
    state.pollTimer = window.setInterval(poll, 2800);
  };

  proto.stopSpecialPolling = function () {
    if (this.specialGame?.pollTimer) window.clearInterval(this.specialGame.pollTimer);
    if (this.specialGame) this.specialGame.pollTimer = null;
  };

  proto.refreshSpecialRoom = async function (action, extra = {}) {
    const state = this.specialGame;
    if (!state?.room?.code || state.actionBusy) return null;
    state.actionBusy = true;
    state.roomMutationVersion = (Number(state.roomMutationVersion) || 0) + 1;
    try {
      const response = await this.specialRoomAction({ action, roomCode: state.room.code, ...extra });
      if (response.room) state.room = response.room;
      if (state.gameType === 'mystery') this.renderMysteryOnline();
      else this.renderPalermoOnline();
      return response;
    } finally { if (this.specialGame) this.specialGame.actionBusy = false; }
  };


  proto.copyTextFallback = async function (text, message = 'Αντιγράφηκε.') {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(String(text));
      else {
        const field = document.createElement('textarea');
        field.value = String(text);
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Η αντιγραφή δεν υποστηρίζεται από αυτή τη συσκευή.');
      }
      this.showToast(message, 'success');
    } catch (error) { this.showToast(error?.message || 'Δεν έγινε αντιγραφή.', 'warning'); }
  };

  proto.renderSpecialModeTabs = function (tab) {
    return `<div class="special-mode-tabs"><button type="button" class="${tab === 'local' ? 'active' : ''}" onclick="app.specialSetupTab('local')">📱 Μία συσκευή</button><button type="button" class="${tab === 'online' ? 'active' : ''}" onclick="app.specialSetupTab('online')">🌐 Online με φίλους</button></div>`;
  };

  proto.renderSpecialOnlineConnect = function (prefix, gameType) {
    return `<div class="special-panel space-y-4">
      <div class="flex items-center gap-3"><div class="text-3xl">🌐</div><div><h3 class="font-black text-slate-900">Online δωμάτιο</h3><p class="text-xs text-slate-500">Δημιούργησε δωμάτιο ή μπες με τον κωδικό ενός φίλου.</p></div></div>
      <label class="block text-sm font-bold text-slate-700">Το όνομά σου<input id="${prefix}-online-name" maxlength="24" autocomplete="nickname" class="special-input mt-1" placeholder="π.χ. Κώστας"></label>
      <div class="grid sm:grid-cols-2 gap-3"><button type="button" onclick="app.connectSpecialRoom(true)" class="special-primary-button">＋ Δημιουργία δωματίου</button><div class="space-y-2"><input id="${prefix}-online-code" inputmode="numeric" maxlength="4" class="special-input text-center tracking-[.35em] font-black" placeholder="ΚΩΔΙΚΟΣ"><button type="button" onclick="app.connectSpecialRoom(false)" class="special-secondary-button w-full">Είσοδος στο δωμάτιο →</button></div></div>
      <p class="text-[11px] text-slate-500">Η online λειτουργία απαιτεί ενεργή σύνδεση Firebase και το ίδιο game build σε όλους τους παίκτες.</p>
    </div>`;
  };

  // -------------------------- ΜΥΣΤΙΚΗ ΤΑΥΤΟΤΗΤΑ --------------------------
  proto.renderMysterySetup = function () {
    const root = document.getElementById('mystery-root');
    const state = this.specialGame;
    if (!root || !state) return;
    root.innerHTML = `${this.renderSpecialModeTabs(state.tab)}${state.tab === 'local' ? `
      <div class="special-panel space-y-4"><div><h3 class="text-lg font-black text-slate-900">📱 Παίξτε από μία συσκευή</h3><p class="text-sm text-slate-500 mt-1">Γράψτε τα ονόματα των παικτών. Θα παίζετε με τη σειρά, χωρίς να αποκαλύπτονται οι απαντήσεις πριν ολοκληρωθεί κάθε στοιχείο.</p></div>
      <label class="block text-sm font-bold text-slate-700">Ονόματα παικτών (2–8, ένα ανά γραμμή)<textarea id="mystery-local-players" class="special-input mt-1 min-h-32" placeholder="Παίκτης 1&#10;Παίκτης 2">Παίκτης 1\nΠαίκτης 2</textarea></label>
      <div class="flex flex-wrap gap-2"><button type="button" onclick="app.startMysteryLocal()" class="special-primary-button">🔎 Ξεκινήστε το μυστήριο</button><button type="button" onclick="app.startMysterySolo()" class="special-secondary-button">🎯 Ατομικό παιχνίδι</button></div></div>` : this.renderSpecialOnlineConnect('mystery', 'mystery')}`;
  };

  proto.startMysteryLocal = function () {
    const names = makeNames(document.getElementById('mystery-local-players')?.value || '');
    if (names.length < 2 || names.length > 8) { this.showToast('Η τοπική Μυστική Ταυτότητα χρειάζεται 2–8 διαφορετικά ονόματα.', 'warning'); return; }
    this.beginMysteryLocal(names);
  };

  proto.startMysterySolo = function () {
    const name = (document.getElementById('mystery-local-players')?.value || 'Εσύ').split(/[\n,;]/)[0].trim().slice(0, 24) || 'Εσύ';
    this.beginMysteryLocal([name]);
  };

  proto.beginMysteryLocal = function (names) {
    const cases = shuffled(DATA.mysteryCases).slice(0, 5);
    this.specialGame.mode = 'local';
    this.specialGame.local = {
      players: names.map((name, index) => ({ id: `mystery-${index}`, name, score: 0, correct: 0, solved: false })),
      cases, caseIndex: 0, clueIndex: 0, attempts: {}, turnIndex: 0, revealed: false, finished: false,
      stageReady: false, lastPlayerId: null
    };
    this.showView('mystery');
    this.renderMysteryLocal();
  };

  proto.currentMysteryStage = function () {
    const game = this.specialGame?.local;
    if (!game) return null;
    const item = game.cases[game.caseIndex];
    if (!item) return null;
    const unsolved = game.players.filter(player => !player.solved);
    const ordered = [...game.players.slice(game.turnIndex), ...game.players.slice(0, game.turnIndex)];
    const current = ordered.find(player => !player.solved && !game.attempts[player.id]) || null;
    return { item, unsolved, current };
  };

  proto.renderMysteryLocal = function () {
    const root = document.getElementById('mystery-root');
    const game = this.specialGame?.local;
    if (!root || !game) return;
    if (game.finished) {
      const ranking = [...game.players].sort((a, b) => b.score - a.score);
      root.innerHTML = `<div class="special-panel space-y-4"><div class="text-5xl text-center">🏆</div><h3 class="text-2xl font-black text-center">Ολοκληρώθηκε η Μυστική Ταυτότητα!</h3><p class="text-sm text-slate-500 text-center">Παίξατε ${game.cases.length} βιβλικά μυστήρια.</p><div class="space-y-2">${ranking.map((p, i) => `<div class="special-score-row"><strong>${i + 1}. ${html(p.name)}</strong><span>${p.correct} σωστές · ${p.score} πόντοι</span></div>`).join('')}</div><button type="button" onclick="app.openMysteryMode()" class="special-primary-button w-full">Παίξτε ξανά</button></div>`;
      return;
    }
    const stage = this.currentMysteryStage();
    if (!stage) { game.finished = true; this.renderMysteryLocal(); return; }
    const { item, unsolved, current } = stage;
    const allTried = !current && unsolved.length > 0;
    const hasWinner = game.players.some(player => player.solved);
    const stageDone = game.players.every(player => player.solved || game.attempts[player.id]);
    const showReveal = !unsolved.length || (stageDone && game.clueIndex >= item.clues.length - 1);
    const stageScore = [100, 70, 40][Math.min(2, game.clueIndex)];
    root.innerHTML = `<div class="special-game-shell space-y-4">
      <div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΜΥΣΤΙΚΗ ΤΑΥΤΟΤΗΤΑ · ${game.caseIndex + 1}/${game.cases.length}</div><h3 class="text-2xl font-black mt-1">Ποιο βιβλικό πρόσωπο είναι;</h3></div><div class="special-round-badge">${stageScore} πόντοι διαθέσιμοι</div></div>
      <div class="grid sm:grid-cols-[1.2fr_.8fr] gap-4"><div class="space-y-3"><div class="special-panel"><div class="font-black text-indigo-900 mb-2">📜 Στοιχεία</div>${item.clues.slice(0, game.clueIndex + 1).map((clue, i) => `<div class="special-clue"><span>${i + 1}</span><p>${html(clue)}</p></div>`).join('')}
      ${!showReveal && stageDone && game.clueIndex < 2 ? `<button type="button" onclick="app.revealMysteryLocalClue()" class="special-secondary-button w-full mt-3">🔓 Αποκάλυψε το επόμενο στοιχείο</button>` : ''}
      ${showReveal ? `<div class="special-reveal-answer mt-4"><div class="text-xs font-black uppercase text-emerald-700">ΣΩΣΤΗ ΑΠΑΝΤΗΣΗ</div><div class="text-2xl font-black text-emerald-900">${html(item.answer)}</div><div class="text-xs text-slate-600 mt-1">📖 ${html(item.reference)}</div><button type="button" onclick="app.nextMysteryLocalCase()" class="special-primary-button w-full mt-3">Επόμενο μυστήριο →</button></div>` : ''}</div>
      ${!showReveal && !stageDone && current ? `<div class="special-panel space-y-3"><div class="text-xs font-bold text-indigo-700">ΣΕΙΡΑ ΕΧΕΙ</div><div class="text-xl font-black text-slate-900">${html(current.name)}</div><p class="text-sm text-slate-500">Διάλεξε μία απάντηση. Η απάντηση δεν αποκαλύπτεται στους υπόλοιπους μέχρι να τελειώσει το στοιχείο.</p><div class="grid sm:grid-cols-2 gap-2">${item.options.map((option, i) => `<button type="button" onclick="app.submitMysteryLocalAnswer(${i})" class="special-option-button"><span>${'ΑΒΓΔ'[i]}</span>${html(option)}</button>`).join('')}</div></div>` : !showReveal && stageDone && !current ? `<div class="special-panel"><div class="font-black text-indigo-900">Όλοι έδωσαν την απάντησή τους.</div><p class="text-sm text-slate-600 mt-1">${hasWinner ? 'Υπάρχουν παίκτες που βρήκαν την ταυτότητα.' : 'Κανείς δεν το βρήκε ακόμη.'}</p><button type="button" onclick="app.revealMysteryLocalClue()" class="special-secondary-button w-full mt-3">${game.clueIndex < 2 ? 'Αποκάλυψε επόμενο στοιχείο' : 'Αποκάλυψε απάντηση'}</button></div>` : ''}</div>
      <aside class="special-panel"><div class="font-black text-slate-900 mb-2">🏆 Βαθμολογία</div>${game.players.map(p => `<div class="special-score-row"><span>${html(p.name)} ${p.solved ? '✓' : ''}</span><strong>${p.score}</strong></div>`).join('')}<div class="text-[11px] text-slate-500 mt-3">Σωστή απάντηση στο 1ο στοιχείο: 100 πόντοι · 2ο: 70 · 3ο: 40.</div></aside></div>
      <button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος στην αρχική</button>
    </div>`;
  };

  proto.submitMysteryLocalAnswer = function (optionIndex) {
    const game = this.specialGame?.local;
    const stage = this.currentMysteryStage();
    if (!game || !stage?.current || game.revealed) return;
    const option = stage.item.options[Number(optionIndex)];
    if (!option) return;
    const player = stage.current;
    game.attempts[player.id] = true;
    game.lastPlayerId = player.id;
    if (option === stage.item.answer) {
      player.solved = true;
      player.correct += 1;
      player.score += [100, 70, 40][Math.min(2, game.clueIndex)];
    }
    const next = game.players.findIndex((candidate, index) => index > game.turnIndex && !candidate.solved && !game.attempts[candidate.id]);
    const wrapped = game.players.findIndex(candidate => !candidate.solved && !game.attempts[candidate.id]);
    game.turnIndex = next >= 0 ? next : wrapped >= 0 ? wrapped : 0;
    this.renderMysteryLocal();
  };

  proto.revealMysteryLocalClue = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    const item = game.cases[game.caseIndex];
    if (!item) return;
    if (game.clueIndex < item.clues.length - 1) {
      game.clueIndex += 1;
      game.attempts = {};
      game.turnIndex = 0;
      game.players.forEach(player => { if (!player.solved) return; });
    } else {
      game.revealed = true;
    }
    this.renderMysteryLocal();
  };

  proto.nextMysteryLocalCase = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    game.caseIndex += 1;
    if (game.caseIndex >= game.cases.length) game.finished = true;
    else {
      game.clueIndex = 0;
      game.attempts = {};
      game.players.forEach(player => { player.solved = false; });
      game.turnIndex = 0;
      game.revealed = false;
    }
    this.renderMysteryLocal();
  };

  proto.renderMysteryOnline = function () {
    const root = document.getElementById('mystery-root');
    const state = this.specialGame;
    if (!root || !state) return;
    const room = state.room;
    if (!room) { this.renderMysterySetup(); return; }
    const players = Array.isArray(room.players) ? room.players : [];
    if (room.status === 'lobby') {
      root.innerHTML = `<div class="special-panel space-y-4"><div class="flex flex-wrap items-center justify-between gap-3"><div><div class="text-xs font-black uppercase text-emerald-700">ONLINE ΔΩΜΑΤΙΟ</div><h3 class="text-2xl font-black">Κωδικός: <span class="tracking-[.2em]">${html(room.code)}</span></h3></div><button type="button" onclick="app.copyTextFallback('${attr(room.code)}','Αντιγράφηκε ο κωδικός δωματίου.')" class="special-secondary-button">📋 Αντιγραφή κωδικού</button></div><div class="grid sm:grid-cols-2 gap-3">${players.map(p => `<div class="special-score-row"><span>${html(p.avatar)} ${html(p.name)}</span><strong>${p.id === room.hostId ? '👑 Host' : 'Συνδεδεμένος'}</strong></div>`).join('')}</div>${state.isHost ? `<button type="button" onclick="app.startMysteryOnline()" class="special-primary-button w-full" ${players.length < 2 ? 'disabled' : ''}>🔎 Ξεκίνα τη Μυστική Ταυτότητα</button>` : `<p class="text-sm text-slate-500 text-center">Περιμένεις τον δημιουργό να ξεκινήσει. Κάλεσε φίλους με τον κωδικό παραπάνω.</p>`}<button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος από το δωμάτιο</button></div>`;
      return;
    }
    const mystery = room.mystery || {};
    if (room.status === 'finished') {
      root.innerHTML = `<div class="special-panel text-center space-y-4"><div class="text-5xl">🏆</div><h3 class="text-2xl font-black">Η Μυστική Ταυτότητα ολοκληρώθηκε!</h3><div class="space-y-2 text-left">${players.slice().sort((a,b)=>b.score-a.score).map((p,i)=>`<div class="special-score-row"><span>${i+1}. ${html(p.name)}</span><strong>${p.score} πόντοι · ${p.correct} σωστές</strong></div>`).join('')}</div><button type="button" onclick="app.openMysteryMode()" class="special-primary-button w-full">Νέα παρτίδα</button></div>`;
      return;
    }
    const item = mystery.currentCase;
    if (!item) {
      root.innerHTML = `<div class="special-panel text-center space-y-3"><h3 class="text-2xl font-black">Η παρτίδα ολοκληρώθηκε!</h3>${players.slice().sort((a,b)=>b.score-a.score).map((p,i)=>`<div class="special-score-row"><span>${i+1}. ${html(p.name)}</span><strong>${p.score} πόντοι</strong></div>`).join('')}<button onclick="app.openMysteryMode()" class="special-primary-button w-full">Νέα παρτίδα</button></div>`;
      return;
    }
    const myAnswer = room.myAnswer;
    root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ONLINE ΜΥΣΤΙΚΗ ΤΑΥΤΟΤΗΤΑ · ${mystery.caseIndex + 1}/${mystery.totalCases}</div><h3 class="text-2xl font-black mt-1">Ποιο βιβλικό πρόσωπο είναι;</h3></div><div class="special-round-badge">${mystery.answerCount}/${players.length} απαντήσεις</div></div><div class="grid sm:grid-cols-[1.2fr_.8fr] gap-4"><div class="special-panel space-y-3"><div class="font-black text-indigo-900">📜 Στοιχεία</div>${(item.clues || []).map((clue,i)=>`<div class="special-clue"><span>${i+1}</span><p>${html(clue)}</p></div>`).join('')}${myAnswer ? `<div class="special-reveal-answer"><strong>${myAnswer.correct ? '✅ Σωστά!' : '📖 Δοκίμασε την επόμενη φορά'}</strong><p>${html(myAnswer.answer || '')} · +${Number(myAnswer.points)||0} πόντοι</p><p class="text-xs">${html(myAnswer.reference || '')}</p></div>` : `<div class="grid sm:grid-cols-2 gap-2">${item.options.map((option,i)=>`<button onclick="app.submitMysteryOnlineAnswer(${i})" class="special-option-button"><span>${'ΑΒΓΔ'[i]}</span>${html(option)}</button>`).join('')}</div>`}${state.isHost ? `<div class="flex flex-wrap gap-2"><button onclick="app.revealMysteryOnlineClue()" class="special-secondary-button" ${mystery.clueIndex >= 2 ? 'disabled' : ''}>🔓 Επόμενο στοιχείο</button><button onclick="app.nextMysteryOnlineCase()" class="special-primary-button">Επόμενο μυστήριο →</button></div>` : '<p class="text-xs text-slate-500">Περιμένεις τα επόμενα στοιχεία από τον host.</p>'}</div><aside class="special-panel"><div class="font-black mb-2">🏆 Κατάταξη</div>${players.slice().sort((a,b)=>b.score-a.score).map(p=>`<div class="special-score-row"><span>${html(p.name)}</span><strong>${p.score}</strong></div>`).join('')}</aside></div></div>`;
  };

  proto.startMysteryOnline = async function () { try { await this.refreshSpecialRoom('mysteryStart'); } catch (error) { this.showToast(error.message || 'Δεν ξεκίνησε η παρτίδα.', 'warning'); } };
  proto.revealMysteryOnlineClue = async function () { try { await this.refreshSpecialRoom('mysteryReveal'); } catch (error) { this.showToast(error.message || 'Δεν αποκαλύφθηκε το στοιχείο.', 'warning'); } };
  proto.submitMysteryOnlineAnswer = async function (index) {
    const item = this.specialGame?.room?.mystery?.currentCase;
    const answer = item?.options?.[Number(index)];
    if (!answer) return;
    try {
      const result = await this.refreshSpecialRoom('mysteryAnswer', { answer });
      this.showToast(result?.correct ? `Σωστά! +${result.points} πόντοι.` : 'Η απάντησή σου καταχωρίστηκε.', result?.correct ? 'success' : 'info');
    } catch (error) { this.showToast(error.message || 'Δεν καταχωρίστηκε η απάντηση.', 'warning'); }
  };
  proto.nextMysteryOnlineCase = async function () { try { await this.refreshSpecialRoom('mysteryNext'); } catch (error) { this.showToast(error.message || 'Δεν προχώρησε το μυστήριο.', 'warning'); } };

  // -------------------------- ΒΙΒΛΙΚΟ ΠΑΛΕΡΜΟ ----------------------------
  proto.renderPalermoSetup = function () {
    const root = document.getElementById('palermo-root');
    const state = this.specialGame;
    if (!root || !state) return;
    const selected = state.selectedRoles || [];
    root.innerHTML = `${this.renderSpecialModeTabs(state.tab)}${state.tab === 'local' ? `
      <div class="special-panel space-y-4"><div><h3 class="text-lg font-black text-slate-900">📱 Παίξτε από μία συσκευή</h3><p class="text-sm text-slate-500 mt-1">Η συσκευή περνά από παίκτη σε παίκτη για να δει ο καθένας κρυφά τον ρόλο του. Χρειάζονται 6–16 παίκτες.</p></div>
      <label class="block text-sm font-bold text-slate-700">Ονόματα παικτών<textarea id="palermo-local-players" oninput="app.updatePalermoBalanceHint()" class="special-input mt-1 min-h-36" placeholder="Παίκτης 1&#10;Παίκτης 2&#10;...">Παίκτης 1\nΠαίκτης 2\nΠαίκτης 3\nΠαίκτης 4\nΠαίκτης 5\nΠαίκτης 6\nΠαίκτης 7\nΠαίκτης 8</textarea></label>
      <div class="special-role-config"><div class="font-black text-slate-900">⚖️ Επίλεξε τους ειδικούς ρόλους</div><p class="text-xs text-slate-600 mt-1">Οι Κάιν και Αχαάβ συμμετέχουν πάντα. Ο Λουκάς και ο Παύλος είναι προαιρετικοί. Επίλεξε ποιους επιπλέον χαρακτήρες θέλεις. Οι υπόλοιπες θέσεις συμπληρώνονται αυτόματα από τον ρόλο Μαθητής του Ιησού.</p>
      <div class="special-disciple-info mt-3"><img src="/images/roles/disciples.webp" alt="Μαθητής του Ιησού" loading="lazy"><div><strong>📖 Μαθητής του Ιησού — βασικός ρόλος</strong><p>Η βασική κάρτα ρόλου είναι «Μαθητής του Ιησού». Δεν έχει ειδική ικανότητα· οι παίκτες συζητούν, παρατηρούν και ψηφίζουν για να εντοπίσουν τους δολοφόνους.</p><span>Πάντα διαθέσιμος · συμπληρώνει τις ελεύθερες θέσεις</span></div></div>
      <div class="grid sm:grid-cols-2 gap-2 mt-3">${SPECIAL_ROLE_OPTIONS.map(([id, label]) => `<label class="special-role-toggle"><input type="checkbox" data-palermo-role="${id}" ${selected.includes(id) ? 'checked' : ''} onchange="app.updatePalermoBalanceHint()"><span><strong>${html(label)}</strong><small>${html(ROLE_INFO[id]?.shortDescription || ROLE_INFO[id]?.description || '')}</small></span></label>`).join('')}</div>
      <button type="button" onclick="app.showPalermoRules()" class="special-secondary-button w-full mt-3">📖 Δες αναλυτικές οδηγίες για όλους τους ρόλους</button><div id="palermo-balance-hint" class="mt-3"></div><div class="flex flex-wrap gap-2 mt-2"><button type="button" onclick="app.randomPalermoComposition()" class="special-secondary-button flex-1">🎲 Δώσε τυχαίους ρόλους</button><button type="button" onclick="app.showPalermoCompositions()" class="special-secondary-button flex-1">📋 Όλες οι συμβατές συνθέσεις</button></div></div>
      <div class="flex flex-wrap gap-2"><button type="button" onclick="app.startPalermoLocal()" class="special-primary-button">🎭 Μοίρασε μυστικούς ρόλους</button><button type="button" onclick="app.showPalermoRules()" class="special-secondary-button">📖 Πώς παίζεται;</button></div></div>` : this.renderSpecialOnlineConnect('palermo', 'palermo')}`;
    this.updatePalermoBalanceHint?.();
  };

  proto.readSelectedPalermoRoles = function () {
    const selected = ['cain', 'ahab'];
    document.querySelectorAll('[data-palermo-role]:checked').forEach(input => {
      const id = input.getAttribute('data-palermo-role');
      if (id === 'aquila') selected.push('aquila', 'priscilla');
      else if (id === 'david') selected.push('david', 'jonathan');
      else selected.push(id);
    });
    return [...new Set(selected)];
  };

  proto.assignPalermoLocalRoles = function (names, selectedRoles) {
    if (!Array.isArray(names) || names.length < 6 || names.length > 16) throw new Error('Το Βιβλικό Παλέρμο χρειάζεται 6–16 παίκτες.');
    const selected = new Set(['cain', 'ahab', ...(selectedRoles || [])]);
    for (const id of selected) if (!ROLE_INFO[id] || id === 'disciple') throw new Error('Βρέθηκε μη έγκυρος ρόλος.');
    for (const pair of [['aquila', 'priscilla'], ['david', 'jonathan']]) {
      if (selected.has(pair[0]) !== selected.has(pair[1])) throw new Error('Οι ρόλοι των ζευγαριών πρέπει να επιλέγονται μαζί.');
    }
    if (selected.size > names.length) throw new Error(`Επίλεξες ${selected.size} ειδικούς ρόλους αλλά έχεις ${names.length} παίκτες. Πρόσθεσε παίκτες ή αφαίρεσε ρόλους.`);
    const roleIds = [...selected];
    while (roleIds.length < names.length) roleIds.push('disciple');
    const evilCount = roleIds.filter(roleId => ROLE_INFO[roleId]?.team === 'evil').length;
    const goodCount = roleIds.filter(roleId => ROLE_INFO[roleId]?.team === 'good').length;
    if (evilCount >= goodCount) throw new Error('Οι κακοί είναι ισάριθμοι ή περισσότεροι από τους καλούς στην αρχή. Αφαίρεσε έναν κακό ρόλο ή πρόσθεσε παίκτες.');
    const players = shuffled(names).map((name, index) => ({ id: `palermo-${index}-${Math.random().toString(36).slice(2, 6)}`, name, alive: true, score: 0, ready: false }));
    const roles = shuffled(roleIds);
    players.forEach((player, index) => {
      player.roleId = roles[index];
      player.team = ROLE_INFO[roles[index]].team;
      player.hasDefected = false;
      player.abilityUsed = false;
      player.knownKillers = [];
      player.partnerId = null;
      player.friendId = null;
    });
    const byRole = Object.fromEntries(players.map(player => [player.roleId, player.id]));
    for (const [killer, other] of [['cain', 'ahab'], ['ahab', 'cain']]) {
      const actor = players.find(player => player.roleId === killer);
      if (actor && byRole[other]) actor.knownKillers = [byRole[other]];
    }
    const paul = players.find(player => player.roleId === 'paul');
    players.forEach(player => { player.hasPaulInGame = !!paul; });
    if (paul && byRole.cain) paul.knownKillers = [byRole.cain];
    const delilah = players.find(player => player.roleId === 'delilah');
    if (delilah) delilah.knownKillers = [byRole.cain, byRole.ahab].filter(Boolean);
    for (const [a, b] of [['aquila', 'priscilla']]) {
      const first = players.find(player => player.roleId === a);
      const second = players.find(player => player.roleId === b);
      if (first && second) { first.partnerId = second.id; second.partnerId = first.id; }
    }
    for (const [a, b] of [['david', 'jonathan']]) {
      const first = players.find(player => player.roleId === a);
      const second = players.find(player => player.roleId === b);
      if (first && second) { first.friendId = second.id; second.friendId = first.id; }
    }
    return players;
  };

  proto.palermoBalanceInput = function () {
    const api = window.PalermoRoleBalance;
    if (!api) return null;
    const state = this.specialGame;
    const selectedRoleIds = this.readSelectedPalermoRoles();
    if (state?.room && (state.room.status === 'lobby' || state.room.palermo?.phase === 'role-selection' || state.room.palermo?.phase === 'lobby')) {
      return { playerCount: state.room.players?.length || 0, selectedRoleIds, roles: ROLE_INFO };
    }
    const names = makeNames(document.getElementById('palermo-local-players')?.value || '');
    return { playerCount: names.length, selectedRoleIds, roles: ROLE_INFO };
  };

  proto.updatePalermoBalanceHint = function () {
    const box = document.getElementById('palermo-balance-hint');
    if (!box) return;
    const input = this.palermoBalanceInput();
    if (!input) { box.innerHTML = ''; return; }
    const analysis = window.PalermoRoleBalance.analyzePalermoSetup({ ...input, includeSuggestions: false });
    if (!analysis.valid) {
      box.innerHTML = `<div class="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">⚠️ ${html(analysis.errors[0] || 'Μη έγκυρη σύνθεση ρόλων.')}${analysis.errors.length > 1 ? ` (+${analysis.errors.length - 1})` : ''}</div>`;
      return;
    }
    const critical = analysis.issues.filter(i => i.severity === 'critical').length;
    const warning = analysis.issues.filter(i => i.severity === 'warning').length;
    const counts = analysis.composition.counts;
    const summary = `Καλοί ${counts.good} (μαθητές ${counts.disciple}) · Κακοί ${counts.evil} · Ανεξάρτητοι ${counts.independent}`;
    if (critical) box.innerHTML = `<div class="rounded-2xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900"><strong>🔴 ${critical} κρίσιμο/α ${warning} προειδοποίηση/εις ισορροπίας</strong><br>${html(summary)}<br><span class="text-rose-700">Η παρτίδα μπορεί να κριθεί από μια και μοναδική επιλογή ρόλου. Πάτησε «Μοίρασε ρόλους» για την αναλυτική αναφορά.</span></div>`;
    else if (warning) box.innerHTML = `<div class="rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"><strong>🟠 ${warning} προειδοποίηση/εις ισορροπίας</strong><br>${html(summary)}<br><span class="text-amber-800">Η σύνθεση λειτουργεί, αλλά έχει ευαίσθητα σημεία. Πάτησε «Μοίρασε ρόλους» για λεπτομέρειες.</span></div>`;
    else box.innerHTML = `<div class="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">✅ Ισορροπημένη σύνθεση — ${html(summary)}</div>`;
  };

  proto.showPalermoBalanceReport = function (analysis, { onProceed, onCancel, proceedLabel = '🎭 Συνέχισε παρτίδα', infoOnly = false } = {}) {
    document.getElementById('palermo-balance-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'palermo-balance-overlay';
    overlay.className = 'fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4';
    const counts = analysis.composition?.counts || {};
    const severityLabel = { critical: '🔴 Κρίσιμο', warning: '🟠 Προειδοποίηση', info: '🔵 Πληροφορία' };
    const issuesHtml = (analysis.issues || []).map(issue => `<li class="rounded-2xl border ${issue.severity === 'critical' ? 'border-rose-300 bg-rose-50' : issue.severity === 'warning' ? 'border-amber-300 bg-amber-50' : 'border-sky-200 bg-sky-50'} px-3 py-2"><strong>${severityLabel[issue.severity] || issue.severity} — ${html(issue.title)}</strong><p class="text-xs mt-1 text-slate-700">${html(issue.detail)}</p><p class="text-[10px] mt-1 font-black uppercase tracking-wide text-slate-500">Κανόνας: ${html(issue.code)}</p></li>`).join('');
    const unitLabel = id => SPECIAL_ROLE_OPTIONS.find(([unit]) => unit === id)?.[1] || ROLE_INFO[id]?.title || id;
    const suggestionsHtml = (analysis.suggestions || []).length ? `<div class="rounded-2xl border border-indigo-200 bg-indigo-50 p-3"><div class="font-black text-indigo-900 text-sm">💡 Εναλλακτικές συνθέσεις (πρόταση — δεν αλλάζει την επιλογή σου)</div><ul class="mt-2 space-y-2 text-xs text-slate-700">${analysis.suggestions.map(s => `<li><strong>${s.units.map(unitLabel).join(' + ') || 'Μόνο Μαθητές'}</strong><br><span class="text-slate-500">${s.changes === 0 ? 'ίδια σύνθεση' : `${s.changes} αλλαγή(ές)`} · ${html(s.note || '')}</span></li>`).join('')}</ul></div>` : '';
    overlay.innerHTML = `<div class="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl animate-pop"><div class="flex items-start justify-between gap-3"><div><div class="text-xs font-black uppercase tracking-widest text-rose-600">Έλεγχος ισορροπίας Παλέρμο</div><h3 class="text-xl font-black text-slate-900 mt-1">Αναλυτική αναφορά σύνθεσης</h3></div><button type="button" id="palermo-balance-close" class="special-secondary-button px-3 py-1.5 text-xs">✕</button></div><div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">${[['Καλοί', counts.good], ['Κακοί', counts.evil], ['Ανεξάρτητοι', counts.independent], ['Μαθητές', counts.disciple]].map(([label, value]) => `<div class="rounded-2xl bg-slate-100 px-2 py-2"><div class="text-lg font-black">${value ?? '—'}</div><div class="text-[10px] font-bold uppercase text-slate-500">${label}</div></div>`).join('')}</div><ul class="space-y-2">${issuesHtml || '<li class="text-sm text-slate-500">Δεν βρέθηκαν σημεία προς αξιολόγηση.</li>'}</ul>${suggestionsHtml}<p class="text-[11px] text-slate-500">Ο έλεγχος είναι ενδεικτικός και δεν αλλάζει τους κανόνες του παιχνιδιού. Μπορείς να προχωρήσεις με οποιαδήποτε έγκυρη σύνθεση.</p><div class="flex flex-wrap gap-2 justify-end">${infoOnly ? '<button type="button" id="palermo-balance-close-only" class="special-secondary-button">Κλείσε</button>' : `<button type="button" id="palermo-balance-cancel" class="special-secondary-button">Επίλεξε ξανά ρόλους</button>${onProceed ? `<button type="button" id="palermo-balance-proceed" class="special-primary-button">${html(proceedLabel)}</button>` : ''}`}</div></div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#palermo-balance-close')?.addEventListener('click', () => { overlay.remove(); onCancel?.(); });
    overlay.querySelector('#palermo-balance-close-only')?.addEventListener('click', () => overlay.remove());
    overlay.querySelector('#palermo-balance-cancel')?.addEventListener('click', () => { overlay.remove(); onCancel?.(); });
    overlay.querySelector('#palermo-balance-proceed')?.addEventListener('click', () => { overlay.remove(); onProceed?.(); });
    overlay.addEventListener('click', event => { if (event.target === overlay) { overlay.remove(); onCancel?.(); } });
  };

  proto.palermoUnitLabel = function (id) {
    return SPECIAL_ROLE_OPTIONS.find(([unit]) => unit === id)?.[1] || ROLE_INFO[id]?.title || id;
  };

  // Εφαρμογή έτοιμης σύνθεσης στα checkboxes χωρίς να αλλάξει παίκτες/κανόνες.
  proto.applyPalermoComposition = function (composition) {
    const units = new Set(composition?.units || []);
    document.querySelectorAll('[data-palermo-role]').forEach(input => {
      input.checked = units.has(input.getAttribute('data-palermo-role'));
    });
    const selected = this.readSelectedPalermoRoles?.();
    if (Array.isArray(selected)) this.specialGame.selectedRoles = selected;
    this.updatePalermoBalanceHint?.();
  };

  proto.randomPalermoComposition = function () {
    const api = window.PalermoRoleBalance;
    const input = this.palermoBalanceInput();
    if (!api || !input) { this.showToast('⚠️ Ο αναλυτής ισορροπίας δεν είναι διαθέσιμος.', 'warning'); return; }
    const pick = api.pickRandomPalermoComposition({ ...input, roles: ROLE_INFO });
    if (!pick) { this.showToast('Δεν βρέθηκε έγκυρη μη κρίσιμη σύνθεση για αυτόν τον αριθμό παικτών.', 'warning'); return; }
    this.applyPalermoComposition(pick);
    const analysis = api.analyzePalermoSetup({ ...input, selectedRoleIds: pick.roleIds, roles: ROLE_INFO, includeSuggestions: true });
    this.showPalermoBalanceReport(analysis, { infoOnly: true });
  };

  proto.showPalermoCompositions = function () {
    const api = window.PalermoRoleBalance;
    const input = this.palermoBalanceInput();
    if (!api || !input) { this.showToast('⚠️ Ο αναλυτής ισορροπίας δεν είναι διαθέσιμος.', 'warning'); return; }
    const { clean, warning } = api.listCompatibleCompositions(input.playerCount, ROLE_INFO);
    document.getElementById('palermo-compositions-overlay')?.remove();
    if (!clean.length && !warning.length) {
      this.showToast('Δεν υπάρχουν συμβατές μη κρίσιμες συνθέσεις για αυτόν τον αριθμό παικτών.', 'warning');
      return;
    }
    const PAGE = 24;
    const items = [...clean.map(item => ({ ...item, section: 'clean' })), ...warning.map(item => ({ ...item, section: 'warning' }))];
    const pages = Math.ceil(items.length / PAGE);
    let page = 0;
    const overlay = document.createElement('div');
    overlay.id = 'palermo-compositions-overlay';
    overlay.className = 'fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4';
    const itemHtml = item => {
      const names = item.units.map(unit => html(this.palermoUnitLabel(unit).split('—')[0].trim())).join(' + ') || 'Μόνο Μαθητές';
      const badge = item.section === 'clean'
        ? '<span class="text-[10px] font-black uppercase text-emerald-700">✓ Καθαρή</span>'
        : `<span class="text-[10px] font-black uppercase text-amber-700">⚠ ${item.warnings} προειδ.</span>`;
      const counts = item.counts || {};
      return `<div class="flex items-center justify-between gap-2 rounded-2xl border ${item.section === 'clean' ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60'} px-3 py-2"><div class="min-w-0"><div class="text-xs font-black text-slate-800 truncate">${names}</div><div class="text-[10px] text-slate-500">Καλοί ${counts.good ?? '—'} · Κακοί ${counts.evil ?? '—'} · Ανεξ. ${counts.independent ?? '—'} ${badge}</div></div><button type="button" class="palermo-pick-composition special-secondary-button px-3 py-1.5 text-xs shrink-0" data-units="${attr(JSON.stringify(item.units))}">Επίλεξε</button></div>`;
    };
    const render = () => {
      const slice = items.slice(page * PAGE, (page + 1) * PAGE);
      let body = '';
      let lastSection = '';
      for (const item of slice) {
        if (item.section !== lastSection) {
          body += `<div class="text-[11px] font-black uppercase tracking-widest ${item.section === 'clean' ? 'text-emerald-700' : 'text-amber-700'} pt-2">${item.section === 'clean' ? `✓ Καθαρές συνθέσεις` : '⚠ Συνθέσεις με προειδοποιήσεις'}${page === 0 && item.section === 'warning' ? ` (${warning.length})` : ''}</div>`;
          lastSection = item.section;
        }
        body += itemHtml(item);
      }
      overlay.innerHTML = `<div class="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col p-5 sm:p-6 space-y-3 shadow-2xl animate-pop"><div class="flex items-start justify-between gap-3"><div><div class="text-xs font-black uppercase tracking-widest text-violet-700">Συμβατές συνθέσεις Παλέρμο</div><h3 class="text-xl font-black text-slate-900 mt-1">${clean.length + warning.length} μη κρίσιμες συνθέσεις</h3><p class="text-xs text-slate-500 mt-1">Οι καθαρές εμφανίζονται πρώτα. Η επιλογή ενημερώνει μόνο τα checkbox — η παρτίδα δεν ξεκινά αυτόματα.</p></div><button type="button" id="palermo-compositions-close" class="special-secondary-button px-3 py-1.5 text-xs">✕</button></div><div class="overflow-y-auto space-y-2 pr-1 flex-1">${body}</div><div class="flex items-center justify-between gap-2 pt-1"><button type="button" id="palermo-compositions-prev" class="special-secondary-button" ${page === 0 ? 'disabled' : ''}>← Προηγούμενη</button><span class="text-xs font-bold text-slate-500">Σελίδα ${page + 1}/${pages}</span><button type="button" id="palermo-compositions-next" class="special-secondary-button" ${page >= pages - 1 ? 'disabled' : ''}>Επόμενη →</button></div></div>`;
      overlay.querySelector('#palermo-compositions-close')?.addEventListener('click', () => overlay.remove());
      overlay.querySelector('#palermo-compositions-prev')?.addEventListener('click', () => { page = Math.max(0, page - 1); render(); });
      overlay.querySelector('#palermo-compositions-next')?.addEventListener('click', () => { page = Math.min(pages - 1, page + 1); render(); });
      overlay.querySelectorAll('.palermo-pick-composition').forEach(button => button.addEventListener('click', () => {
        const units = JSON.parse(button.getAttribute('data-units') || '[]');
        const flat = api.expandUnits(new Set(units));
        this.applyPalermoComposition({ units, roleIds: flat });
        overlay.remove();
        this.showToast('Η σύνθεση εφαρμόστηκε στα επιλεγμένα ρόλους.', 'success');
      }));
    };
    render();
    document.body.appendChild(overlay);
  };

  proto.gatePalermoStart = function (startFn) {
    const input = this.palermoBalanceInput();
    const api = window.PalermoRoleBalance;
    if (!api || !input) {
      this.showToast('⚠️ Ο αναλυτής ισορροπίας ρόλων δεν φορτώθηκε — η παρτίδα θα ξεκινήσει χωρίς ανάλυση.', 'warning');
      startFn();
      return;
    }
    const analysis = api.analyzePalermoSetup({ ...input, includeSuggestions: true });
    if (!analysis.valid) { this.showToast(analysis.errors[0] || 'Μη έγκυρη σύνθεση ρόλων.', 'warning'); return; }
    if (analysis.issues.some(i => i.severity !== 'info')) {
      this.showPalermoBalanceReport(analysis, {
        onProceed: () => startFn(),
        onCancel: () => {
          const kept = this.readSelectedPalermoRoles?.();
          if (Array.isArray(kept)) this.specialGame.selectedRoles = kept;
          if (this.specialGame?.room) this.renderPalermoOnline(); else this.renderPalermoSetup();
        }
      });
      return;
    }
    startFn();
  };

  proto.startPalermoLocal = function (skipBalanceCheck = false) {
    if (!skipBalanceCheck) { this.gatePalermoStart(() => this.startPalermoLocal(true)); return; }
    const names = makeNames(document.getElementById('palermo-local-players')?.value || '');
    const selected = this.readSelectedPalermoRoles();
    try {
      const players = this.assignPalermoLocalRoles(names, selected);
      this.specialGame.mode = 'local';
      this.specialGame.local = {
        players, selectedRoles: selected, phase: 'reveal', revealIndex: 0, roleShown: false,
        day: 0, nightActions: {}, nightSteps: [], nightStepIndex: 0, votes: {}, voteIndex: 0, isRunoff: false, runoffCandidates: [], lastVoteTally: [], lastVoteEliminated: [],
        eliminated: [], independentWinners: [], winner: null, privateMessage: '', lastEvent: 'Οι μυστικοί ρόλοι μοιράστηκαν.',
        talkSeconds: 60
      };
      this.renderPalermoLocal();
    } catch (error) { this.showToast(error.message || 'Δεν ξεκίνησε η παρτίδα.', 'warning'); }
  };

  proto.showPalermoRules = function () {
    const state = this.specialGame;
    if (!state?.local && (!state?.room?.palermo?.phase || state.room.palermo.phase === 'role-selection') && document.querySelector('[data-palermo-role]')) state.selectedRoles = this.readSelectedPalermoRoles();
    const root = document.getElementById('palermo-root');
    if (!root) return;
    const hasPaulInGame = state?.local
      ? state.local.players.some(player => player.roleId === 'paul')
      : state?.room?.palermo?.phase && state.room.palermo.phase !== 'lobby' && state.room.palermo.phase !== 'role-selection'
        ? state.room.palermo.hasPaulInGame
        : (state?.selectedRoles || []).includes('paul');
    if (state) { state.roleGuideReturn = state.local ? 'local-game' : state.room ? 'online-game' : 'setup'; state.roleGuideOpen = true; }
    const groups = [
      { title: '📖 Ομάδα καλών', ids: ['disciple','luke','paul','abigail','mordecai','aquila','priscilla','david','jonathan','judas'] },
      { title: '🎭 Ομάδα κακών', ids: ['cain','ahab','delilah','gehazi','absalom'] },
      { title: '⭐ Ανεξάρτητοι ρόλοι', ids: ['jezebel','joseph'] }
    ];
    const cards = groups.map(group => `<section class="space-y-3"><h4 class="text-lg font-black text-slate-900">${group.title}</h4><div class="grid md:grid-cols-2 gap-3">${group.ids.map(id => {
      const role = ROLE_INFO[id];
      if (!role) return '';
      const guideRole = { ...role };
      if (!hasPaulInGame && id === 'cain') {
        guideRole.description = 'Γνωρίζεις τον Αχαάβ και συνεργάζεστε για να απομακρύνετε τους καλούς.';
        guideRole.instructions = 'Γνωρίζεις τον Αχαάβ και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
      } else if (!hasPaulInGame && id === 'ahab') {
        guideRole.description = 'Γνωρίζεις τον Κάιν και συνεργάζεστε για να απομακρύνετε τους καλούς.';
        guideRole.instructions = 'Γνωρίζεις τον Κάιν και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
      }
      const instructions = guideRole.instructions || guideRole.description || '';
      const win = role.winCondition || 'Κερδίζεις σύμφωνα με τον στόχο της ομάδας σου.';
      const known = role.knowsAtStart ? `<p class="mt-2 text-xs font-bold text-indigo-800">Γνωρίζεις από την αρχή: ${html(role.knowsAtStart)}.</p>` : '';
      return `<article class="special-role-guide-card">${roleCard({ ...guideRole, roleId: id }, '')}<div class="special-role-guide-details"><div><strong>Τι κάνεις;</strong><p>${html(instructions)}</p></div>${known}<div><strong>Πώς κερδίζεις;</strong><p>${html(win)}</p></div><div class="special-role-reference-note">📖 Βιβλική αναφορά: ${html(role.reference || '—')}<br><span>Η αναφορά αφορά το βιβλικό πρόσωπο. Η ειδική ικανότητα είναι κανόνας του παιχνιδιού.</span></div></div></article>`;
    }).join('')}</div></section>`).join('');
    root.innerHTML = `<div class="special-panel space-y-5"><div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="text-2xl font-black">📖 Οδηγός ρόλων — Βιβλικό Παλέρμο</h3><p class="text-sm text-slate-600 mt-1">Δες ποια ομάδα έχει κάθε χαρακτήρας, τι γνωρίζει, πότε ενεργεί και ποιος είναι ο στόχος του.</p></div><button type="button" onclick="app.closePalermoRules()" class="special-secondary-button">← Επιστροφή στην παρτίδα</button></div><div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950"><strong>Βασικοί κανόνες:</strong> Η πρώτη νύχτα είναι μόνο για γνωριμία: ${hasPaulInGame ? 'ο Παύλος ο Αστυνομικός ανοίγει τα μάτια και ο Κάιν σηκώνει και κατεβάζει το χέρι.' : 'ο Κάιν και ο Αχαάβ ανοίγουν τα μάτια και αναγνωρίζονται μεταξύ τους.'} Δεν γίνονται αποχωρήσεις ή άλλες ικανότητες. Μετά την ψηφοφορία της 1ης μέρας ξεκινά η νύχτα 2. Την ημέρα συζητάτε και ψηφίζετε από τις συσκευές σας· μπορείτε να αλλάξετε ψήφο όσο η ψηφοφορία παραμένει ανοιχτή, και σε ισοπαλία γίνεται επαναψηφοφορία ανάμεσα στους ισόπαλους.</div>${cards}<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">Οι περιγραφές των ρόλων ακολουθούν τους βασικούς μηχανισμούς του Παλέρμο. Οι βιβλικές παραπομπές εξηγούν το πρόσωπο που εμπνέει τον ρόλο· οι ικανότητες και οι συνθήκες νίκης είναι κανόνες του παιχνιδιού.</div><button type="button" onclick="app.closePalermoRules()" class="special-primary-button">Επιστροφή στην παρτίδα</button></div>`;
  };

  proto.closePalermoRules = function () {
    if (this.specialGame) this.specialGame.roleGuideOpen = false;
    const returnTo = this.specialGame?.roleGuideReturn;
    if (returnTo === 'local-game') this.renderPalermoLocal();
    else if (returnTo === 'online-game') this.renderPalermoOnline();
    else this.renderPalermoSetup();
  };

  proto.localPalermoRole = function (player) {
    const info = ROLE_INFO[player.roleId] || ROLE_INFO.disciple;
    const known = (player.knownKillers || []).map(id => this.specialGame.local.players.find(other => other.id === id)?.name).filter(Boolean);
    const partner = player.partnerId || player.friendId;
    const partnerName = partner ? this.specialGame.local.players.find(other => other.id === partner)?.name : '';
    const role = { ...info, roleId: player.roleId, known, partnerName, partnerLabel: player.partnerId ? 'Ερωτευμένοι' : player.friendId ? 'Πιστοί φίλοι' : '', hasDefected: player.hasDefected, abilityUsed: player.abilityUsed };
    if (!player.hasPaulInGame && player.roleId === 'cain') {
      role.description = 'Γνωρίζεις τον Αχαάβ και συνεργάζεστε για να απομακρύνετε τους καλούς.';
      role.instructions = 'Γνωρίζεις τον Αχαάβ και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
    } else if (!player.hasPaulInGame && player.roleId === 'ahab') {
      role.description = 'Γνωρίζεις τον Κάιν και συνεργάζεστε για να απομακρύνετε τους καλούς.';
      role.instructions = 'Γνωρίζεις τον Κάιν και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
    }
    return role;
  };

  proto.alivePalermoLocalPlayers = function () {
    return (this.specialGame?.local?.players || []).filter(player => player.alive);
  };

  proto.checkLocalPalermoWinner = function () {
    const game = this.specialGame?.local;
    if (!game) return null;
    if (game.independentWinners?.length) { game.winner = 'independent'; game.phase = 'finished'; return game.winner; }
    const alive = game.players.filter(player => player.alive);
    const evil = alive.filter(player => player.team === 'evil').length;
    const good = alive.filter(player => player.team === 'good').length;
    if (!evil) game.winner = 'good';
    else if (evil >= good) game.winner = 'evil';
    if (game.winner) game.phase = 'finished';
    return game.winner;
  };

  proto.eliminateLocalPalermoPlayer = function (playerId, cause) {
    const game = this.specialGame.local;
    const player = game.players.find(item => item.id === playerId);
    if (!player || !player.alive) return [];
    player.alive = false;
    const removed = [{ id: player.id, name: player.name, cause }];
    if (player.partnerId) {
      const partner = game.players.find(item => item.id === player.partnerId);
      if (partner?.alive) { partner.alive = false; removed.push({ id: partner.id, name: partner.name, cause: 'αποχώρηση συντρόφου' }); }
    }
    if (player.roleId === 'jezebel' && cause === 'ψηφοφορία') { game.independentWinners.push(player.id); game.winner = 'independent'; game.phase = 'finished'; }
    game.eliminated.push(...removed);
    return removed;
  };

  proto.beginLocalPalermoNight = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    game.phase = 'night';
    game.privateMessage = '';
    game.nightActions = {};
    game.nightSteps = [];
    game.blockedActorId = '';
    game.selectedInvestigationTargetId = '';
    const living = game.players.filter(player => player.alive);
    const killers = living.filter(player => ['cain', 'ahab'].includes(player.roleId));
    const doctor = living.find(player => player.roleId === 'luke');
    const gehazi = living.find(player => player.roleId === 'gehazi' && !player.abilityUsed);
    if (gehazi) game.nightSteps.push({ kind: 'block', actorId: gehazi.id, title: 'Γιεζής — μπλοκάρισμα ικανότητας' });
    killers.forEach(killer => game.nightSteps.push({ kind: 'kill', actorId: killer.id, title: `${ROLE_INFO[killer.roleId]?.title || 'Δολοφόνος'} — μυστική επιλογή` }));
    if (doctor) game.nightSteps.push({ kind: 'protect', actorId: doctor.id, title: 'Λουκάς — προστασία' });
    const mordecai = living.find(player => player.roleId === 'mordecai' && !player.abilityUsed);
    if (mordecai) game.nightSteps.push({ kind: 'investigatePair', actorId: mordecai.id, title: 'Μαροδοχαίος — μυστική σύγκριση' });
    const joseph = living.find(player => player.roleId === 'joseph' && !player.abilityUsed);
    if (joseph) game.nightSteps.push({ kind: 'dream', actorId: joseph.id, title: 'Ιωσήφ — ερμηνεία ονείρου' });
    game.nightStepIndex = 0;
    if (!game.nightSteps.length) this.resolveLocalPalermoNight();
    else this.renderPalermoLocal();
  };

  proto.beginLocalPalermoRecognition = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    game.phase = 'recognition';
    game.day = 0;
    game.lastEvent = 'Νύχτα γνωριμίας: δεν εκτελείται καμία ικανότητα και δεν αποχωρεί κανείς.';
    this.renderPalermoLocal();
  };

  proto.continueLocalPalermoRecognition = function () {
    const game = this.specialGame?.local;
    if (!game || game.phase !== 'recognition') return;
    game.phase = 'day';
    game.day = 1;
    game.lastEvent = 'Ξεκίνησε η πρώτη μέρα. Συζητήστε και ψηφίστε· οι νυχτερινές ικανότητες αρχίζουν μετά από αυτή την ψηφοφορία.';
    game.votes = {};
    game.voteIndex = 0;
    this.renderPalermoLocal();
  };

  proto.resolveLocalPalermoNight = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    const killVotes = Array.isArray(game.nightActions.killVotes) ? game.nightActions.killVotes : [];
    const killCounts = new Map();
    killVotes.forEach(target => killCounts.set(target, (killCounts.get(target) || 0) + 1));
    const killRanking = [...killCounts.entries()].sort((a,b) => b[1] - a[1]);
    const nominatedTarget = killRanking.length && (!killRanking[1] || killRanking[0][1] > killRanking[1][1]) ? killRanking[0][0] : null;
    const nominatedPlayer = game.players.find(player => player.id === nominatedTarget);
    const killTarget = nominatedPlayer?.team !== 'evil' ? nominatedTarget : null;
    const protectedTarget = game.nightActions.protect || null;
    let removed = [];
    if (killTarget && killTarget !== protectedTarget) removed = this.eliminateLocalPalermoPlayer(killTarget, 'νυχτερινή επίθεση');
    game.lastEvent = removed.length ? `Τη νύχτα αποχώρησε: ${removed.map(item => item.name).join(' και ')}.` : 'Η πόλη ξύπνησε χωρίς αποχώρηση αυτή τη νύχτα.';
    game.phase = 'day';
    game.votes = {};
    game.voteIndex = 0;
    if (this.checkLocalPalermoWinner()) return this.renderPalermoLocal();
    this.renderPalermoLocal();
  };

  proto.renderPalermoLocal = function () {
    const root = document.getElementById('palermo-root');
    const game = this.specialGame?.local;
    if (!root || !game) return;
    const living = this.alivePalermoLocalPlayers();
    const voteTallyMarkup = (tally = []) => tally.length ? `<div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1"><div class="text-xs font-black text-slate-500">ΚΑΤΑΝΟΜΗ ΨΗΦΩΝ</div>${tally.map(item => `<div class="special-score-row"><span>${html(game.players.find(player => player.id === item.id)?.name || 'Παίκτης')}</span><strong>${Number(item.votes) || 0} ${(Number(item.votes) || 0) === 1 ? 'ψήφος' : 'ψήφοι'}</strong></div>`).join('')}</div>` : '';
    const roleRevealMarkup = (eliminated = []) => eliminated.length ? `<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1"><div class="font-black text-amber-950">Αποχώρησαν από την ψηφοφορία</div>${eliminated.map(item => `<div class="text-sm text-amber-900">${html(item.name)} — ${html(item.title || ROLE_INFO[item.roleId]?.title || 'Μαθητής του Ιησού')}</div>`).join('')}</div>` : '';
    if (game.phase === 'reveal') {
      const player = game.players[game.revealIndex];
      if (!player) { this.beginLocalPalermoRecognition(); return; }
      const role = this.localPalermoRole(player);
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΜΟΙΡΑΣΜΑ ΡΟΛΩΝ</div><h3 class="text-2xl font-black mt-1">Πάσαρε τη συσκευή</h3></div><div class="special-round-badge">${game.revealIndex + 1}/${game.players.length}</div></div><div class="special-panel text-center space-y-4"><div class="text-xs font-black uppercase text-indigo-700">Επόμενος παίκτης</div><div class="text-3xl font-black">${html(player.name)}</div>${game.roleShown ? `${roleCard({ ...role, image: role.image })}<div class="rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-950"><strong>Η μυστική σου αποστολή</strong><p class="mt-1">${html(role.instructions || role.description)}</p><p class="mt-2 text-xs font-bold">Στόχος: ${html(role.winCondition || 'Βοήθησε την ομάδα σου να κερδίσει.')}</p>${role.known?.length ? `<p class="mt-2 font-bold">Γνωρίζεις: ${role.known.map(html).join(', ')}</p>` : ''}${role.partnerName ? `<p class="mt-2 font-bold">${html(role.partnerLabel || 'Γνωρίζεις')}: ${html(role.partnerName)}</p>` : ''}</div><button type="button" onclick="app.hideLocalPalermoRole()" class="special-primary-button w-full">Απόκρυψε τον ρόλο &amp; επόμενος →</button>` : `<p class="text-sm text-slate-500">Μόνο ο ${html(player.name)} πρέπει να κοιτάξει την οθόνη.</p><button type="button" onclick="app.revealLocalPalermoRole()" class="special-primary-button w-full">👁️ Δες τον μυστικό ρόλο</button>`}</div><button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος στην αρχική</button></div>`;
      return;
    }
    if (game.phase === 'recognition') {
      const hasPolice = game.players.some(player => player.roleId === 'paul');
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΠΡΩΤΗ ΝΥΧΤΑ ΣΤΗΝ ΙΕΡΟΥΣΑΛΗΜ · ΓΝΩΡΙΜΙΑ</div><h3 class="text-2xl font-black mt-1">Κανείς δεν ενεργεί ακόμη</h3></div><div class="special-round-badge">Χωρίς αποχώρηση</div></div><div class="special-panel space-y-4"><p class="text-sm text-slate-700">Όλοι κλείνουν τα μάτια. Ο Κάιν και ο Αχαάβ ανοίγουν και αναγνωρίζονται μεταξύ τους. ${hasPolice ? 'Ο Παύλος ο Αστυνομικός ανοίγει τα μάτια· ο Κάιν σηκώνει και κατεβάζει το χέρι ώστε να τον αναγνωρίσει.' : ''}</p><div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950">Κανείς άλλος δεν ανοίγει τα μάτια. Αυτή τη νύχτα δεν γίνονται δολοφονίες, προστασίες, έρευνες ή άλλες ικανότητες. Οι γνωριμίες και οι αρχικές πληροφορίες υπάρχουν στις κάρτες ρόλων.</div><button type="button" onclick="app.continueLocalPalermoRecognition()" class="special-primary-button w-full">☀️ Ξεκίνα την 1η μέρα</button></div><button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος στην αρχική</button></div>`;
      return;
    }
    if (game.phase === 'night') {
      const step = game.nightSteps[game.nightStepIndex];
      if (!step) { this.resolveLocalPalermoNight(); return; }
      const actor = game.players.find(player => player.id === step.actorId);
      const targets = living.filter(player => (step.kind === 'protect' || player.id !== actor?.id) && (step.kind !== 'kill' || !(actor?.knownKillers || []).includes(player.id)) && (step.kind !== 'block' || (LOCAL_NIGHT_TARGETABLE_ROLES.has(player.roleId) && (!ROLE_INFO[player.roleId]?.oncePerGame || !player.abilityUsed))) && (step.kind !== 'protect' || player.id !== actor?.id || !actor?.selfProtectionUsed));
      let actionContent = '';
      if (step.kind === 'dream') {
        actionContent = `<p class="text-sm text-slate-600">Διάλεξε ποια πλευρά θα βοηθήσεις. Το στοιχείο θα εμφανιστεί μόνο σε εσένα.</p><div class="grid sm:grid-cols-2 gap-2"><button type="button" onclick="app.submitLocalPalermoNightAction('dream','good')" class="special-option-button"><span>📖</span>Βοήθησε τους καλούς</button><button type="button" onclick="app.submitLocalPalermoNightAction('dream','evil')" class="special-option-button"><span>🎭</span>Βοήθησε τους κακούς</button></div>`;
      } else if (step.kind === 'investigatePair') {
        const first = game.selectedInvestigationTargetId ? game.players.find(player => player.id === game.selectedInvestigationTargetId) : null;
        actionContent = `<p class="text-sm text-slate-600">${first ? `Πρώτος παίκτης: <strong>${html(first.name)}</strong>. Επίλεξε δεύτερο παίκτη.` : 'Επίλεξε δύο διαφορετικούς παίκτες. Θα μάθεις αν ανήκουν στην ίδια ομάδα.'}</p><div class="grid sm:grid-cols-2 gap-2">${targets.filter(target => target.id !== first?.id).map(target => `<button type="button" onclick="${first ? `app.submitLocalPalermoNightAction('investigatePair','${attr(target.id)}')` : `app.chooseLocalPalermoInvestigationTarget('${attr(target.id)}')`}" class="special-option-button"><span>👤</span>${html(target.name)}</button>`).join('')}</div>${first ? `<button type="button" onclick="app.clearLocalPalermoInvestigationTarget()" class="special-secondary-button">Άλλαξε την πρώτη επιλογή</button>` : ''}`;
      } else {
        const instruction = step.kind === 'kill' ? 'Επίλεξε στόχο. Ο Κάιν και ο Αχαάβ βλέπουν ο ένας τον άλλο στην κάρτα τους και επιλέγουν κρυφά από τη συσκευή.' : step.kind === 'protect' ? 'Επίλεξε έναν ζωντανό παίκτη που θέλεις να προστατεύσεις από την επίθεση.' : 'Επίλεξε ζωντανό παίκτη με νυχτερινή ικανότητα για να την μπλοκάρεις απόψε.';
        actionContent = `<p class="text-sm text-slate-600">${html(instruction)}</p><div class="grid sm:grid-cols-2 gap-2">${targets.map(target => `<button type="button" onclick="app.submitLocalPalermoNightAction('${attr(step.kind)}','${attr(target.id)}')" class="special-option-button"><span>👤</span>${html(target.name)}</button>`).join('')}</div>`;
      }
      const roleName = ROLE_INFO[actor?.roleId]?.title?.split(' — ')[0] || 'Ο παίκτης';
      const nightCall = step.kind === 'kill' ? `${roleName}, άνοιξε τα μάτια και επίλεξε κρυφά στόχο.` : step.kind === 'protect' ? 'Λουκά, άνοιξε τα μάτια και επίλεξε ποιον θα προστατεύσεις.' : step.kind === 'block' ? 'Γιεζή, άνοιξε τα μάτια και επίλεξε ποια νυχτερινή ικανότητα θα μπλοκάρεις.' : step.kind === 'investigatePair' ? 'Μαροδοχαίε, άνοιξε τα μάτια και επίλεξε δύο παίκτες για μυστική σύγκριση.' : 'Ιωσήφ, άνοιξε τα μάτια και διάλεξε ποια πλευρά θα βοηθήσεις.';
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-indigo-100">ΠΕΦΤΕΙ Η ΝΥΧΤΑ ΣΤΗΝ ΙΕΡΟΥΣΑΛΗΜ · ${game.day}</div><h3 class="text-2xl font-black mt-1">Μυστική ενέργεια</h3></div><div class="special-round-badge">${game.nightStepIndex + 1}/${game.nightSteps.length}</div></div><div class="special-panel space-y-3"><div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950"><strong>Η νύχτα πέφτει ξανά στην Ιερουσαλήμ.</strong><p class="mt-1">Όλοι οι υπόλοιποι κλείνουν τα μάτια. ${html(nightCall)}</p></div><div class="text-xs font-black text-indigo-700">ΔΩΣΕ ΤΗ ΣΥΣΚΕΥΗ ΣΤΟΝ</div><div class="text-2xl font-black">${html(actor?.name || 'Παίκτη')}</div><div class="text-lg font-extrabold text-slate-800">${html(step.title)}</div>${actionContent}</div><button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος στην αρχική</button></div>`;
      return;
    }
    if (game.phase === 'private-result') {
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΜΥΣΤΙΚΗ ΠΛΗΡΟΦΟΡΙΑ</div><h3 class="text-2xl font-black mt-1">Μόνο εσύ βλέπεις αυτή την οθόνη</h3></div><div class="special-round-badge">Ιδιωτικό</div></div><div class="special-panel space-y-3"><p class="text-xs font-black text-indigo-700">ΜΗΝ ΔΕΙΞΕΙΣ ΤΟ ΑΠΟΤΕΛΕΣΜΑ ΣΤΟΥΣ ΑΛΛΟΥΣ</p><div class="special-private-message text-base">${html(game.privateMessage || 'Δεν υπάρχει νέα μυστική πληροφορία.')}</div><button type="button" onclick="app.clearPalermoPrivateMessage()" class="special-primary-button w-full">Απόκρυψε το μυστικό και συνέχισε</button></div></div>`;
      return;
    }
    if (game.phase === 'day') {
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΗΜΕΡΑ ${game.day}</div><h3 class="text-2xl font-black mt-1">Η πόλη ξυπνά</h3></div><div class="special-round-badge">${living.length} ζωντανοί</div></div><div class="special-panel space-y-3"><div class="text-lg font-black">☀️ ${html(game.lastEvent)}</div><p class="text-sm text-slate-600">Συζητήστε για 60 δευτερόλεπτα. Ποιος φαίνεται ύποπτος; Ποιος προσπαθεί να αποπροσανατολίσει την πόλη;</p><div class="grid sm:grid-cols-2 gap-2">${living.map(player => `<div class="special-score-row"><span>${html(player.name)}</span><strong>Παραμένει</strong></div>`).join('')}</div><div class="rounded-xl border border-indigo-200 bg-indigo-50 p-3"><div class="font-black text-indigo-900">🎭 Μυστική επιλογή ημέρας</div><p class="text-xs text-indigo-800 mt-1">Αν έχεις τον ειδικό ρόλο που μπορεί να αλλάξει συμμαχία, μπορείς να ενεργοποιήσεις την ιδιότητά σου. Δώσε τη συσκευή μόνο στον παίκτη που βλέπει τον δικό του μυστικό ρόλο.</p><button type="button" onclick="app.localJudasDefect()" class="special-secondary-button w-full mt-2">Έλεγχος μυστικής ιδιότητας</button></div><button type="button" onclick="app.startLocalPalermoVote()" class="special-primary-button w-full">⚖️ Ξεκίνα τη μυστική ψηφοφορία</button></div><button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος στην αρχική</button></div>`;
      return;
    }
    if (game.phase === 'vote') {
      const voter = living[game.voteIndex];
      if (!voter) { this.resolveLocalPalermoVote(); return; }
      const targets = game.isRunoff ? living.filter(player => game.runoffCandidates.includes(player.id)) : living.filter(player => player.id !== voter.id);
      const needsBonusVote = !game.isRunoff && voter.roleId === 'absalom' && !voter.abilityUsed && !game.bonusVoteSkipped;
      const voteContent = needsBonusVote
        ? `<p class="text-sm text-slate-600">Πριν από την κανονική ψήφο σου, μπορείς μία φορά να προσθέσεις μία επιπλέον ψήφο.</p><div class="grid sm:grid-cols-2 gap-2">${targets.map(target => `<button type="button" onclick="app.chooseLocalAbsalomBonusVote('${attr(target.id)}')" class="special-option-button"><span>➕</span>Επιπλέον ψήφος: ${html(target.name)}</button>`).join('')}</div><button type="button" onclick="app.skipLocalAbsalomBonusVote()" class="special-secondary-button w-full">Παράλειψη επιπλέον ψήφου</button>`
        : `<p class="text-sm text-slate-600">${game.isRunoff ? 'Ψηφίστε ξανά μόνο ανάμεσα στους ισόπαλους παίκτες.' : 'Επίλεξε ή άλλαξε την ψήφο σου και πάτησε επιβεβαίωση. Η ψήφος δεν εμφανίζεται στους άλλους.'}</p>${!game.isRunoff && voter.roleId === 'absalom' && game.bonusVoteTarget ? `<p class="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Η επιπλέον ψήφος σου καταχωρίστηκε.</p>` : ''}<div class="grid sm:grid-cols-2 gap-2">${targets.map(target => `<button type="button" onclick="app.submitLocalPalermoVote('${attr(target.id)}')" class="special-option-button ${game.pendingVoteTargetId === target.id ? 'ring-2 ring-indigo-500 bg-indigo-50' : ''}"><span>${game.pendingVoteTargetId === target.id ? '✓' : '🗳️'}</span>${html(target.name)}</button>`).join('')}</div><button type="button" onclick="app.confirmLocalPalermoVote()" class="special-primary-button w-full" ${game.pendingVoteTargetId ? '' : 'disabled'}>Επιβεβαίωσε την ψήφο</button>`;
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">ΗΜΕΡΑ ${game.day}</div><h3 class="text-2xl font-black mt-1">${game.isRunoff ? 'Επαναψηφοφορία' : 'Μυστική ψηφοφορία'}</h3></div><div class="special-round-badge">${game.voteIndex + 1}/${living.length}</div></div><div class="special-panel space-y-3">${game.isRunoff ? `<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">${html(game.lastEvent)}</div>${voteTallyMarkup(game.lastVoteTally)}` : ''}<div class="text-xs font-black text-indigo-700">ΔΩΣΕ ΤΗ ΣΥΣΚΕΥΗ ΣΤΟΝ</div><div class="text-2xl font-black">${html(voter.name)}</div>${voteContent}</div></div>`;
      return;
    }
    if (game.phase === 'vote-result') {
      const pendingAbigail = !!game.pendingVoteTargetId;
      root.innerHTML = `<div class="special-panel space-y-4"><div class="text-4xl text-center">⚖️</div><h3 class="text-2xl font-black text-center">Αποτέλεσμα ψηφοφορίας</h3><p class="text-center text-slate-700">${html(game.lastEvent)}</p>${game.lastVoteTarget ? `<div class="rounded-xl bg-slate-50 p-3 text-center"><div class="text-xs text-slate-500">Περισσότερες ψήφοι</div><div class="text-xl font-black">${html(game.lastVoteTarget)}</div></div>` : ''}${voteTallyMarkup(game.lastVoteTally)}${roleRevealMarkup(game.lastVoteEliminated)}${pendingAbigail ? `<div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950">Δώσε τη συσκευή στην Αβιγαία για να αποφασίσει αν θα χρησιμοποιήσει τη μεσολάβησή της.</div><button type="button" onclick="app.localAbigailMediate()" class="special-secondary-button w-full">Ακύρωσε την απομάκρυνση και ξαναψηφίστε</button><button type="button" onclick="app.continueLocalPalermo()" class="special-primary-button w-full">Κράτησε το αποτέλεσμα και συνέχισε</button>` : `<button type="button" onclick="app.continueLocalPalermo()" class="special-primary-button w-full">${game.phaseNext === 'finished' ? 'Δες το τελικό αποτέλεσμα' : 'Συνέχεια στη νύχτα →'}</button>`}</div>`;
      return;
    }
    if (game.phase === 'finished') {
      const roleSummary = game.players.map(player => ({ ...player, role: ROLE_INFO[player.roleId]?.title || 'Μαθητής του Ιησού' }));
      root.innerHTML = `<div class="special-panel space-y-4"><div class="text-5xl text-center">${game.winner === 'independent' ? '🎭' : game.winner === 'evil' ? '🗡️' : '🏆'}</div><h3 class="text-2xl font-black text-center">${game.winner === 'independent' ? 'Η Ιεζάβελ — Τρέλα πέτυχε τον στόχο της!' : game.winner === 'evil' ? 'Οι κακοί επικράτησαν!' : 'Οι καλοί νίκησαν!'}</h3>${game.independentWinners.length ? `<p class="text-center text-amber-800 font-bold">Η Ιεζάβελ πέτυχε επίσης την προσωπική της νίκη.</p>` : ''}<div class="space-y-2">${roleSummary.map(player => `<div class="special-score-row"><span>${html(player.name)} <span class="text-xs text-slate-500">— ${html(player.role)}</span></span><strong>${player.alive ? 'Ζωντανός' : 'Αποχώρησε'}</strong></div>`).join('')}</div><button type="button" onclick="app.openPalermoMode()" class="special-primary-button w-full">Νέα παρτίδα</button></div>`;
      return;
    }
  };

  proto.revealLocalPalermoRole = function () { if (this.specialGame?.local?.phase !== 'reveal') return; this.specialGame.local.roleShown = true; this.renderPalermoLocal(); };
  proto.hideLocalPalermoRole = function () {
    const game = this.specialGame?.local;
    if (!game || game.phase !== 'reveal') return;
    game.roleShown = false;
    game.revealIndex += 1;
    if (game.revealIndex >= game.players.length) this.beginLocalPalermoRecognition();
    else this.renderPalermoLocal();
  };

  proto.submitLocalPalermoNightAction = function (kind, targetId) {
    const game = this.specialGame?.local;
    const step = game?.nightSteps?.[game.nightStepIndex];
    if (!game || game.phase !== 'night' || !step || step.kind !== kind) return;
    const actor = game.players.find(player => player.id === step.actorId);
    if (!actor) return;
    if (kind === 'dream') {
      if (!['good', 'evil'].includes(targetId) || actor.abilityUsed) return;
      const livingKillers = game.players.filter(player => player.alive && ['cain', 'ahab'].includes(player.roleId)).length;
      const clue = livingKillers === 2 ? 'Το όνειρο δείχνει δύο σκιές ακόμη ανάμεσα στους ζωντανούς.' : livingKillers === 1 ? 'Το όνειρο δείχνει πως μία σκιά έφυγε και μία παραμένει.' : 'Το όνειρο δείχνει πως η νύχτα δεν κρύβει πια δολοφόνο.';
      actor.team = targetId;
      actor.abilityUsed = true;
      game.privateMessage = `Ιωσήφ, επέλεξες να βοηθήσεις ${targetId === 'good' ? 'τους καλούς' : 'τους κακούς'}. ${clue} Από εδώ και πέρα κερδίζεις μαζί τους.`;
      game.nightStepIndex += 1;
      game.privatePhaseReturn = 'night';
      game.phase = 'private-result';
      this.renderPalermoLocal();
      return;
    }
    const target = game.players.find(player => player.id === targetId && player.alive);
    if (!target || (kind !== 'protect' && target.id === step.actorId)) return;
    if (kind === 'protect' && target.id === step.actorId && actor.selfProtectionUsed) return;
    if (kind === 'kill' && (actor.knownKillers || []).includes(target.id)) return;
    if (kind === 'block' && (!LOCAL_NIGHT_TARGETABLE_ROLES.has(target.roleId) || (ROLE_INFO[target.roleId]?.oncePerGame && target.abilityUsed) || actor.abilityUsed)) return;
    if (kind === 'investigatePair') {
      const first = game.players.find(player => player.id === game.selectedInvestigationTargetId && player.alive);
      if (!first || first.id === target.id || actor.abilityUsed) return;
      actor.abilityUsed = true;
      game.privateMessage = `Μαροδοχαίε, οι δύο παίκτες ανήκουν ${first.team === target.team ? 'στην ίδια ομάδα' : 'σε διαφορετικές ομάδες'}. Κράτησε το στοιχείο μυστικό.`;
      game.selectedInvestigationTargetId = '';
      game.nightStepIndex += 1;
      game.privatePhaseReturn = 'night';
      game.phase = 'private-result';
      this.renderPalermoLocal();
      return;
    }
    if (kind === 'kill') {
      game.nightActions.killVotes ||= [];
      game.nightActions.killVotes.push(targetId);
    } else if (kind === 'block') {
      actor.abilityUsed = true;
      game.blockedActorId = target.id;
      game.nightSteps = game.nightSteps.filter((item, index) => index <= game.nightStepIndex || item.actorId !== target.id);
    } else {
      game.nightActions[kind] = targetId;
      if (kind === 'protect' && target.id === step.actorId) actor.selfProtectionUsed = true;
    }
    game.nightStepIndex += 1;
    if (game.nightStepIndex >= game.nightSteps.length) this.resolveLocalPalermoNight();
    else this.renderPalermoLocal();
  };

  proto.chooseLocalPalermoInvestigationTarget = function (playerId) {
    const game = this.specialGame?.local;
    const step = game?.nightSteps?.[game.nightStepIndex];
    if (!game || game.phase !== 'night' || step?.kind !== 'investigatePair') return;
    if (!game.players.some(player => player.id === playerId && player.alive && player.id !== step.actorId)) return;
    game.selectedInvestigationTargetId = playerId;
    this.renderPalermoLocal();
  };

  proto.clearLocalPalermoInvestigationTarget = function () {
    if (!this.specialGame?.local || this.specialGame.local.phase !== 'night') return;
    this.specialGame.local.selectedInvestigationTargetId = '';
    this.renderPalermoLocal();
  };

  proto.clearPalermoPrivateMessage = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    const returnPhase = game.privatePhaseReturn || 'day';
    game.privateMessage = '';
    game.privatePhaseReturn = '';
    game.phase = returnPhase;
    if (returnPhase === 'night' && game.nightStepIndex >= game.nightSteps.length) this.resolveLocalPalermoNight();
    else this.renderPalermoLocal();
  };

  proto.localJudasDefect = function () {
    const game = this.specialGame?.local;
    const judas = game?.players?.find(player => player.roleId === 'judas' && player.alive && player.team === 'good' && !player.hasDefected);
    if (!game || game.phase !== 'day' || !judas) return;
    judas.team = 'evil';
    judas.hasDefected = true;
    judas.abilityUsed = true;
    const killers = game.players.filter(player => ['cain', 'ahab'].includes(player.roleId)).map(player => player.name);
    judas.knownKillers = game.players.filter(player => ['cain', 'ahab'].includes(player.roleId)).map(player => player.id);
    game.privateMessage = `Ιούδα, πέρασες στους κακούς. Γνωρίζεις τώρα τους δολοφόνους: ${killers.join(' και ')}. Από εδώ και πέρα κερδίζεις μαζί τους.`;
    game.privatePhaseReturn = 'day';
    game.phase = 'private-result';
    this.checkLocalPalermoWinner();
    this.renderPalermoLocal();
  };

  proto.startLocalPalermoVote = function () { const game = this.specialGame?.local; if (!game || game.phase !== 'day') return; game.phase = 'vote'; game.voteIndex = 0; game.votes = {}; game.pendingVoteTargetId = ''; game.bonusVoteTarget = ''; game.bonusVoteSkipped = false; game.isRunoff = false; game.runoffCandidates = []; game.lastVoteTally = []; game.lastVoteEliminated = []; this.renderPalermoLocal(); };
  proto.chooseLocalAbsalomBonusVote = function (targetId) {
    const game = this.specialGame?.local;
    const voter = this.alivePalermoLocalPlayers()[game?.voteIndex || 0];
    if (!game || game.phase !== 'vote' || voter?.roleId !== 'absalom' || voter.abilityUsed) return;
    if (!this.alivePalermoLocalPlayers().some(player => player.id === targetId && player.id !== voter.id)) return;
    voter.abilityUsed = true;
    game.bonusVoteTarget = targetId;
    this.renderPalermoLocal();
  };
  proto.skipLocalAbsalomBonusVote = function () {
    const game = this.specialGame?.local;
    const voter = this.alivePalermoLocalPlayers()[game?.voteIndex || 0];
    if (!game || game.phase !== 'vote' || voter?.roleId !== 'absalom' || voter.abilityUsed) return;
    game.bonusVoteSkipped = true;
    this.renderPalermoLocal();
  };
  proto.submitLocalPalermoVote = function (targetId) {
    const game = this.specialGame?.local;
    const living = this.alivePalermoLocalPlayers();
    const voter = living[game?.voteIndex || 0];
    if (!game || game.phase !== 'vote' || !voter || !living.some(player => player.id === targetId && (game.isRunoff ? game.runoffCandidates.includes(player.id) : player.id !== voter.id))) return;
    game.pendingVoteTargetId = targetId;
    this.renderPalermoLocal();
  };

  proto.confirmLocalPalermoVote = function () {
    const game = this.specialGame?.local;
    const living = this.alivePalermoLocalPlayers();
    const voter = living[game?.voteIndex || 0];
    if (!game || game.phase !== 'vote' || !voter || !living.some(player => player.id === game.pendingVoteTargetId && (game.isRunoff ? game.runoffCandidates.includes(player.id) : player.id !== voter.id))) return;
    const targetId = game.pendingVoteTargetId;
    game.votes[voter.id] = targetId;
    game.pendingVoteTargetId = '';
    game.voteIndex += 1;
    if (game.voteIndex >= living.length) this.resolveLocalPalermoVote();
    else this.renderPalermoLocal();
  };

  proto.resolveLocalPalermoVote = function () {
    const game = this.specialGame?.local;
    if (!game) return;
    const living = this.alivePalermoLocalPlayers();
    const wasRunoff = game.isRunoff === true;
    const candidateIds = wasRunoff ? game.runoffCandidates : living.map(player => player.id);
    const counts = new Map(candidateIds.map(id => [id, 0]));
    [...Object.values(game.votes || {}), ...(!wasRunoff && game.bonusVoteTarget ? [game.bonusVoteTarget] : [])].forEach(target => { if (counts.has(target)) counts.set(target, counts.get(target) + 1); });
    const highest = Math.max(0, ...counts.values());
    const leaders = highest ? [...counts.entries()].filter(([, count]) => count === highest).map(([id]) => id) : [];
    game.lastVoteTally = [...counts.entries()].map(([id, votes]) => ({ id, votes }));
    game.lastVoteWasRunoff = wasRunoff;
    game.lastVoteEliminated = [];
    game.votes = {};
    game.pendingVoteTargetId = '';
    game.bonusVoteTarget = '';
    game.bonusVoteSkipped = false;
    if (!wasRunoff && leaders.length > 1) {
      game.isRunoff = true;
      game.runoffCandidates = leaders;
      game.voteIndex = 0;
      game.lastEvent = `Ισοπαλία μεταξύ ${leaders.map(id => game.players.find(player => player.id === id)?.name || 'παίκτη').join(' και ')}. Ξεκινά επαναψηφοφορία μόνο ανάμεσά τους.`;
      return this.renderPalermoLocal();
    }
    game.isRunoff = false;
    game.runoffCandidates = [];
    const voteTarget = leaders.length === 1 ? game.players.find(player => player.id === leaders[0]) : null;
    if (!voteTarget) {
      game.lastVoteTarget = '';
      game.lastEvent = wasRunoff ? 'Η επαναψηφοφορία έληξε ξανά ισόπαλη. Κανείς δεν αποχώρησε.' : 'Δεν υπήρξε απόφαση στην ψηφοφορία.';
    } else {
      const abigail = game.players.find(player => player.roleId === 'abigail' && player.alive && !player.abilityUsed);
      if (abigail) {
        game.pendingVoteTargetId = voteTarget.id;
        game.lastVoteTarget = voteTarget.name;
        game.lastEvent = `${wasRunoff ? 'Η επαναψηφοφορία ανέδειξε' : 'Η ψηφοφορία ανέδειξε'} τον/την ${voteTarget.name}. Η Αβιγαία μπορεί να ακυρώσει την απομάκρυνση και να ζητήσει νέα ψηφοφορία.`;
        game.phase = 'vote-result';
        game.phaseNext = '';
        return this.renderPalermoLocal();
      }
      const removed = this.eliminateLocalPalermoPlayer(voteTarget.id, 'ψηφοφορία');
      game.lastVoteTarget = voteTarget.name;
      game.lastVoteEliminated = removed.map(item => ({ ...item, roleId: game.players.find(player => player.id === item.id)?.roleId || 'disciple', title: ROLE_INFO[game.players.find(player => player.id === item.id)?.roleId]?.title || 'Μαθητής του Ιησού' }));
      game.lastEvent = removed.length ? `${wasRunoff ? 'Η επαναψηφοφορία' : 'Η ψηφοφορία'} απομάκρυνε ${removed.map(item => item.name).join(' και ')}.` : 'Η ψηφοφορία δεν άλλαξε την κατάσταση της πόλης.';
    }
    game.phaseNext = this.checkLocalPalermoWinner() ? 'finished' : 'night';
    game.phase = 'vote-result';
    this.renderPalermoLocal();
  };

  proto.localAbigailMediate = function () {
    const game = this.specialGame?.local;
    const abigail = game?.players?.find(player => player.roleId === 'abigail' && player.alive && !player.abilityUsed);
    if (!game || game.phase !== 'vote-result' || !game.pendingVoteTargetId || !abigail) return;
    abigail.abilityUsed = true;
    game.pendingVoteTargetId = '';
    game.lastVoteTarget = '';
    game.lastVoteTally = [];
    game.lastVoteEliminated = [];
    game.lastVoteWasRunoff = false;
    game.isRunoff = false;
    game.runoffCandidates = [];
    game.lastEvent = 'Η Αβιγαία ακύρωσε την απομάκρυνση. Η πόλη προχωρά σε νέα ψηφοφορία.';
    game.phase = 'vote';
    game.voteIndex = 0;
    game.votes = {};
    game.pendingVoteTargetId = '';
    game.bonusVoteTarget = '';
    game.bonusVoteSkipped = false;
    this.renderPalermoLocal();
  };

  proto.continueLocalPalermo = function () {
    const game = this.specialGame?.local;
    if (!game || game.phase !== 'vote-result') return;
    if (game.pendingVoteTargetId) {
      const removed = this.eliminateLocalPalermoPlayer(game.pendingVoteTargetId, 'ψηφοφορία');
      game.lastEvent = removed.length ? `Η ψηφοφορία απομάκρυνε ${removed.map(item => item.name).join(' και ')}.` : 'Η ψηφοφορία δεν άλλαξε την κατάσταση της πόλης.';
      game.lastVoteEliminated = removed.map(item => ({ ...item, roleId: game.players.find(player => player.id === item.id)?.roleId || 'disciple', title: ROLE_INFO[game.players.find(player => player.id === item.id)?.roleId]?.title || 'Μαθητής του Ιησού' }));
      game.pendingVoteTargetId = '';
      game.phaseNext = this.checkLocalPalermoWinner() ? 'finished' : 'night';
    }
    if (game.phaseNext === 'finished') game.phase = 'finished';
    else { game.day += 1; this.beginLocalPalermoNight(); }
    this.renderPalermoLocal();
  };

  proto.renderPalermoOnline = function () {
    const root = document.getElementById('palermo-root');
    const state = this.specialGame;
    const room = state?.room;
    if (!root || !state) return;
    if (!room) { this.renderPalermoSetup(); return; }
    const players = Array.isArray(room.players) ? room.players : [];
    const me = players.find(player => player.id === state.myId);
    const game = room.palermo || {};
    if (room.status === 'lobby' || game.phase === 'role-selection') {
      if (state.isHost && root.querySelector('[data-palermo-role]')) state.selectedRoles = this.readSelectedPalermoRoles();
      const selected = state.selectedRoles || [];
      const isRematchSetup = game.phase === 'role-selection';
      root.innerHTML = `<div class="special-panel space-y-4"><div class="flex flex-wrap items-center justify-between gap-3"><div><div class="text-xs font-black uppercase text-violet-700">ONLINE ΠΑΛΕΡΜΟ</div><h3 class="text-2xl font-black">Κωδικός: <span class="tracking-[.2em]">${html(room.code)}</span></h3></div><button type="button" onclick="app.copyTextFallback('${attr(room.code)}','Αντιγράφηκε ο κωδικός δωματίου.')" class="special-secondary-button">📋 Αντιγραφή κωδικού</button></div><div class="grid sm:grid-cols-2 gap-2">${players.map(p=>`<div class="special-score-row"><span>${html(p.name)}</span><strong>${p.id===room.hostId?'👑 Host':'Παίκτης'}</strong></div>`).join('')}</div>${state.isHost ? `<div class="special-role-config"><div class="font-black">Επιλογή ειδικών ρόλων</div><p class="text-xs text-slate-600">Κάιν και Αχαάβ συμμετέχουν πάντα. Ο Λουκάς και ο Παύλος είναι προαιρετικοί. Οι υπόλοιπες θέσεις συμπληρώνονται από τον ρόλο Μαθητής του Ιησού.</p><div class="special-disciple-info mt-3"><img src="/images/roles/disciples.webp" alt="Μαθητής του Ιησού"><div><strong>📖 Μαθητής του Ιησού</strong><p>Βασικός ρόλος χωρίς ειδική ικανότητα. Οι παίκτες αυτοί συζητούν, παρατηρούν και ψηφίζουν.</p></div></div><div class="grid sm:grid-cols-2 gap-2 mt-3">${SPECIAL_ROLE_OPTIONS.map(([id,label])=>`<label class="special-role-toggle"><input type="checkbox" data-palermo-role="${id}" ${selected.includes(id)?'checked':''} onchange="app.updatePalermoBalanceHint()"><span><strong>${html(label)}</strong><small>${html(ROLE_INFO[id]?.shortDescription || ROLE_INFO[id]?.description || '')}</small></span></label>`).join('')}</div><button type="button" onclick="app.showPalermoRules()" class="special-secondary-button w-full mt-3">📖 Αναλυτικός οδηγός ρόλων</button><div id="palermo-balance-hint" class="mt-3"></div><div class="flex flex-wrap gap-2 mt-2"><button type="button" onclick="app.randomPalermoComposition()" class="special-secondary-button flex-1">🎲 Δώσε τυχαίους ρόλους</button><button type="button" onclick="app.showPalermoCompositions()" class="special-secondary-button flex-1">📋 Όλες οι συμβατές συνθέσεις</button></div><button type="button" onclick="app.startPalermoOnline()" class="special-primary-button w-full mt-3" ${players.length<6?'disabled':''}>🎭 ${isRematchSetup ? 'Ξεκίνα τη νέα παρτίδα' : 'Μοίρασε μυστικούς ρόλους'}</button></div>` : `<p class="text-sm text-slate-500 text-center">${isRematchSetup ? 'Περιμένεις τον οικοδεσπότη να επιλέξει ξανά τους ρόλους.' : 'Περιμένεις τον host. Χρειάζονται τουλάχιστον 6 παίκτες.'}</p>`}<button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος από το δωμάτιο</button></div>`;
      this.updatePalermoBalanceHint?.();
      return;
    }
    const oldChatElement = document.getElementById('palermo-chat-message');
    const oldChatDraft = oldChatElement?.value || '';
    const hadChatFocus = document.activeElement === oldChatElement;
    const oldCaret = oldChatElement?.selectionStart ?? oldChatDraft.length;
    const myRole = room.myRole;
    if (room.status === 'finished' || game.phase === 'finished') {
      const winnerText = game.winner === 'independent' ? 'Η Ιεζάβελ — Τρέλα πέτυχε τον στόχο της!' : game.winner === 'evil' ? 'Οι κακοί επικράτησαν!' : game.winner === 'good' ? 'Οι καλοί νίκησαν!' : 'Η παρτίδα ολοκληρώθηκε!';
      root.innerHTML = `<div class="special-panel space-y-4"><div class="text-5xl text-center">${game.winner === 'independent' ? '🎭' : '🏆'}</div><h3 class="text-2xl font-black text-center">${winnerText}</h3>${(game.independentWinners||[]).length?'<p class="text-center text-amber-800 font-bold">Η Ιεζάβελ κέρδισε την προσωπική της αποστολή.</p>':''}<div class="space-y-2">${(room.finalRoles||[]).map(player=>`<div class="special-score-row"><span>${html(player.name)} <span class="text-xs text-slate-500">— ${html(player.title)} · ${player.team === 'evil' ? 'Κακοί' : player.team === 'independent' ? 'Ανεξάρτητη' : 'Καλοί'}</span></span><strong>${player.alive?'Ζωντανός':'Αποχώρησε'}</strong></div>`).join('')}</div>${room.hostId === state.myId ? '<button type="button" onclick="app.restartPalermoOnline()" class="special-primary-button w-full">🎭 Νέα παρτίδα — επίλεξε ξανά ρόλους</button>' : '<p class="text-center text-sm text-slate-500">Περιμένεις τον οικοδεσπότη να επιλέξει ξανά τους ρόλους στο ίδιο δωμάτιο.</p>'}</div>`;
      return;
    }
    if (!myRole) {
      root.innerHTML = `<div class="special-panel text-center space-y-3"><div class="text-3xl">⏳</div><p class="font-bold mt-2">Φόρτωση της μυστικής κάρτας σου…</p><p class="text-sm text-slate-500">Αν αργεί, φόρτωσέ την ξανά χωρίς να φύγεις από το δωμάτιο.</p><button type="button" onclick="app.reloadPalermoRole()" class="special-secondary-button">🔄 Φόρτωσε ξανά την κάρτα ρόλου</button></div>`;
      return;
    }
    const role = { ...ROLE_INFO[myRole.roleId], ...myRole, image: roleImage(myRole.roleId) };
    if (!myRole.hasPaulInGame && myRole.roleId === 'cain') {
      role.description = 'Γνωρίζεις τον Αχαάβ και συνεργάζεστε για να απομακρύνετε τους καλούς.';
      role.instructions = 'Γνωρίζεις τον Αχαάβ και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
    } else if (!myRole.hasPaulInGame && myRole.roleId === 'ahab') {
      role.description = 'Γνωρίζεις τον Κάιν και συνεργάζεστε για να απομακρύνετε τους καλούς.';
      role.instructions = 'Γνωρίζεις τον Κάιν και εκείνος γνωρίζει εσένα. Κάθε νύχτα επιλέγετε τον ίδιο στόχο.';
    }
    const aliveOthers = players.filter(player => player.alive && player.id !== state.myId).sort((a, b) => a.name.localeCompare(b.name, 'el'));
    const notification = myRole.investigatorResult && Number(myRole.investigatorResult.day) === Number(game.day) ? `<div class="special-private-message"><strong>${html(myRole.investigatorResult.title)}</strong><p>${html(myRole.investigatorResult.message)}</p></div>` : '';
    const voteTallyMarkup = (tally = []) => tally.length ? `<div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1"><div class="text-xs font-black text-slate-500">ΚΑΤΑΝΟΜΗ ΨΗΦΩΝ</div>${tally.map(item => `<div class="special-score-row"><span>${html(item.name)}</span><strong>${Number(item.votes) || 0} ${(Number(item.votes) || 0) === 1 ? 'ψήφος' : 'ψήφοι'}</strong></div>`).join('')}</div>` : '';
    const voteRoleRevealMarkup = (eliminated = []) => eliminated.length ? `<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1"><div class="font-black text-amber-950">Αποχώρησαν από την ψηφοφορία</div>${eliminated.map(item => `<div class="text-sm text-amber-900">${html(item.name)} — ${html(item.title)}</div>`).join('')}</div>` : '';
    let content = '';
    if (game.phase === 'role-reveal') {
      content = `${roleCard(role, `<div class="text-xs text-indigo-700 mt-2">${role.knownKillers?.length ? `Γνωρίζεις: ${role.knownKillers.map(html).join(', ')}` : ''}${role.partner ? `${html(role.partnerLabel || 'Γνωρίζεις')} : ${html(role.partner)}` : ''}</div>`)}<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950"><strong>Η μυστική αποστολή σου</strong><p class="mt-1">${html(role.instructions || role.description)}</p><p class="mt-2 text-xs font-bold">Στόχος: ${html(role.winCondition || 'Βοήθησε την ομάδα σου να κερδίσει.')}</p></div><p class="text-sm text-slate-600">Διάβασε τη μυστική αποστολή σου και δήλωσε ότι είσαι έτοιμος.</p><button type="button" onclick="app.submitPalermoReady()" class="special-primary-button w-full" ${me?.ready?'disabled':''}>${me?.ready?'✓ Δήλωσες έτοιμος':'Είμαι έτοιμος'}</button><p class="text-xs text-slate-500">Έτοιμοι: ${players.filter(p=>p.ready).length}/${players.length}</p>`;
    } else if (game.phase === 'recognition') {
      const isKiller = ['cain', 'ahab'].includes(myRole.roleId);
      content = `${roleCard(role, `<div class="text-xs text-indigo-700 mt-2">${role.knownKillers?.length ? `Γνωρίζεις: ${role.knownKillers.map(html).join(', ')}` : ''}${role.partner ? `${html(role.partnerLabel || 'Γνωρίζεις')} : ${html(role.partner)}` : ''}</div>`)}<div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950"><strong>Πρώτη νύχτα: γνωριμία μόνο.</strong><p class="mt-1">${isKiller ? 'Κλείστε τα μάτια όλοι οι άλλοι. Κάιν και Αχαάβ, ανοίξτε τα μάτια και αναγνωριστείτε· γνωρίζεστε ήδη από τις ιδιωτικές κάρτες σας.' : 'Κλείσε τα μάτια και περίμενε. Ο Κάιν και ο Αχαάβ αναγνωρίζονται μεταξύ τους. Οι πληροφορίες του ρόλου σου φαίνονται ήδη στην ιδιωτική κάρτα.'}</p><p class="mt-2 font-bold">Δεν γίνονται δολοφονίες, προστασίες ή άλλες ικανότητες αυτή τη νύχτα.</p></div><button type="button" onclick="app.submitPalermoRecognitionReady()" class="special-primary-button w-full" ${myRole.myRecognitionReady ? 'disabled' : ''}>${myRole.myRecognitionReady ? '✓ Έτοιμος για την 1η μέρα' : 'Συνέχεια στην 1η μέρα'}</button><p class="text-xs text-slate-500">Έτοιμοι: ${Number(game.recognitionCount) || 0}/${Number(game.livingCount) || 0}</p>`;
      const recognitionInstruction = myRole.roleId === 'paul'
        ? 'Παύλο, άνοιξε τα μάτια. Ο Κάιν σηκώνει το χέρι για να τον αναγνωρίσεις και μετά το κατεβάζει. Κλείσε ξανά τα μάτια.'
        : myRole.roleId === 'cain'
          ? `Κάιν και Αχαάβ, ανοίξτε τα μάτια και αναγνωριστείτε.${myRole.hasPaulInGame ? ' Ο Παύλος ο Αστυνομικός ανοίγει επίσης τα μάτια· σήκωσε το χέρι ώστε να σε αναγνωρίσει και μετά κατέβασέ το.' : ''}`
          : myRole.roleId === 'ahab'
            ? `Κάιν και Αχαάβ, ανοίξτε τα μάτια και αναγνωριστείτε.${myRole.hasPaulInGame ? ' Ο Κάιν σηκώνει το χέρι για να τον αναγνωρίσει ο Παύλος και μετά το κατεβάζει.' : ''}`
            : 'Κλείσε τα μάτια και περίμενε. Οι δολοφόνοι αναγνωρίζονται μεταξύ τους. Δεν γίνονται άλλες ενέργειες.';
      content = content.replace(/<p class="mt-1">.*?<\/p>/, `<p class="mt-1">${html(recognitionInstruction)}</p>`);
    } else if (game.phase === 'night') {
      const oneTimeReady = !myRole.abilityUsed;
      const canAct = !myRole.myActionSubmitted && me?.alive && (
        ['kill','protect'].includes(myRole.ability) || (['investigatePair','block','dream'].includes(myRole.ability) && oneTimeReady)
      );
      const firstMordecaiTarget = state.mordecaiFirstTargetId || '';
      let actionChoices = '';
      if (canAct && myRole.ability === 'dream') {
        actionChoices = `<p class="text-sm text-slate-600">Επίλεξε πλευρά που θα βοηθήσεις. Το στοιχείο θα εμφανιστεί μόνο στη δική σου συσκευή.</p><div class="grid sm:grid-cols-2 gap-2"><button onclick="app.submitPalermoOnlineNightAction('dream','good')" class="special-option-button"><span>📖</span>Βοήθησε τους καλούς</button><button onclick="app.submitPalermoOnlineNightAction('dream','evil')" class="special-option-button"><span>🎭</span>Βοήθησε τους κακούς</button></div>`;
      } else if (canAct && myRole.ability === 'investigatePair') {
        const firstPlayer = players.find(p => p.id === firstMordecaiTarget);
        actionChoices = `<p class="text-sm text-slate-600">${firstPlayer ? `Πρώτος παίκτης: <strong>${html(firstPlayer.name)}</strong>. Επίλεξε δεύτερο παίκτη.` : 'Επίλεξε δύο διαφορετικούς παίκτες. Θα μάθεις αν ανήκουν στην ίδια ομάδα.'}</p><div class="grid sm:grid-cols-2 gap-2">${aliveOthers.filter(p => p.id !== firstMordecaiTarget).map(p => `<button onclick="${firstPlayer ? `app.submitPalermoOnlineNightAction('investigatePair','${attr(firstMordecaiTarget)}','${attr(p.id)}')` : `app.selectOnlineMordecaiTarget('${attr(p.id)}')`}" class="special-option-button"><span>👤</span>${html(p.name)}</button>`).join('')}</div>${firstPlayer ? '<button onclick="app.clearOnlineMordecaiTarget()" class="special-secondary-button">Άλλαξε την πρώτη επιλογή</button>' : ''}`;
      } else if (canAct) {
        const targets = myRole.ability === 'protect'
          ? players.filter(p => p.alive && (p.id !== state.myId || !myRole.mySelfProtectionUsed))
          : myRole.ability === 'kill'
            ? players.filter(p => p.alive && p.id !== state.myId && !(myRole.knownKillerIds || []).includes(p.id))
            : players.filter(p => p.alive && (myRole.nightTargetIds || []).includes(p.id));
        const title = myRole.ability === 'kill' ? '🌑 Επίλεξε στόχο οι δολοφόνοι' : myRole.ability === 'protect' ? '🛡️ Ποιον θα προστατεύσεις;' : '🪙 Ποια ικανότητα θα μπλοκάρεις;';
        const description = myRole.ability === 'kill' ? 'Ο Κάιν και ο Αχαάβ γνωρίζονται ήδη από τις κάρτες τους και επιλέγουν κρυφά από τη συσκευή τους.' : myRole.ability === 'protect' ? 'Η προστασία αποτρέπει την επίθεση αν επιλέξεις τον ίδιο παίκτη.' : 'Η ικανότητα του παίκτη που θα επιλέξεις δεν θα λειτουργήσει απόψε.';
        actionChoices = `<p class="text-sm text-slate-600">${html(description)}</p><div class="grid sm:grid-cols-2 gap-2">${targets.map(p => `<button onclick="app.submitPalermoOnlineNightAction('${attr(myRole.ability)}','${attr(p.id)}')" class="special-option-button"><span>👤</span>${html(p.name)}${p.id===state.myId?' · Εσύ':''}</button>`).join('') || '<p class="text-sm text-slate-500">Δεν υπάρχει διαθέσιμος στόχος.</p>'}</div>`;
      }
      const waiting = myRole.myAbilityBlocked ? 'Η νυχτερινή σου ικανότητα μπλοκαρίστηκε. Περίμενε να ξημερώσει.' : myRole.myActionSubmitted ? 'Η μυστική σου ενέργεια καταχωρίστηκε.' : !me?.alive ? 'Έχεις αποχωρήσει από την παρτίδα.' : myRole.abilityUsed ? 'Έχεις ήδη χρησιμοποιήσει τη μοναδική σου ικανότητα.' : 'Δεν έχεις νυχτερινή ενέργεια. Κλείσε τα μάτια και περίμενε να ολοκληρωθούν οι μυστικές ενέργειες.';
      const onlineNightCall = canAct
        ? myRole.roleId === 'cain' || myRole.roleId === 'ahab' ? 'Κάιν και Αχαάβ, επιλέξτε κρυφά τον κοινό σας στόχο από τις συσκευές σας.'
          : myRole.roleId === 'luke' ? 'Λουκά, επίλεξε από τη συσκευή σου ποιον θα προστατεύσεις.'
            : myRole.roleId === 'mordecai' ? 'Μαροδοχαίε, διάλεξε δύο παίκτες για τη μυστική σύγκριση.'
              : myRole.roleId === 'gehazi' ? 'Γιεζή, διάλεξε ποια νυχτερινή ικανότητα θα μπλοκάρεις.'
                : 'Ιωσήφ, διάλεξε από τη συσκευή σου ποια πλευρά θα βοηθήσεις.'
        : 'Οι παίκτες χωρίς ενεργή νυχτερινή ιδιότητα περιμένουν να ξημερώσει.';
      content = `${notification}<div class="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm text-indigo-950"><strong>Πέφτει ξανά η νύχτα στην Ιερουσαλήμ.</strong><p class="mt-1">${html(onlineNightCall)}</p><p class="mt-1 text-xs">Οι μυστικές ενέργειες γίνονται ξεχωριστά σε κάθε συσκευή.</p></div>${canAct ? `<div class="font-black text-slate-900">${myRole.ability==='kill'?'🌑 Επιλογή στόχου δολοφόνων':myRole.ability==='protect'?'🛡️ Ποιον θα προστατεύσεις;':myRole.ability==='investigatePair'?'🔎 Σύγκρινε δύο παίκτες':myRole.ability==='block'?'🪙 Μπλόκαρε μία ικανότητα':'🌌 Επίλεξε πλευρά για το όνειρο'}</div>${actionChoices}` : `<p class="text-sm text-slate-600">${html(waiting)}</p>`}<p class="text-xs text-slate-500">Ολοκληρωμένες ενέργειες: ${Number(game.nightActionCount)||0}/${Number(game.nightRequiredCount)||0}</p>`;
      if (game.voteTally?.length || game.lastVoteEliminated?.length) content = `${voteRoleRevealMarkup(game.lastVoteEliminated)}${voteTallyMarkup(game.voteTally)}${content}`;
    } else if (game.phase === 'day') {
      const needsBonusVote = me?.alive && myRole.roleId === 'absalom' && !myRole.abilityUsed && !myRole.myBonusVoteSkipped;
      const bonusVoteContent = needsBonusVote ? `<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2"><div class="font-black text-amber-950">➕ Επίλεξε μία επιπλέον ψήφο ή παράλειψέ την</div><div class="grid sm:grid-cols-2 gap-2">${aliveOthers.map(p => `<button onclick="app.submitPalermoOnlineBonusVote('${attr(p.id)}')" class="special-option-button"><span>➕</span>${html(p.name)}</button>`).join('')}</div><button onclick="app.skipPalermoOnlineBonusVote()" class="special-secondary-button w-full">Παράλειψη επιπλέον ψήφου</button></div>` : myRole.myBonusVoteSubmitted ? '<p class="text-xs font-bold text-amber-800">Η επιπλέον ψήφος σου καταχωρίστηκε.</p>' : '';
      const voteContent = me?.alive
        ? needsBonusVote ? '<p class="text-sm text-slate-500">Διάλεξε πρώτα την επιπλέον ψήφο σου ή παράλειψέ την. Μετά κάνε την κανονική ψήφο.</p>' : `<div class="font-black text-slate-900 mt-2">${myRole.myVoteSubmitted ? '🗳️ Η ψήφος σου καταχωρίστηκε — μπορείς να την αλλάξεις' : '🗳️ Ψήφισε ποιον θεωρείς ύποπτο'}</div><div class="grid sm:grid-cols-2 gap-2">${aliveOthers.map(p=>`<button onclick="app.submitPalermoOnlineVote('${attr(p.id)}')" class="special-option-button ${myRole.myVoteTargetId === p.id ? 'ring-2 ring-indigo-500 bg-indigo-50' : ''}"><span>${myRole.myVoteTargetId === p.id ? '✓' : '🗳️'}</span>${html(p.name)}</button>`).join('')}</div>${myRole.myVoteSubmitted ? '<p class="text-xs text-slate-500">Μπορείς να αλλάξεις την επιλογή σου μέχρι να ολοκληρωθεί η ψηφοφορία.</p>' : ''}`
        : '<p class="text-sm text-slate-500">Έχεις αποχωρήσει και δεν μπορείς να ψηφίσεις.</p>';
      content = `${notification}<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">${html(game.message || 'Η πόλη ξύπνησε. Συζητήστε και προσπαθήστε να καταλάβετε ποιοι είναι οι δολοφόνοι.')}</div>${myRole.roleId==='judas' && !myRole.hasDefected && me?.alive ? '<button type="button" onclick="app.judasDefectOnline()" class="special-danger-button w-full">🎭 Πρόδωσε την ομάδα και άλλαξε πλευρά</button>' : ''}<div class="font-black text-slate-900">💬 Συζήτηση</div><div class="special-chat-log">${(game.chat||[]).map(item=>`<div><strong>${html(item.name)}:</strong> ${html(item.message)}</div>`).join('') || '<p class="text-slate-400">Δεν έχουν σταλεί μηνύματα.</p>'}</div><div class="flex gap-2"><input id="palermo-chat-message" maxlength="240" class="special-input" placeholder="Γράψε μήνυμα…"><button type="button" onclick="app.sendPalermoOnlineChat()" class="special-secondary-button">Αποστολή</button></div>${bonusVoteContent}${voteContent}${voteTallyMarkup(game.voteTally)}<p class="text-xs text-slate-500">Έχουν ψηφίσει: ${Number(game.voteCount)||0}/${Number(game.livingCount)||0}</p>`;
    } else if (game.phase === 'runoff-vote') {
      const runoffPlayers = players.filter(p => p.alive && (game.runoffCandidates || []).includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'el'));
      const voteControls = me?.alive
        ? `<div class="font-black text-slate-900">${myRole.myVoteSubmitted ? 'Ψήφισες — μπορείς να αλλάξεις μέχρι να κλείσει ο γύρος' : 'Ψήφισε ανάμεσα στους ισόπαλους παίκτες'}</div><div class="grid sm:grid-cols-2 gap-2">${runoffPlayers.map(p => `<button type="button" onclick="app.submitPalermoOnlineVote('${attr(p.id)}')" class="special-option-button ${myRole.myVoteTargetId === p.id ? 'ring-2 ring-indigo-500 bg-indigo-50' : ''}"><span>${myRole.myVoteTargetId === p.id ? '✓' : '🗳️'}</span>${html(p.name)}</button>`).join('')}</div>`
        : '<p class="text-sm text-slate-500">Έχεις αποχωρήσει και δεν μπορείς να ψηφίσεις.</p>';
      content = `<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">${html(game.message || 'Επαναψηφοφορία ανάμεσα στους ισόπαλους παίκτες.')}</div>${voteTallyMarkup(game.voteTally)}${voteControls}<p class="text-xs text-slate-500">Έχουν ψηφίσει: ${Number(game.voteCount)||0}/${Number(game.livingCount)||0}</p>`;
    } else if (game.phase === 'vote-result') {
      const deadline = (Number(game.voteResultAt) || Date.now()) + 20_000;
      const waitSeconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (state.voteAdvanceAt !== Number(game.voteResultAt)) {
        clearTimeout(state.voteAdvanceTimer);
        state.voteAdvanceAt = Number(game.voteResultAt);
        state.voteAdvanceTimer = setTimeout(() => {
          if (this.specialGame?.room?.palermo?.phase === 'vote-result') this.continuePalermoVoteOnline(true);
        }, Math.max(0, deadline - Date.now()));
      }
      content = `${notification}<div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">${html(game.message || 'Η ψηφοφορία ολοκληρώθηκε.')}</div>${game.pendingVoteTargetName ? `<div class="rounded-xl bg-slate-50 p-3 text-center"><div class="text-xs text-slate-500">Περισσότερες ψήφοι</div><div class="text-xl font-black">${html(game.pendingVoteTargetName)}</div></div>` : ''}${voteTallyMarkup(game.voteTally)}${voteRoleRevealMarkup(game.lastVoteEliminated)}${myRole.roleId === 'abigail' && me?.alive && !myRole.abilityUsed ? '<p class="text-sm text-indigo-800">Μπορείς να ακυρώσεις αυτή την απομάκρυνση και να ζητήσεις μία νέα ψηφοφορία.</p><button onclick="app.mediatePalermoVoteOnline()" class="special-secondary-button w-full">Ακύρωσε την απομάκρυνση και ξαναψηφίστε</button><button onclick="app.continuePalermoVoteOnline()" class="special-primary-button w-full">Κράτησε το αποτέλεσμα και συνέχισε</button>' : waitSeconds ? `<p class="text-sm text-slate-600">Αναμονή για την Αβιγαία. Η παρτίδα θα συνεχιστεί αυτόματα σε ${waitSeconds}″ αν δεν αλλάξει το αποτέλεσμα.</p>` : '<button onclick="app.continuePalermoVoteOnline()" class="special-primary-button w-full">Συνέχεια στη νύχτα →</button>'}`;
    }
      root.innerHTML = `<div class="special-game-shell space-y-4"><div class="special-game-top"><div><div class="text-xs font-black uppercase tracking-widest text-amber-100">${game.phase==='recognition'?'ΠΡΩΤΗ ΝΥΧΤΑ ΣΤΗΝ ΙΕΡΟΥΣΑΛΗΜ · ΓΝΩΡΙΜΙΑ':game.phase==='night'?'ΠΕΦΤΕΙ Η ΝΥΧΤΑ ΣΤΗΝ ΙΕΡΟΥΣΑΛΗΜ':`ΗΜΕΡΑ ${game.day||0}`}</div><h3 class="text-2xl font-black mt-1">${game.phase==='night'?'🌙 Νύχτα':game.phase==='day'?'☀️ Η πόλη ξυπνά':game.phase==='recognition'?'👁️ Γνωριμία':game.phase==='runoff-vote'?'⚖️ Επαναψηφοφορία':game.phase==='vote-result'?'⚖️ Αποτέλεσμα':'🎭 Οι μυστικοί ρόλοι'}</h3></div><div class="special-round-badge">${players.filter(p=>p.alive).length} ζωντανοί</div></div><div class="grid sm:grid-cols-[1fr_.7fr] gap-4"><div class="special-panel space-y-3">${content}</div><aside class="special-panel"><div class="font-black mb-2">👥 Παίκτες</div>${players.map(p=>`<div class="special-score-row"><span>${html(p.name)}</span><strong>${p.alive?'🟢':'⚫'}</strong></div>`).join('')}<div class="text-[11px] text-slate-500 mt-3">Ο ρόλος σου είναι ιδιωτικός. Μην κοινοποιείς την κάρτα σου.</div></aside></div><button type="button" onclick="app.exitSpecialMode()" class="special-text-button">Έξοδος από την παρτίδα</button></div>`;
    const chatInput = document.getElementById('palermo-chat-message');
    if (chatInput) {
      if (oldChatDraft) chatInput.value = oldChatDraft;
      if (hadChatFocus) { chatInput.focus({ preventScroll: true }); try { chatInput.setSelectionRange(oldCaret, oldCaret); } catch (_) {} }
    }
  };

  proto.startPalermoOnline = async function (skipBalanceCheck = false) {
    if (!skipBalanceCheck) { this.gatePalermoStart(() => this.startPalermoOnline(true)); return; }
    const selected = this.readSelectedPalermoRoles();
    this.specialGame.selectedRoles = selected;
    try {
      const result = await this.refreshSpecialRoom('palermoStart', { selectedRoles: selected });
      if (result?.balance?.issues?.some(issue => issue.severity === 'critical')) this.showToast('⚠️ Ο server εντόπισε κρίσιμα σημεία ισορροπίας — η παρτίρα ξεκίνησε.', 'warning');
    }
    catch (error) { this.showToast(error.message || 'Δεν μοιράστηκαν οι ρόλοι.', 'warning'); }
  };

  proto.restartPalermoOnline = async function () {
    if (this.specialGame?.room?.hostId !== this.specialGame?.myId) return;
    this.specialGame.selectedRoles = [];
    try { await this.refreshSpecialRoom('palermoRestart'); }
    catch (error) { this.showToast(error.message || 'Δεν άνοιξε η επιλογή ρόλων για τη νέα παρτίδα.', 'warning'); }
  };

  proto.reloadPalermoRole = async function () {
    try { await this.refreshSpecialRoom('get'); }
    catch (error) { this.showToast(error.message || 'Δεν φορτώθηκε η μυστική κάρτα. Δοκίμασε ξανά.', 'warning'); }
  };

  proto.submitPalermoReady = async function () { try { await this.refreshSpecialRoom('palermoReady'); } catch (error) { this.showToast(error.message || 'Δεν καταχωρίστηκε η ετοιμότητα.', 'warning'); } };
  proto.submitPalermoRecognitionReady = async function () { try { await this.refreshSpecialRoom('palermoRecognitionReady'); } catch (error) { this.showToast(error.message || 'Δεν ολοκληρώθηκε η νύχτα γνωριμίας.', 'warning'); } };
  proto.submitPalermoOnlineNightAction = async function (ability, targetUid, secondTargetUid = '') {
    const type = ability;
    try { await this.refreshSpecialRoom('palermoNightAction', { type, targetUid, secondTargetUid }); this.specialGame.mordecaiFirstTargetId = ''; this.showToast('Η μυστική σου ενέργεια καταχωρίστηκε.', 'success'); }
    catch (error) { this.showToast(error.message || 'Δεν καταχωρίστηκε η ενέργεια.', 'warning'); }
  };
  proto.selectOnlineMordecaiTarget = function (playerId) { if (!this.specialGame || this.specialGame.room?.myRole?.roleId !== 'mordecai') return; this.specialGame.mordecaiFirstTargetId = playerId; this.renderPalermoOnline(); };
  proto.clearOnlineMordecaiTarget = function () { if (!this.specialGame) return; this.specialGame.mordecaiFirstTargetId = ''; this.renderPalermoOnline(); };
  proto.judasDefectOnline = async function () { try { const result = await this.refreshSpecialRoom('palermoJudasDefect'); this.showToast(result?.room?.myRole?.investigatorResult?.message || 'Άλλαξες ομάδα. Η προδοσία ολοκληρώθηκε.', 'success'); } catch (error) { this.showToast(error.message || 'Δεν ήταν διαθέσιμη η προδοσία.', 'warning'); } };
  proto.sendPalermoOnlineChat = async function () {
    const input = document.getElementById('palermo-chat-message');
    const message = (input?.value || '').trim();
    if (!message) return;
    if (input) input.value = '';
    try { await this.refreshSpecialRoom('palermoChat', { message }); }
    catch (error) { if (input) input.value = message; this.showToast(error.message || 'Δεν στάλθηκε το μήνυμα.', 'warning'); }
  };
  proto.submitPalermoOnlineVote = async function (targetUid) { try { await this.refreshSpecialRoom('palermoVote', { targetUid }); this.showToast('Η ψήφος καταχωρίστηκε μυστικά.', 'success'); } catch (error) { this.showToast(error.message || 'Δεν καταχωρίστηκε η ψήφος.', 'warning'); } };
  proto.submitPalermoOnlineBonusVote = async function (targetUid) { try { await this.refreshSpecialRoom('palermoBonusVote', { targetUid }); this.showToast('Η επιπλέον ψήφος καταχωρίστηκε κρυφά.', 'success'); } catch (error) { this.showToast(error.message || 'Δεν καταχωρίστηκε η επιπλέον ψήφος.', 'warning'); } };
  proto.skipPalermoOnlineBonusVote = async function () { try { await this.refreshSpecialRoom('palermoSkipBonusVote'); } catch (error) { this.showToast(error.message || 'Δεν παραλείφθηκε η επιπλέον ψήφος.', 'warning'); } };
  proto.mediatePalermoVoteOnline = async function () { try { await this.refreshSpecialRoom('palermoAbigailMediate'); } catch (error) { this.showToast(error.message || 'Δεν ήταν διαθέσιμη η μεσολάβηση.', 'warning'); } };
  proto.continuePalermoVoteOnline = async function (silent = false) { try { await this.refreshSpecialRoom('palermoContinueVote'); this.specialGame.voteAdvanceAt = 0; } catch (error) { if (!silent && !/δεν υπάρχει αποτέλεσμα|δεν είναι διαθέσιμο/i.test(error.message || '')) this.showToast(error.message || 'Δεν συνεχίστηκε η παρτίδα.', 'warning'); } };

  // Keep the new views compatible with the existing navigation and unload handling.
  const originalConfirmGoHome = proto.confirmGoHome;
  proto.confirmGoHome = function () {
    if (['mystery', 'palermo'].includes(this.currentView)) {
      this.exitSpecialMode();
      return;
    }
    return originalConfirmGoHome?.call(this);
  };
})();

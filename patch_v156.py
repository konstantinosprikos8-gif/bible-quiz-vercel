from pathlib import Path
import re, json
root = Path('/mnt/data/quiz_v155_work')
html_path = root/'public/index.html'
html = html_path.read_text(encoding='utf-8')
# Remove the separate audio card from the room lobby; the option belongs in match settings.
start_card = html.index('<!-- Κοινός Ηχητικός Γύρος με ατομική ή ομαδική βαθμολογία -->')
end_card = html.index('<!-- Λίστα Συνδεδεμένων Παικτών -->', start_card)
html = html[:start_card] + html[end_card:]
# Replace host controls section body between heading and button with mode selector + two settings groups.
old_heading = '<h3 class="font-extrabold text-jw-navy text-base sm:text-lg">Ρυθμίσεις Αγώνα (Δημιουργός Δωματίου)</h3>\n                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">'
new_heading = '''<h3 id="online-host-settings-title" class="font-extrabold text-jw-navy text-base sm:text-lg">Ρυθμίσεις Αγώνα (Δημιουργός Δωματίου)</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label id="online-game-type-label" for="online-game-type" class="block text-xs font-bold text-jw-muted mb-1.5">Τύπος Αγώνα</label>
                            <select id="online-game-type" onchange="app.refreshOnlineAudioStartButton()" class="w-full px-4 py-3 rounded-2xl border border-slate-300 font-bold text-jw-navy bg-white">
                                <option value="classic" selected>📚 Κανονικό κουίζ</option>
                                <option value="audio">🎧 Ηχητικός Γύρος — 5 τυχαία από τα 14</option>
                            </select>
                        </div>
                        <div id="online-audio-team-mode-wrap" class="hidden">
                            <label id="online-audio-team-mode-label" for="online-audio-team-mode" class="block text-xs font-bold text-jw-muted mb-1.5">Τρόπος βαθμολογίας</label>
                            <select id="online-audio-team-mode" onchange="app.refreshOnlineAudioStartButton()" class="w-full px-4 py-3 rounded-2xl border border-violet-200 font-bold text-violet-950 bg-white">
                                <option value="teams" selected>👥 Ομαδικά — 2 ομάδες</option>
                                <option value="individual">🧍 Ατομικά</option>
                            </select>
                        </div>
                    </div>
                    <div id="online-audio-mode-info" class="hidden rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 space-y-1">
                        <p id="online-audio-mode-info-title" class="text-sm font-extrabold text-violet-950">🎧 Ηχητικός Γύρος — 5 ερωτήσεις</p>
                        <p id="online-audio-mode-info-text" class="text-xs leading-relaxed text-violet-900">Σε κάθε αγώνα κληρώνονται 5 διαφορετικά ηχητικά από τα 14. Ο χρόνος απάντησης (25″) ξεκινά μόλις τελειώσει η αναπαραγωγή.</p>
                        <p id="online-audio-team-note" class="text-xs leading-relaxed text-violet-900">Οι παίκτες μοιράζονται αυτόματα και ισόποσα στις ομάδες Α και Β. Οι πόντοι των μελών προστίθενται στο σκορ της ομάδας.</p>
                    </div>
                    <div id="online-classic-settings" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">'''
if old_heading not in html:
    raise SystemExit('Could not locate host settings heading and grid')
html = html.replace(old_heading, new_heading, 1)
# Replace existing host start button with shared start button.
old_button = '''<button type="button" onclick="app.startOnlineGameAsHost()" class="w-full py-4 px-6 rounded-3xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base sm:text-lg shadow-md transition active:scale-[0.99]">
                        🚀 Έναρξη Αγώνα για Όλους!
                    </button>'''
new_button = '''<button id="btn-online-match-start" type="button" onclick="app.startOnlineGameAsHost()" class="w-full py-4 px-6 rounded-3xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base sm:text-lg shadow-md transition active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed">
                        🚀 Έναρξη Αγώνα για Όλους!
                    </button>'''
if old_button not in html:
    raise SystemExit('Could not locate old host start button')
html = html.replace(old_button, new_button, 1)
html_path.write_text(html, encoding='utf-8')

# Move the audio mode UI logic into the existing match settings, rather than a separate lobby card.
audio_path = root/'public/assets/js/app/audio-quiz.v1.js'
audio = audio_path.read_text(encoding='utf-8')
start = audio.index('        refreshOnlineAudioStartButton() {')
end = audio.index('\n        startAudioQuiz() {', start)
replacement = '''        refreshOnlineAudioStartButton() {
            const button = document.getElementById('btn-online-match-start');
            const gameTypeSelect = document.getElementById('online-game-type');
            const teamWrap = document.getElementById('online-audio-team-mode-wrap');
            const teamSelect = document.getElementById('online-audio-team-mode');
            const teamNote = document.getElementById('online-audio-team-note');
            const classicSettings = document.getElementById('online-classic-settings');
            const audioInfo = document.getElementById('online-audio-mode-info');
            const audioInfoTitle = document.getElementById('online-audio-mode-info-title');
            const audioInfoText = document.getElementById('online-audio-mode-info-text');
            if (!button || !gameTypeSelect) return;

            const english = this.language === 'en';
            const host = !!this.online?.isHost;
            const playing = this.online?.status === 'playing';
            const audioMode = gameTypeSelect.value === 'audio';
            const audioReady = Array.isArray(window.BIBLE_QUIZ_AUDIO_QUESTIONS) && window.BIBLE_QUIZ_AUDIO_QUESTIONS.length === 14;

            gameTypeSelect.disabled = !host || playing;
            if (teamSelect) {
                teamSelect.disabled = !host || playing || !audioReady;
                const teamOption = teamSelect.querySelector('option[value="teams"]');
                const individualOption = teamSelect.querySelector('option[value="individual"]');
                if (teamOption) teamOption.textContent = english ? '👥 Teams — 2 balanced teams' : '👥 Ομαδικά — 2 ισορροπημένες ομάδες';
                if (individualOption) individualOption.textContent = english ? '🧍 Individual scoring' : '🧍 Ατομικά';
            }

            const gameTypeLabel = document.getElementById('online-game-type-label');
            const teamModeLabel = document.getElementById('online-audio-team-mode-label');
            const settingsTitle = document.getElementById('online-host-settings-title');
            const modeOption = gameTypeSelect.querySelector('option[value="classic"]');
            const audioOption = gameTypeSelect.querySelector('option[value="audio"]');
            if (gameTypeLabel) gameTypeLabel.textContent = english ? 'Match type' : 'Τύπος Αγώνα';
            if (teamModeLabel) teamModeLabel.textContent = english ? 'Scoring mode' : 'Τρόπος βαθμολογίας';
            if (settingsTitle) settingsTitle.textContent = english ? 'Match Settings (Room Host)' : 'Ρυθμίσεις Αγώνα (Δημιουργός Δωματίου)';
            if (modeOption) modeOption.textContent = english ? '📚 Classic Bible Quiz' : '📚 Κανονικό κουίζ';
            if (audioOption) audioOption.textContent = english ? '🎧 Audio Round — 5 random from 14' : '🎧 Ηχητικός Γύρος — 5 τυχαία από τα 14';

            classicSettings?.classList.toggle('hidden', audioMode);
            teamWrap?.classList.toggle('hidden', !audioMode);
            audioInfo?.classList.toggle('hidden', !audioMode);
            if (audioInfoTitle) audioInfoTitle.textContent = english ? '🎧 Audio Round — 5 questions' : '🎧 Ηχητικός Γύρος — 5 ερωτήσεις';
            if (audioInfoText) audioInfoText.textContent = !audioReady
                ? (english ? 'The 14 audio recordings are unavailable in this app version. Refresh after updating.' : 'Οι 14 ηχογραφήσεις δεν είναι διαθέσιμες σε αυτή την έκδοση. Κάνε ανανέωση μετά την ενημέρωση.')
                : (english ? 'Each match randomly selects 5 different recordings from the 14. The 25-second answer timer starts only after the recording finishes.' : 'Σε κάθε αγώνα κληρώνονται 5 διαφορετικά ηχητικά από τα 14. Ο χρόνος απάντησης (25″) ξεκινά μόλις τελειώσει η αναπαραγωγή.');
            if (teamNote) teamNote.textContent = teamSelect?.value === 'individual'
                ? (english ? 'Each player earns points individually.' : 'Κάθε παίκτης συγκεντρώνει ατομικούς πόντους.')
                : (english ? 'Players are automatically and evenly split into Teams A and B. Each team total is the sum of its members’ points.' : 'Οι παίκτες μοιράζονται αυτόματα και ισόποσα στις Ομάδες Α και Β. Οι πόντοι των μελών προστίθενται στο σκορ της ομάδας.');

            const canStart = host && !playing && !!this.online?.roomCode && (!audioMode || audioReady);
            button.disabled = !canStart;
            button.classList.toggle('bg-violet-600', audioMode);
            button.classList.toggle('hover:bg-violet-700', audioMode);
            button.classList.toggle('bg-emerald-600', !audioMode);
            button.classList.toggle('hover:bg-emerald-700', !audioMode);
            button.textContent = audioMode
                ? (!audioReady
                    ? (english ? '🎧 Audio files are unavailable — refresh the app' : '🎧 Δεν βρέθηκαν τα ηχητικά — κάνε ανανέωση')
                    : playing
                        ? (english ? '🎧 Audio round in progress' : '🎧 Ο ηχητικός γύρος βρίσκεται σε εξέλιξη')
                        : (english ? '🎧 Start Audio Round for Everyone — 5 questions' : '🎧 Έναρξη Ηχητικού Γύρου για Όλους — 5 ερωτήσεις'))
                : (english ? '🚀 Start Match for Everyone!' : '🚀 Έναρξη Αγώνα για Όλους!');
        },
'''
audio = audio[:start] + replacement + audio[end:]
audio_path.write_text(audio, encoding='utf-8')

# Route the common host start action to the selected game type.
mp_path = root/'public/assets/js/app/multiplayer.v2.js'
mp = mp_path.read_text(encoding='utf-8')
needle = '''        async startOnlineGameAsHost() {
            if (!this.online.isHost || this.online.status === 'playing') return;'''
replace = '''        async startOnlineGameAsHost() {
            // The host chooses the round type from Match Settings. Keep one Start button
            // so classic and audio games share the same room-lobby workflow.
            if (document.getElementById('online-game-type')?.value === 'audio') {
                return this.startOnlineAudioGameAsHost();
            }
            if (!this.online.isHost || this.online.status === 'playing') return;'''
if needle not in mp:
    raise SystemExit('Could not locate host start handler')
mp = mp.replace(needle, replace, 1)
mp_path.write_text(mp, encoding='utf-8')

# Update npm version and service-worker shell cache.
package_path = root/'package.json'
pkg = json.loads(package_path.read_text(encoding='utf-8'))
pkg['version'] = '1.5.6'
package_path.write_text(json.dumps(pkg, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
sw_path = root/'public/sw.js'
sw = sw_path.read_text(encoding='utf-8').replace('bible-quiz-shell-v17', 'bible-quiz-shell-v18')
sw_path.write_text(sw, encoding='utf-8')

# Add release notes.
notes = '''# Έκδοση 1.5.6 — Επιλογή Ηχητικού Γύρου μέσα στις Ρυθμίσεις Αγώνα\n\n- Αφαιρέθηκε η ξεχωριστή κάρτα ηχητικού γύρου από την περιοχή κωδικού/αναμονής του online δωματίου.\n- Ο δημιουργός επιλέγει πλέον τον τύπο αγώνα μέσα στις «Ρυθμίσεις Αγώνα»: Κανονικό Κουίζ ή Ηχητικός Γύρος.\n- Όταν επιλεγεί Ηχητικός Γύρος, εμφανίζεται η επιλογή ατομικής ή ομαδικής βαθμολογίας και η ενημέρωση για τις 5 τυχαίες ηχογραφήσεις.\n- Το ίδιο κουμπί «Έναρξη Αγώνα για Όλους» ξεκινά τον επιλεγμένο τύπο αγώνα.\n- Οι κανονικές ρυθμίσεις κατηγορίας/δυσκολίας/αριθμού/χρόνου κρύβονται στον ηχητικό γύρο, επειδή ο ηχητικός γύρος έχει 5 ερωτήσεις και σταθερό χρόνο 25 δευτερολέπτων μετά το τέλος της ηχογράφησης.\n- Προστέθηκε αγγλική απόδοση των νέων ρυθμίσεων και αυξήθηκε η cache PWA σε v18.\n\n## Σημείωση δοκιμών\n\nΟι αυτοματοποιημένοι έλεγχοι ελέγχουν τη σύνδεση του UI με την κοινή εκκίνηση online, τα 14 αρχεία ήχου και τη ροή Firebase. Η πλήρης επιβεβαίωση ζωντανού δωματίου χρειάζεται δοκιμή με δύο συσκευές στο Vercel Preview.\n'''
(root/'UPGRADE-NOTES-1.5.6-GR.md').write_text(notes, encoding='utf-8')
print('Patched project for v1.5.6')

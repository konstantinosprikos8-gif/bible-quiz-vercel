// Βιβλικό Κουίζ — reusable browser-side helpers (sound, confetti, identity and feedback).

class SoundEffects {
            constructor() {
                this.enabled = true;
                this.ctx = null;
            }
            ensureContext() {
                if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    this.ctx = new AudioCtx();
                }
                if (this.ctx && this.ctx.state === 'suspended') {
                    this.ctx.resume().catch(() => {});
                }
            }
            playTone(freq, duration = 0.14, type = 'sine', delay = 0, vol = 0.11) {
                if (!this.enabled) return;
                try {
                    this.ensureContext();
                    if (!this.ctx) return;
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = type;
                    osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
                    gain.gain.setValueAtTime(vol, this.ctx.currentTime + delay);
                    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(this.ctx.currentTime + delay);
                    osc.stop(this.ctx.currentTime + delay + duration);
                } catch (_) {}
            }
            playClick() { this.playTone(540, 0.055, 'triangle', 0, 0.08); }
            playCorrect(streak = 1) {
                const boost = Math.min(streak - 1, 5) * 35;
                this.playTone(523.25 + boost, 0.11, 'triangle', 0, 0.12);
                this.playTone(659.25 + boost, 0.11, 'triangle', 0.09, 0.12);
                this.playTone(783.99 + boost, 0.22, 'triangle', 0.18, 0.14);
            }
            playWrong() {
                this.playTone(250, 0.16, 'sawtooth', 0, 0.09);
                this.playTone(185, 0.24, 'sawtooth', 0.13, 0.09);
            }
            playLifeline() {
                this.playTone(440, 0.09, 'sine', 0, 0.1);
                this.playTone(660, 0.12, 'sine', 0.07, 0.1);
                this.playTone(880, 0.16, 'sine', 0.14, 0.1);
            }
            playFinish() {
                [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
                    this.playTone(n, 0.2, 'triangle', idx * 0.11, 0.13);
                });
            }
        }

        // =====================================================================
        // 3. ΕΦΕ ΚΟΜΦΕΤΙ ΝΙΚΗΣ (CONFETTI ENGINE)
        // =====================================================================
        class ConfettiManager {
            constructor(canvasId) {
                this.canvas = document.getElementById(canvasId);
                this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
                this.particles = [];
                this.animId = null;
            }
            launch() {
                if (!this.canvas || !this.ctx) return;
                this.canvas.width = window.innerWidth;
                this.canvas.height = window.innerHeight;
                const colors = ['#293c5e', '#4a6da7', '#d4a017', '#10b981', '#f59e0b', '#3b82f6'];
                this.particles = [];
                for (let i = 0; i < 95; i++) {
                    this.particles.push({
                        x: Math.random() * this.canvas.width,
                        y: -20 - Math.random() * 250,
                        w: 7 + Math.random() * 7,
                        h: 5 + Math.random() * 5,
                        color: colors[Math.floor(Math.random() * colors.length)],
                        vx: (Math.random() - 0.5) * 4,
                        vy: 2.5 + Math.random() * 4.5,
                        angle: Math.random() * Math.PI * 2,
                        spin: (Math.random() - 0.5) * 0.15
                    });
                }
                if (this.animId) cancelAnimationFrame(this.animId);
                this.animate();
            }
            animate() {
                if (!this.ctx) return;
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                let alive = 0;
                for (const p of this.particles) {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.angle += p.spin;
                    if (p.y < this.canvas.height + 30) alive++;
                    this.ctx.save();
                    this.ctx.translate(p.x, p.y);
                    this.ctx.rotate(p.angle);
                    this.ctx.fillStyle = p.color;
                    this.ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                    this.ctx.restore();
                }
                if (alive > 0) {
                    this.animId = requestAnimationFrame(() => this.animate());
                } else {
                    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                }
            }
        }

        // =====================================================================
        // 4. ΚΥΡΙΩΣ ΕΦΑΡΜΟΓΗ ΚΟΥΙΖ (BIBLE QUIZ APP)
        // =====================================================================
        // Σταθερό αναγνωριστικό συσκευής ώστε ο ίδιος παίκτης να αναγνωρίζεται μετά από ανανέωση.
        function getPersistentOnlinePlayerId() {
            const key = 'jw_bible_quiz_online_player_id_v1';
            try {
                let id = localStorage.getItem(key);
                if (!id) {
                    id = 'u_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);
                    localStorage.setItem(key, id);
                }
                return id;
            } catch (_) {
                return 'u_' + Math.random().toString(36).slice(2, 14);
            }
        }

        // Μία, ενιαία συμβουλή μελέτης ανά παίκτη, βασισμένη στη δική του επίδοση.
        function getBibleQuizPerformanceQuoteForPlayer(correct, total) {
            const totalCount = Math.max(0, Number(total) || 0);
            const correctCount = Math.max(0, Math.min(totalCount, Number(correct) || 0));
            const accuracy = totalCount ? Math.round((correctCount / totalCount) * 100) : 0;
            let quote;
            if (accuracy >= 90) {
                quote = 'Εξαιρετική επίδοση! Συνέχισε με πιο απαιτητικές ερωτήσεις και εμβάθυνε στις βιβλικές παραπομπές.';
            } else if (accuracy >= 70) {
                quote = 'Έχεις καλή βάση. Επανάλαβε κυρίως τα εδάφια των ερωτήσεων που έχασες.';
            } else if (accuracy >= 50) {
                quote = 'Δώσε λίγο περισσότερο χρόνο στα βιβλία και στα κεφάλαια που σε δυσκόλεψαν.';
            } else {
                quote = 'Ξεκίνα με μικρές ενότητες, διάβασε τις σχετικές παραπομπές και δοκίμασε ξανά.';
            }
            return { accuracy, quote };
        }

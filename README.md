# Bible Quiz Platform

**Version 1.7.1 — Greek and English, with AI personal study, resilient online rooms, Survival Battle, and an integrated audio intermission.** A Bible knowledge quiz with 2,091 English question translations, mixed-language online multiplayer, Firebase, Vercel Functions, and PWA/offline support.

Version 1.7.0 adds a solo Survival Battle: 30 staged questions (easy, medium, hard), 3 lives, a 12-second timer, and a streak multiplier. Online room listeners now retry after listener errors and browser reconnection, and retained room state is replayed to recover progress. Survival scores have their own leaderboard filter, separate from classic solo scores.

Version 1.7.1 fixes the integrated audio round. In a classic online match with more than 15 questions, the host automatically starts five consecutive audio questions after question 15; the room server checks that active players have answered the 15th question and synchronizes the break. Each player listens locally and answers individually. After the fifth clue, the match resumes at question 16. The answer choices are displayed underneath the audio player. Online players may need to tap Play on their own device because browsers can block remote autoplay. MP3 URLs are versioned, loading errors expose retry/direct-open fallbacks, and the service-worker cache is bumped. In solo mode, a five-question audio break can still be started manually during a long quiz.

See [README-GR.md](README-GR.md) for the architecture, AI setup, source-use notes, and the 1.7.1 changes. Add `NVIDIA_API_KEY` to Vercel Environment Variables; optionally set `NVIDIA_MODEL`. Never expose the key in frontend code. The AI feature uses NVIDIA NIM and requires a valid hosted endpoint key.

The NVIDIA Build hosted endpoint is a trial offering; use it for internal development/evaluation only under NVIDIA API Trial terms. Public production use requires suitable production access.
 The AI endpoint is disabled on Vercel Production by default unless the owner has production access and explicitly sets `NVIDIA_API_PRODUCTION_ACCESS=true`; that flag does not itself grant a license.

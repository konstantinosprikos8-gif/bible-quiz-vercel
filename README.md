# Bible Quiz Platform

**Version 1.5.8 — Greek and English, with an individual audio mini-round inside an active online match.** A Bible knowledge quiz with 2,091 English question translations, mixed-language online multiplayer, Firebase, Vercel Functions, and PWA/offline support.

The audio round is not shown on the home screen or in the room lobby. During an active classic online match, only the room creator sees the in-game “Start audio round” control. Starting it selects five distinct recordings from the 14 available. All players receive the same five clues, but each listens on their own device and submits an individual answer and score; no teams are used. The next clue opens after all active players answer, and the same paused classic question resumes after the five clues. Answer choices are localized per player (Greek or English), while the supplied recordings are in Greek. In online play, each player must tap Play on their own device because browsers generally block remote autoplay. The 25-second timer starts after that device finishes the recording.

See [README-GR.md](README-GR.md) for the project architecture and [DEPLOYMENT-MIXED-LANGUAGE-GR.md](DEPLOYMENT-MIXED-LANGUAGE-GR.md) for the update procedure.

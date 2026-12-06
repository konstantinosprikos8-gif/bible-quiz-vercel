# Αναβάθμιση v1.3.0 — Οργάνωση εφαρμογής σε modules

Αυτή η έκδοση οργανώνει τον μεγάλο JavaScript controller σε επιμέρους αρχεία ανά λειτουργία, χωρίς να αλλάζει την εμπειρία παιχνιδιού.

## Τι περιλαμβάνει

- 9 αρχεία κάτω από `public/assets/js/app/` (core, home, setup, study, gameplay, multiplayer, leaderboard, community, bootstrap).
- Το `index.html` κρατά HTML δομή, βασικό περιεχόμενο και SEO metadata.
- Η βάση ερωτήσεων παραμένει στο δικό της αρχείο `question-bank.v2.js`.
- Παραμένουν οι λειτουργίες σωστής/λάθος απάντησης με πράσινο/κόκκινο feedback, καθημερινή πρόκληση, επιτεύγματα, προσωπική μελέτη, online δωμάτια και leaderboard.
- Το Service Worker αναβαθμίστηκε σε cache `bible-quiz-shell-v6` και προφορτώνει όλα τα νέα modules.
- Η έκδοση του project είναι `1.3.0`.

## Σημαντικό για καθαρή δομή

Τα παρακάτω παλιά μονολιθικά αρχεία δεν χρησιμοποιούνται πλέον και έχουν αφαιρεθεί από το πακέτο:
- `public/assets/js/app.v1.js`
- `public/assets/js/app.v2.js`
- `public/assets/css/app.v1.css`

Μην διαγράψεις τα `app-helpers.v1.js`, `question-bank.v2.js` ή τα `firebase-bridge*.js` — εξακολουθούν να χρησιμοποιούνται.

## Έλεγχοι που έγιναν

- `npm run check`: επιτυχής έλεγχος σύνταξης όλων των JavaScript αρχείων.
- Έλεγχος ότι κάθε `script src` του HTML υπάρχει.
- Έλεγχος ότι όλα τα αρχεία του precache του Service Worker υπάρχουν.
- Έλεγχος εγγραφής 110 μεθόδων στο prototype του controller και επαλήθευση των βασικών μεθόδων παιχνιδιού, μελέτης και multiplayer.

Δεν έγινε deployment στον λογαριασμό Vercel. Ανέβασε πρώτα την έκδοση στο `pwa-update`, δοκίμασε το Preview και μόνο έπειτα κάνε merge στο `main`.

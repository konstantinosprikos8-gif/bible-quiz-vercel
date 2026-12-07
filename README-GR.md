# Βιβλικό Κουίζ — οργανωμένο frontend, SEO και PWA

**Έκδοση 1.5.8 — δίγλωσση εφαρμογή με ατομικό ηχητικό mini-round μέσα σε ενεργό online παιχνίδι.** Το project παραμένει στατικό frontend με Vercel API routes και Firebase. Δεν απαιτείται μεταφορά σε framework ή νέο bundler.

## Ελληνικά και English

Η εφαρμογή διαθέτει πλήρεις αγγλικές αποδόσεις για τις 2.091 ενσωματωμένες ερωτήσεις. Τα IDs, η σειρά των επιλογών και ο δείκτης σωστής απάντησης παραμένουν ίδιοι. Στο online παιχνίδι κάθε συσκευή προβάλλει την κοινή ερώτηση στη γλώσσα του παίκτη της. Οι αγγλικές ερωτήσεις χρησιμοποιούν την ορολογία και τις ονομασίες βιβλίων της New World Translation· οι επεξηγήσεις αποτελούν αποδόσεις και όχι απαραίτητα κατά λέξη παραθέματα ολόκληρων εδαφίων.

Ο έλεγχος `npm run check` περιλαμβάνει πλέον και τις 2.091 μεταφράσεις. Για εγκατάσταση στο υπάρχον GitHub/Vercel project, δες το [DEPLOYMENT-MIXED-LANGUAGE-GR.md](./DEPLOYMENT-MIXED-LANGUAGE-GR.md).

## Ηχητικός Γύρος

Ο ηχητικός γύρος **δεν εμφανίζεται στην αρχική οθόνη ούτε στο lobby**. Κατά τη διάρκεια ενεργού κανονικού online αγώνα, μόνο ο δημιουργός βλέπει το κουμπί «Έναρξη ηχητικού γύρου». Με το πάτημά του επιλέγονται 5 διαφορετικά ηχητικά από τα 14 διαθέσιμα. Όλοι οι παίκτες λαμβάνουν την ίδια σειρά στοιχείων, αλλά ακούν το MP3 στη δική τους συσκευή και επιλέγουν απάντηση ατομικά. Η βαθμολογία προστίθεται στο προσωπικό σκορ κάθε παίκτη — δεν χρησιμοποιούνται ομάδες. Το επόμενο ηχητικό στοιχείο εμφανίζεται όταν απαντήσουν όλοι οι ενεργοί παίκτες και, μετά τα 5 στοιχεία, συνεχίζεται η κανονική ερώτηση που είχε διακοπεί. Οι ηχογραφήσεις είναι στα Ελληνικά, ενώ οι επιλογές απαντήσεων εμφανίζονται στη γλώσσα της συσκευής (Ελληνικά ή English). Στο online κάθε παίκτης χρειάζεται να πατήσει ο ίδιος το κουμπί ▶ στη συσκευή του, επειδή οι browsers συνήθως δεν επιτρέπουν αυτόματη αναπαραγωγή που ξεκινά από απομακρυσμένο συμβάν. Το χρονόμετρο των 25 δευτερολέπτων ξεκινά όταν τελειώσει η τοπική αναπαραγωγή. Τα αρχεία βρίσκονται στο `public/assets/audio-who/`.

## Γρήγορη εικόνα δομής

- `public/index.html`: HTML δομή, περιεχόμενο και SEO metadata.
- `public/assets/css/app.v2.css`: styles της εφαρμογής.
- `public/assets/js/question-bank.v2.js`: βάση βιβλικών ερωτήσεων.
- `public/assets/js/app-helpers.v1.js`: ήχος, confetti και κοινά browser helpers.
- `public/assets/js/app/`: controller χωρισμένος σε modules ανά λειτουργία.
- `public/assets/js/firebase-bridge*.js`: Firebase browser bridge.
- `public/assets/js/pwa.v1.js`, `public/sw.js`, `public/manifest.webmanifest`: εγκατάσταση και offline λειτουργία PWA.
- `api/` και `server/`: Vercel API routes και server-side λειτουργίες.

Για αναλυτικό χάρτη των modules, δες το [ARCHITECTURE-GR.md](./ARCHITECTURE-GR.md).

## Modules εφαρμογής

| Αρχείο | Ευθύνη |
|---|---|
| `app/core.v2.js` | Κατάσταση, αποθήκευση, εκκίνηση και κοινά UI methods |
| `app/home.v2.js` | Αρχική σελίδα, καθημερινή πρόκληση, επιτεύγματα |
| `app/setup.v2.js` | Ρυθμίσεις παιχνιδιού, κατηγορίες, τοπικοί παίκτες |
| `app/study.v2.js` | Προσωπική μελέτη και ιστορικό |
| `app/gameplay.v2.js` | Ερωτήσεις, χρονόμετρο, απαντήσεις, σκορ και feedback |
| `app/multiplayer.v2.js` | Online δωμάτια και συγχρονισμός παικτών |
| `app/leaderboard.v2.js` | Παγκόσμια κατάταξη |
| `app/community.v2.js` | Προτάσεις, αναφορές και διαχείριση ερωτήσεων |
| `app/audio-quiz-data.v1.js`, `app/audio-quiz.v1.js` | Δεδομένα, αναπαραγωγή, προσωπική βαθμολογία και online ηχητικό mini-round |
| `app/bootstrap.v2.js` | Δημιουργία του `window.app` αφού φορτωθούν τα modules |

Τα παραπάνω είναι classic scripts με `defer`, σε καθορισμένη σειρά. Τα feature files επεκτείνουν το `BibleQuizApp.prototype`. Το `bootstrap.v2.js` εκτελείται τελευταίο.

## Γιατί το HTML παραμένει στο index.html

Το `index.html` κρατά τη δομή της σελίδας, το βασικό περιεχόμενο και τα SEO metadata ώστε το κύριο περιεχόμενο να υπάρχει από την αρχική φόρτωση. Δεν περιέχει πλέον τον controller της εφαρμογής ή τη βάση ερωτήσεων. Η λογική βρίσκεται σε εξωτερικά αρχεία JavaScript και το CSS σε εξωτερικό αρχείο.

## Βελτιώσεις φόρτωσης

1. Το Tailwind CDN runtime έχει αφαιρεθεί· τα styles εξυπηρετούνται από το εξωτερικό `app.v2.css`.
2. Η βάση ερωτήσεων και η επιχειρησιακή λογική φορτώνονται από ξεχωριστά αρχεία με `defer`.
3. Τα versioned CSS/JS/εικονίδια εξυπηρετούνται με cache headers από το Vercel.
4. Το Service Worker χρησιμοποιεί νέο cache name (`bible-quiz-shell-v11`) και προφορτώνει όλα τα νέα app modules.
5. Το `/api/*` παραλείπεται από την cache, ώστε online δωμάτια, leaderboard και προσωπική μελέτη να μην αποθηκεύονται ως στατικά δεδομένα.

Ο διαχωρισμός βελτιώνει κυρίως τη συντήρηση και επιτρέπει στο browser να αποθηκεύει κάθε module ξεχωριστά. Δεν σημαίνει ότι τα modules φορτώνονται τεμπέλικα: όλα τα βασικά modules φορτώνονται στην αρχική επίσκεψη.

## SEO και δημόσια διεύθυνση

Περιλαμβάνονται title/description, canonical URL, robots directives, Open Graph, Twitter Cards, JSON-LD `WebApplication`, `robots.txt`, `sitemap.xml` και social share image.

Το canonical URL και τα σχετικά metadata δείχνουν στο σταθερό project URL:
`https://bible-quiz-vercel.vercel.app/`

Αν συνδεθεί διαφορετικό δικό σου domain, πρέπει να ενημερωθούν μαζί το `public/index.html`, `public/robots.txt` και `public/sitemap.xml`.

## PWA και offline

- Το manifest έχει όνομα, `start_url`, `scope`, `display`, theme/background colors και εικονίδια.
- Το service worker κάνει precache το app shell και αποθηκεύει εικόνες όταν χρησιμοποιηθούν.
- Η αρχική HTML σελίδα φορτώνει network-first και χρησιμοποιεί cached έκδοση όταν δεν υπάρχει σύνδεση.
- Όλα τα `/api/*` εξαιρούνται από την cache.
- Το app shell και οι αποθηκευμένες ερωτήσεις μπορούν να ανοίξουν offline. Multiplayer, leaderboard και συγχρονισμός Firebase χρειάζονται Internet.

## Τοπικοί έλεγχοι

Απαιτείται Node.js 20+.

```bash
npm install
npm run check
npm run dev
```

Το `npm run check` εκτελεί `node --check` σε όλα τα JavaScript αρχεία, μαζί με κάθε app module και το service worker.

## Ρύθμιση Vercel

- Framework Preset: `Other`
- Root Directory: `./`
- Output Directory: `public`
- Build Command: κενό
- Install Command: `npm install`
- Διατήρησε τα υπάρχοντα Environment Variables Firebase (`FIREBASE_SERVICE_ACCOUNT` και `QUIZ_ADMIN_UID`, εφόσον χρησιμοποιείται).

Το `vercel.json` διατηρεί τα υπάρχοντα API routes και εφαρμόζει cache headers για στατικά assets, HTML και Service Worker.

## Ασφάλεια και υπάρχουσα λειτουργία

Η αναδιοργάνωση δεν τροποποιεί Firebase rules, authentication ή server-side handlers. Δεν αλλάζει τη βαθμολόγηση, το περιεχόμενο των ερωτήσεων ή τις υπάρχουσες ροές multiplayer και προσωπικής μελέτης.

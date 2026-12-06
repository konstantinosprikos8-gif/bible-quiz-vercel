# Βιβλικό Κουίζ — modular frontend, SEO και PWA

Αρχική αναβάθμιση PWA, ενσωματωμένη πλέον στη νεότερη έκδοση 1.3.0. Η αναβάθμιση διατηρεί τον υπάρχοντα κορμό του παιχνιδιού, τα Vercel API routes και το Firebase project. Δεν απαιτείται framework migration ή νέο build tool.

## Νέα οργάνωση αρχείων

- `public/index.html`: μικρότερο HTML shell με metadata, προσβάσιμη κύρια επικεφαλίδα και συνδέσεις στα assets.
- `public/assets/css/app.v2.css`: τα υπάρχοντα styles σε εξωτερικό, cacheable CSS.
- `public/assets/js/question-bank.v2.js`: δημιουργία/δεδομένα βιβλικών ερωτήσεων.
- `public/assets/js/app-helpers.v1.js`: ηχητικά εφέ, confetti και κοινόχρηστες browser helpers.
- `public/assets/js/app/`: κύρια κλάση εφαρμογής και αλληλεπιδράσεις.
- `public/assets/js/firebase-bridge.v1.js`: Firebase browser bridge.
- `public/assets/js/pwa.v1.js`: κουμπί εγκατάστασης και εγγραφή Service Worker.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icons/`: PWA manifest, offline shell και εικονίδια.
- `public/robots.txt`, `public/sitemap.xml`, metadata και JSON-LD: βασικό SEO και κοινωνική κοινοποίηση.

Τα `question-bank.v2.js`, `app-helpers.v1.js` και `app/*.v2.js` φορτώνονται ως classic scripts με `defer`, με την ίδια σειρά, ώστε οι υπάρχουσες global bindings να παραμείνουν συμβατές.

## Βελτιώσεις ταχύτητας

1. Το Tailwind CDN runtime αφαιρέθηκε επειδή το CSS utility output ήταν ήδη ενσωματωμένο στο HTML. Παραμένουν τα ήδη χρησιμοποιούμενα classes χωρίς runtime compilation.
2. CSS και JavaScript μεταφέρθηκαν σε εξωτερικά αρχεία που αποθηκεύονται στην cache.
3. Τα μεγάλα JS φορτώνονται με `defer` και η σειρά εκτέλεσης διατηρείται.
4. Τα CSS/JS, icons και social image έχουν versioned filenames και πολιτική immutable cache στο Vercel. Όταν αλλάξει περιεχόμενο σε αυτά τα αρχεία σε μελλοντική έκδοση, αύξησε το suffix `v1` σε `v2` και ενημέρωσε το HTML, το manifest και το `sw.js`.
5. Το HTML και το Service Worker επανεπικυρώνονται ώστε να μη μένουν παλιές εκδόσεις μετά από deployment.

## SEO

Περιλαμβάνονται title/description, canonical URL, robots directives, Open Graph, Twitter card, JSON-LD `WebApplication`, `robots.txt`, `sitemap.xml` και social share image.

**Σημαντικό:** το canonical URL, το `og:url`, το JSON-LD, το sitemap και το robots.txt χρησιμοποιούν το URL που έχει δοθεί ως σημερινό public deployment:
`https://bible-quiz-vercel.vercel.app/`
Αν το Vercel project διαθέτει σταθερό production alias ή αν συνδεθεί δικό σου domain, αντικατάστησε το URL σε `public/index.html`, `public/robots.txt` και `public/sitemap.xml` με το οριστικό domain πριν από τη δημοσίευση.

## PWA και offline συμπεριφορά

- Το manifest έχει `name`, `short_name`, `start_url`, `scope`, `display`, theme/background colors και εικονίδια 192/512 px.
- Το service worker κάνει precache το app shell και cache εικόνες όταν χρησιμοποιηθούν.
- Η αρχική HTML σελίδα φορτώνει από network-first και πέφτει στην cached έκδοση όταν δεν υπάρχει σύνδεση.
- Τα `/api/*` **δεν αποθηκεύονται ποτέ**. Έτσι δεν μπαίνουν σε cache online δωμάτια, leaderboard ή προσωπικά δεδομένα μελέτης.
- Η εφαρμογή μπορεί να ανοίξει offline με cached αρχεία και ερωτήσεις. Λειτουργίες που χρειάζονται Firebase ή server API, όπως online multiplayer, leaderboard και συγχρονισμός προσωπικής μελέτης, εξακολουθούν να απαιτούν internet.
- Σε Chrome/Edge εμφανίζεται native εγκατάσταση όταν πληρούνται οι προϋποθέσεις του browser. Σε iPhone/iPad το κουμπί εμφανίζει οδηγίες για Safari → Κοινή χρήση → Προσθήκη στην οθόνη Αφετηρίας.

## Τοπικός έλεγχος

Απαιτείται Node.js 20+.

```bash
npm install
npm run check
npm run dev
```

Άνοιξε το local URL από το `vercel dev`. Το Service Worker λειτουργεί σε HTTPS ή localhost.

## Ρύθμιση Vercel

- Framework Preset: `Other`
- Root Directory: `./`
- Output Directory: `public`
- Build Command: κενό (δεν υπάρχει bundler)
- Install Command: `npm install`
- Διατήρησε τα υπάρχοντα Environment Variables Firebase (`FIREBASE_SERVICE_ACCOUNT`, και `QUIZ_ADMIN_UID` εάν χρησιμοποιείται).

Το `vercel.json` προσθέτει μόνο cache headers για στατικά assets, manifest, HTML και Service Worker. Τα υπάρχοντα `api/`, `server/`, Firebase config και Firestore rules διατηρούνται.

## Έλεγχος πριν το deployment

1. `npm run check` περνάει χωρίς syntax errors.
2. Το `/manifest.webmanifest` ανοίγει και δείχνει τα σωστά icons.
3. Το `/sw.js` εγγράφεται χωρίς σφάλμα στο DevTools → Application → Service Workers.
4. Στο DevTools → Application → Manifest εμφανίζονται σωστά όνομα, icons και display mode.
5. Μετά το πρώτο online load, δοκίμασε reload σε Offline mode: το app shell πρέπει να ανοίξει.
6. Επιβεβαίωσε ότι `/api/room`, `/api/leaderboard` και `/api/study` εξακολουθούν να κάνουν κανονικά network requests και δεν επιστρέφουν cached data.
7. Δοκίμασε ατομικό παιχνίδι, καθημερινή πρόκληση, προσωπική μελέτη και Online Δωμάτιο σε δύο browsers.
8. Έλεγξε το canonical URL: πρέπει να δείχνει στο σταθερό production domain, όχι σε preview deployment.

## Ασφάλεια και υπάρχουσα λειτουργία

Δεν τροποποιήθηκαν Firebase rules ή server-side handlers. Το service worker παραλείπει ρητά όλα τα `/api/*` requests και δεν κάνει cache requests με άλλη μέθοδο από GET. Η αναβάθμιση δεν πιστοποιεί από μόνη της τη βαθμολογία του πελάτη ούτε αλλάζει το authentication model· αυτά παραμένουν ξεχωριστό επόμενο τεχνικό στάδιο.

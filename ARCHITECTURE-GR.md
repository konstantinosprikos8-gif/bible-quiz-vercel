# Οργάνωση κώδικα — Βιβλικό Κουίζ

Η παρούσα έκδοση 1.6.0 διατηρεί τη modular αρχιτεκτονική, τις 2.091 ερωτήσεις και το υπάρχον multiplayer, και προσθέτει διαδραστικό AI βοηθό στην προσωπική μελέτη.

## Δομή

```text
public/
├── index.html                    # Δομή σελίδας, περιεχόμενο και SEO metadata
├── manifest.webmanifest          # Ρυθμίσεις PWA
├── sw.js                         # Offline cache / service worker
├── assets/
│   ├── css/
│   │   └── app.v4.css            # Στυλ εφαρμογής
│   └── js/
│       ├── question-bank.v2.js   # Βάση βιβλικών ερωτήσεων
│       ├── app-helpers.v1.js    # Ήχος, confetti και κοινά βοηθητικά
│       ├── firebase-bridge*.js  # Σύνδεση Firebase / real-time bridge
│       └── app/
│           ├── core.v2.js        # Κατάσταση, αποθήκευση, εκκίνηση, κοινά UI
│           ├── home.v2.js        # Αρχική σελίδα, daily challenge, επιτεύγματα
│           ├── setup.v2.js       # Ρυθμίσεις παιχνιδιού, κατηγορίες, τοπικοί παίκτες
│           ├── study.v2.js       # Προσωπική μελέτη και ιστορικό απαντήσεων
│           ├── study-ai.v1.js    # Διαδραστικός AI βοηθός με προσαρμογή στις απαντήσεις
│           ├── gameplay.v2.js    # Ερωτήσεις, χρονόμετρο, απαντήσεις, σκορ
│           ├── multiplayer.v2.js # Online δωμάτια και συγχρονισμός παικτών
│           ├── leaderboard.v2.js # Παγκόσμια κατάταξη
│           ├── community.v2.js   # Προτάσεις, αναφορές και διαχείριση ερωτήσεων
│           └── bootstrap.v2.js   # Δημιουργία της εφαρμογής μετά τη φόρτωση όλων
├── images/                       # Εικονογραφήσεις ερωτήσεων
├── icons/                        # Εικονίδια PWA
└── social/                       # Εικόνα κοινοποίησης

api/                              # Vercel API route wrappers
server/                           # Server-side λειτουργίες
```

## Γιατί το `index.html` παραμένει

Το `index.html` κρατά τη σημασιολογική δομή της σελίδας, τα βασικά στοιχεία του περιεχομένου και τα SEO metadata. Δεν περιέχει πλέον τον controller της εφαρμογής ή τη βάση ερωτήσεων. Η μεταφορά των αρχικών HTML στοιχείων σε δυναμικά fragments θα καθυστερούσε την εμφάνιση των οθονών και θα μπορούσε να μειώσει την ορατότητα του περιεχομένου σε crawlers, γι' αυτό το στατικό HTML shell παραμένει εκεί.

## Σειρά φόρτωσης

Τα αρχεία `app/*.v2.js` φορτώνονται ως classic deferred scripts με καθορισμένη σειρά. Τα feature files επεκτείνουν το `BibleQuizApp.prototype`. Το `bootstrap.v2.js` δημιουργεί το `window.app` μόνο αφού έχουν δηλωθεί όλα τα methods.

## Έλεγχοι

Τρέξε `npm run check` για έλεγχο σύνταξης όλων των JavaScript αρχείων, συμπεριλαμβανομένων των modules της εφαρμογής και του service worker.

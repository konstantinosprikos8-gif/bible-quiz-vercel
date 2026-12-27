# Bible Quiz 1.8.0

Ελληνικό βιβλικό κουίζ γνώσεων με solo, τοπικό και online multiplayer, επιβίωση, ηχητικό mini-round, leaderboard και AI προσωπική μελέτη.

## Νέα σε 1.8.0
- AI σχόλιο στο τέλος κάθε αγώνα για κάθε παίκτη/ομάδα, προσαρμοσμένο στα σωστά και έως τρία πρόσφατα λάθη.
- Online answer summary ανά παίκτη για να είναι εξατομικευμένα και τα σχόλια όλων των συμμετεχόντων.
- AI προτάσεις για επανάληψη συγκεκριμένων βιβλικών παραπομπών, με εστίαση και λόγο μελέτης. Η AI δεν πρέπει να επινοεί παραπομπές ή άρθρα.
- Έλεγχος ρυθμίσεων AI και βελτιωμένα μηνύματα σφάλματος για Firebase/NVIDIA.
- 50:50 με καλύτερη συμπεριφορά σε μικρές οθόνες και κατάσταση φόρτωσης.
- Κουμπί ηχητικού γύρου στην οθόνη παιχνιδιού και πέντε συνεχόμενες ερωτήσεις.
- Επαλήθευση τεσσάρων μοναδικών επιλογών σε καθεμία από τις 14 ηχητικές ερωτήσεις.

## Τεχνολογία
- Frontend: HTML/CSS/JavaScript modules, PWA και Firebase client SDK.
- Backend: Vercel functions, Firebase Admin και NVIDIA NIM Chat Completions.
- Προεπιλεγμένο μοντέλο: `nvidia/nemotron-3.5-lightning-30b-a3b`.

## Απόρρητο και ρυθμίσεις
- Το NVIDIA API key και το Firebase Admin service-account JSON είναι server-side secrets. Μην τα ενσωματώσεις στο frontend ή στο GitHub.
- Για Preview απαιτούνται `NVIDIA_API_KEY`, `NVIDIA_MODEL` και `FIREBASE_SERVICE_ACCOUNT`.
- Η μεταβλητή `NVIDIA_API_PRODUCTION_ACCESS` πρέπει να μείνει εκτός/false χωρίς ξεχωριστό production entitlement.
- Τα AI σχόλια χρησιμοποιούν ψευδώνυμα, σκορ και έως τρία πρόσφατα λάθη· προτίμησε ψευδώνυμα.
- Η AI λειτουργία είναι ανεξάρτητη και δεν είναι επίσημη υπηρεσία του jw.org.

## Έλεγχοι
Εκτέλεσε `npm run check`. Οι τοπικοί έλεγχοι καλύπτουν τις ερωτήσεις, ήχο, 50:50, multiplayer, Survival και AI. Η τελική επιβεβαίωση της υπηρεσίας NVIDIA και της σύνδεσης μεταξύ συσκευών απαιτεί πραγματικό Vercel Preview και Firebase.

Για οδηγίες εγκατάστασης, δες `START-HERE-Bible-Quiz-1.8.0-GR.md`.

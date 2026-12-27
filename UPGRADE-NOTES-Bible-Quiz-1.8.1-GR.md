# Σημειώσεις αναβάθμισης — Bible Quiz 1.8.1

Η 1.8.1 είναι διορθωτική έκδοση πάνω στην 1.8.0. Διατηρεί τις προηγούμενες λειτουργίες και στοχεύει στα προβλήματα που αναφέρθηκαν στη δοκιμή Preview.

## 1. NVIDIA Nemotron / AI

- Το αίτημα Chat Completions στέλνει `chat_template_kwargs: { enable_thinking: false }`, ώστε να χρησιμοποιείται το διαθέσιμο όριο tokens για το τελικό κείμενο και όχι για εσωτερική συλλογιστική.
- Προστέθηκε υποστήριξη του NVIDIA hosted inference flow όπου η αρχική κλήση μπορεί να επιστρέψει HTTP 202 και `requestId`. Ο server κάνει GET στο `/v1/status/{requestId}` έως ότου επιστρέψει HTTP 200 με την τελική απόκριση ή λήξει το διαθέσιμο χρονικό όριο.
- Η ανάγνωση της τελικής απάντησης υποστηρίζει συμβολοσειρά και content parts. Σε κενή απάντηση καταγράφονται μόνο μη ευαίσθητα διαγνωστικά στοιχεία, όπως finish reason, model και request id — ποτέ το API key.
- Παραμένουν οι έλεγχοι Firebase authentication, rate limiting, server-only NVIDIA key και 30-second Vercel function limit.

Η NVIDIA τεκμηριώνει ότι το endpoint `/v1/chat/completions` μπορεί να επιστρέψει HTTP 202 ενώ η εκτέλεση εκκρεμεί και ότι το τελικό αποτέλεσμα ανακτάται με `GET /v1/status/{requestId}`. Το 200 σημαίνει ολοκλήρωση, το 202 εκκρεμότητα, ενώ 422/500 σημαίνουν αποτυχία. Βλ. [NVIDIA status polling API](https://docs.api.nvidia.com/nim/reference/moonshotai-kimi-k2-5-statuspolling).

## 2. Βαθμολόγηση ηχητικού mini-round

- Κάθε σωστή απάντηση στο ενσωματωμένο πενταπλό ηχητικό διάλειμμα δίνει 50 πόντους.
- Ο αυτόνομος ηχητικός γύρος παραμένει στους 10 πόντους ανά σωστή απάντηση.
- Ο client ενημερώνει το σκορ του παίκτη και το στέλνει στο αντίστοιχο online event, όπου ο server αποθηκεύει την ενημέρωση.

## 3. Τελικά αποτελέσματα

- Οι ηχητικές ερωτήσεις που απαντήθηκαν προσμετρώνται στον αριθμό ερωτήσεων και στην ακρίβεια.
- Σε αποτυχία επιβεβαίωσης του `FINISH_GAME`, ο host βλέπει ξεκάθαρο μήνυμα και κουμπί επανάληψης.

## 4. Cache / έκδοση

- Η εφαρμογή σερβίρει τα ενημερωμένα modules με URL version `1.8.1`.
- Το service-worker shell cache είναι `bible-quiz-shell-v28` ώστε να αποφευχθεί η χρήση παλιού app shell.

## 5. Έλεγχοι

`npm run check` περνά, με στατικούς ελέγχους όλων των JavaScript modules, μεταφράσεων 2.091 ερωτήσεων, 14 ηχητικών MP3, online audio, Survival, 50:50, AI, NVIDIA 202 polling (προσομοιωμένο), audio scoring και online finish recovery.

Δεν έχει πραγματοποιηθεί πραγματική live κλήση NVIDIA με το API key του χρήστη ή έλεγχος δύο φυσικών συσκευών στο Firebase. Αυτά απαιτούν δοκιμή από το δικό του Preview deployment.

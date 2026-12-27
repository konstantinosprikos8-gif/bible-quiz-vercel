# Σημειώσεις αναβάθμισης — Bible Quiz 1.8.2

- Διατηρούνται όλες οι λειτουργίες των εκδόσεων 1.7.0, 1.7.1, 1.8.0 και 1.8.1.
- Διορθώθηκε η ανάκτηση του request ID σε NVIDIA HTTP 202: πλέον διαβάζεται και από το `NVCF-REQID` response header, ακόμη και όταν το σώμα JSON της απάντησης είναι κενό.
- Το status polling συνεχίζει να χρησιμοποιεί το επίσημο `GET /v1/status/{requestId}` endpoint.
- Το test προσομοιώνει τη ρεαλιστική συμπεριφορά NVIDIA: HTTP 202 με κενό `{}` body και `NVCF-REQID` header, ενδιάμεσο 202 και τελική 200 chat completion.
- Ενημερώθηκαν τα cache-busting version strings σε 1.8.2.

Οι αυτοματοποιημένοι έλεγχοι δεν υποκαθιστούν πραγματική δοκιμή με το ιδιωτικό NVIDIA API key και το Vercel Preview.

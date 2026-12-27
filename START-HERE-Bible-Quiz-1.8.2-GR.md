# Ξεκίνα εδώ — Bible Quiz 1.8.2

Η 1.8.2 περιλαμβάνει τις λειτουργίες των 1.8.0 και 1.8.1 και διορθώνει την ανάκτηση ασύγχρονων απαντήσεων NVIDIA.

## Εγκατάσταση
1. Αποσυμπίεσε το ZIP.
2. Αντέγραψε τα περιεχόμενα στον υπάρχοντα φάκελο `bible-quiz-vercel`.
3. Διατήρησε τον κρυφό φάκελο `.git` και τα τοπικά μυστικά αρχεία (`.env.local`).
4. Στο GitHub Desktop κάνε Commit τις αλλαγές και μετά Publish Branch ή Push origin.
5. Περίμενε να ολοκληρωθεί το Preview deployment στο Vercel.

## Έλεγχος AI στο Preview
Άνοιξε τη διεύθυνση Preview με κατάληξη `/api/ai-study`. Η απάντηση κατάστασης πρέπει να δείχνει `nvidiaApiKeyConfigured: true` και `firebaseAdminConfigured: true`. Μετά δοκίμασε μια σύντομη ερώτηση στην Προσωπική Μελέτη.

Οι μεταβλητές `NVIDIA_API_KEY`, `NVIDIA_MODEL` και `FIREBASE_SERVICE_ACCOUNT` πρέπει να είναι διαθέσιμες στο περιβάλλον Preview. Μην κοινοποιήσεις τις τιμές τους και μην τις ανεβάσεις στο GitHub.

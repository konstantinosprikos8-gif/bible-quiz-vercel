/*
 * Βιβλικό Κουίζ — ηχητικός γύρος «Ποιος είμαι; / Ποια είμαι; / Ποιοι είμαστε;»
 * Τα ηχητικά αρχεία βρίσκονται στον φάκελο assets/audio-who/.
 * Τα options ανακατεύονται με getShuffledOptions().
 */
export const audioQuizQuestions = [
  { id: 34, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-34.mp3', answer: 'Αδωνισεδέκ', options: ['Αδωνισεδέκ', 'Μελχισεδέκ', 'Αδωνί-Βεζέκ', 'Αβιμέλεχ'] },
  { id: 32, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-32.mp3', answer: 'Δανιήλ', options: ['Δανιήλ', 'Ιεζεκιήλ', 'Έσδρας', 'Νεεμίας'] },
  { id: 27, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-27.mp3', answer: 'Νώε', options: ['Νώε', 'Λωτ', 'Ενώχ', 'Αβραάμ'] },
  { id: 22, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-22.mp3', answer: 'Ο Πέτρος', options: ['Ο Πέτρος', 'Ο Ανδρέας', 'Ο Ιάκωβος', 'Ο Ιωάννης'] },
  { id: 21, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-21.mp3', answer: 'Ο Σατανάς', options: ['Ο Σατανάς', 'Ο Φαραώ', 'Ο Αμάν', 'Ο Ιούδας ο Ισκαριώτης'] },
  { id: 17, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-17.mp3', answer: 'Ο Ιησούς', options: ['Ο Ιησούς', 'Ο Μωυσής', 'Ο Ηλίας', 'Ο Ιωάννης ο Βαφτιστής'] },
  { id: 11, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-11.mp3', answer: 'Ο Ιεσσαί', options: ['Ο Ιεσσαί', 'Ο Δαβίδ', 'Ο Σαούλ', 'Ο Ιωνάθαν'] },
  { id: 2, title: 'Ποιος είμαι;', audio: '/assets/audio-who/who-am-i-2.mp3', answer: 'Ο Ιηού', options: ['Ο Ιηού', 'Ο Αχαάβ', 'Ο Ιωράμ', 'Ο Ιωάς'] },
  { id: 15, title: 'Ποιοι είμαστε;', audio: '/assets/audio-who/who-are-we-15.mp3', answer: 'Οι Γαβαωνίτες', options: ['Οι Γαβαωνίτες', 'Οι Ιεβουσαίοι', 'Οι Αμορραίοι', 'Οι Ευαίοι'] },
  { id: 13, title: 'Ποιοι είμαστε;', audio: '/assets/audio-who/who-are-we-13.mp3', answer: 'Οι Φαρισαίοι', options: ['Οι Φαρισαίοι', 'Οι Σαδδουκαίοι', 'Οι γραμματείς', 'Οι Ηρωδιανοί'] },
  { id: 8, title: 'Ποιοι είμαστε;', audio: '/assets/audio-who/who-are-we-8.mp3', answer: 'Οι τρεις παίδες', options: ['Οι τρεις παίδες', 'Οι δώδεκα απόστολοι', 'Ο Ιησούς του Ναυή και ο Χάλεβ', 'Οι γιοι του Νώε'] },
  { id: 35, title: 'Ποια είμαι;', audio: '/assets/audio-who/who-am-i-f-35.mp3', answer: 'Η γυναίκα του Ιώβ', options: ['Η γυναίκα του Ιώβ', 'Η Σάρρα', 'Η Ρεβέκκα', 'Η Ραχήλ'] },
  { id: 25, title: 'Ποια είμαι;', audio: '/assets/audio-who/who-am-i-f-25.mp3', answer: 'Η γυναίκα του Πετεφρή', options: ['Η γυναίκα του Πετεφρή', 'Η Δαλιδά', 'Η Ιεζάβελ', 'Η Γοθολία'] },
  { id: 5, title: 'Ποια είμαι;', audio: '/assets/audio-who/who-am-i-f-5.mp3', answer: 'Η γυναίκα με τη ροή αίματος', options: ['Η γυναίκα με τη ροή αίματος', 'Η κόρη του Ιαείρου', 'Η Σαμαρείτισσα', 'Η Μαρία η Μαγδαληνή'] },
];

// Επιστρέφει τις τέσσερις επιλογές σε τυχαία σειρά και τον δείκτη της σωστής.
export function getShuffledOptions(question, random = Math.random) {
  const options = question.options.map((label) => ({ label, correct: label === question.answer }));
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    options: options.map((item) => item.label),
    correctIndex: options.findIndex((item) => item.correct),
  };
}

// Χρησιμοποίησέ το όταν το audio element έχει φορτωθεί. Ο χρόνος απάντησης
// ξεκινά μόνο όταν τελειώσει το ηχητικό, όχι κατά τη διάρκειά του.
export function startTimerAfterAudio(audioElement, startTimer) {
  if (!audioElement || typeof startTimer !== 'function') {
    throw new TypeError('Χρειάζεται audio element και συνάρτηση startTimer.');
  }
  const onEnded = () => {
    audioElement.removeEventListener('ended', onEnded);
    startTimer();
  };
  audioElement.addEventListener('ended', onEnded, { once: true });
  return () => audioElement.removeEventListener('ended', onEnded);
}

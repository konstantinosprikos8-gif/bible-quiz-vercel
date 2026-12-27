import content from '../shared/special-game-content.json' with { type: 'json' };
export const MYSTERY_CASES = content.mysteryCases;
export const PALERMO_ROLES = {
  disciple: { title: 'Μαθητής του Ιησού', team: 'good', description: 'Είσαι πολίτης. Συζήτησε, παρατήρησε και ψήφισε με προσοχή.', reference: 'Πράξεις 2:42' },
  luke: { title: 'Λουκάς — Γιατρός', team: 'good', ability: 'protect', description: 'Κάθε νύχτα μπορείς να προστατεύσεις έναν ζωντανό παίκτη από την επίθεση.', reference: 'Κολοσσαείς 4:14' },
  paul: { title: 'Παύλος — Ερευνητής', team: 'good', ability: 'investigate', description: 'Κάθε νύχτα ελέγχεις έναν παίκτη. Το παιχνίδι σου δίνει ιδιωτικό στοιχείο για την ομάδα του.', reference: 'Πράξεις 23:6-9' },
  cain: { title: 'Κάιν — Φανερός δολοφόνος', team: 'evil', ability: 'kill', investigatorResult: 'evil', description: 'Συνεργάζεσαι κρυφά με τον Αχαάβ. Κάθε νύχτα συμμετέχεις στην επιλογή στόχου.', reference: 'Γένεση 4:8-10' },
  ahab: { title: 'Αχαάβ — Κρυφός δολοφόνος', team: 'evil', ability: 'kill', investigatorResult: 'hidden', description: 'Συνεργάζεσαι με τον Κάιν. Η ταυτότητά σου δεν αποκαλύπτεται εύκολα στον ερευνητή.', reference: '1 Βασιλέων 21:1-16' },
  delilah: { title: 'Δαλιδά — Ρουφιάνα', team: 'evil', description: 'Γνωρίζεις τον Κάιν και τον Αχαάβ. Στην ημέρα προσπάθησε να τους προστατεύσεις αποπροσανατολίζοντας τους άλλους.', reference: 'Κριτές 16:4-21' },
  judas: { title: 'Ιούδας Ισκαριώτης — Προδότης', team: 'good', ability: 'defect', description: 'Ξεκινάς με τους καλούς. Μία φορά κατά τη διάρκεια οποιασδήποτε ημέρας μπορείς να αλλάξεις ομάδα και να μάθεις τους δύο δολοφόνους.', reference: 'Ματθαίος 26:14-16' },
  aquila: { title: 'Ακύλας — Συνδεδεμένο ζευγάρι', team: 'good', partner: 'priscilla', description: 'Γνωρίζεις την Πρίσκιλλα. Αν ένας από τους δύο απομακρυνθεί, αποχωρεί και ο άλλος.', reference: 'Πράξεις 18:2-3' },
  priscilla: { title: 'Πρίσκιλλα — Συνδεδεμένο ζευγάρι', team: 'good', partner: 'aquila', description: 'Γνωρίζεις τον Ακύλα. Αν ένας από τους δύο απομακρυνθεί, αποχωρεί και ο άλλος.', reference: 'Πράξεις 18:2-3' },
  david: { title: 'Δαβίδ — Πιστός φίλος', team: 'good', partner: 'jonathan', description: 'Γνωρίζεις τον Ιωνάθαν. Η φιλία σας είναι ένα ιδιωτικό στοιχείο εμπιστοσύνης.', reference: '1 Σαμουήλ 18:1-4' },
  jonathan: { title: 'Ιωνάθαν — Πιστός φίλος', team: 'good', partner: 'david', description: 'Γνωρίζεις τον Δαβίδ. Η φιλία σας είναι ένα ιδιωτικό στοιχείο εμπιστοσύνης.', reference: '1 Σαμουήλ 18:1-4' },
  jezebel: { title: 'Ιεζάβελ — Παραπλανήτρια', team: 'independent', ability: 'jester', description: 'Παίζεις μόνη σου. Κερδίζεις την προσωπική σου νίκη αν σε απομακρύνουν με ψηφοφορία.', reference: '1 Βασιλέων 21:5-16' }
};

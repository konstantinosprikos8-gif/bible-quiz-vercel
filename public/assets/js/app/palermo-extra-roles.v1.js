// Additional selectable roles for Biblical Palermo.
(function registerPalermoExtraRoles() {
  if (!window.BQ_SPECIAL_DATA?.roles) throw new Error('Palermo role data must load before extra roles.');
  Object.assign(window.BQ_SPECIAL_DATA.roles, {
    abigail: {
      title: 'Αβιγαία — Μεσολαβήτρια', team: 'good', ability: 'mediate', oncePerGame: true,
      image: '/images/roles/abigail.jpg', reference: '1 Σαμουήλ 25:18-35',
      description: 'Ανήκεις στους καλούς. Μία φορά μπορείς να ακυρώσεις μια ημερήσια απομάκρυνση και να ζητήσεις νέα ψηφοφορία.',
      shortDescription: 'Μία φορά ακυρώνει απομάκρυνση και προκαλεί νέα ψηφοφορία.',
      instructions: 'Μετά την ημερήσια ψηφοφορία, πριν εφαρμοστεί η απομάκρυνση, μπορείς να ακυρώσεις το αποτέλεσμα και να ξεκινήσει αμέσως νέα ψηφοφορία. Η ικανότητα χρησιμοποιείται μία φορά.',
      winCondition: 'Κερδίζεις μαζί με την ομάδα των καλών.', groupLabel: 'Ομάδα καλών'
    },
    mordecai: {
      title: 'Μαροδοχαίος — Παρατηρητής', team: 'good', ability: 'investigatePair', oncePerGame: true,
      image: '/images/roles/mordecai.jpg', reference: 'Εσθήρ 2:21-23',
      description: 'Ανήκεις στους καλούς. Μία φορά ερευνάς δύο παίκτες και μαθαίνεις αν ανήκουν στην ίδια ομάδα.',
      shortDescription: 'Μία μυστική έρευνα: συγκρίνει τις ομάδες δύο παικτών.',
      instructions: 'Μία φορά τη νύχτα επίλεξε δύο ζωντανούς παίκτες. Θα μάθεις μόνο αν είναι στην ίδια ομάδα ή σε διαφορετικές ομάδες, όχι ποια είναι η ομάδα τους.',
      winCondition: 'Κερδίζεις μαζί με την ομάδα των καλών.', groupLabel: 'Ομάδα καλών'
    },
    gehazi: {
      title: 'Γιεζής — Κλέφτης', team: 'evil', ability: 'block', oncePerGame: true,
      image: '/images/roles/gehazi.jpg', reference: '2 Βασιλέων 5:20-27',
      description: 'Ανήκεις στους κακούς και σαμποτάρεις μια νυχτερινή ενέργεια. Μία φορά μπλοκάρεις την ικανότητα ενός άλλου ειδικού ρόλου για εκείνη τη νύχτα.',
      shortDescription: 'Μία φορά μπλοκάρει τη νυχτερινή ικανότητα ενός ειδικού ρόλου.',
      instructions: 'Μία φορά τη νύχτα επίλεξε ζωντανό παίκτη με νυχτερινή ικανότητα. Η ικανότητά του δεν θα ενεργήσει εκείνη τη νύχτα. Δεν μπορείς να επιλέξεις τον εαυτό σου.',
      winCondition: 'Κερδίζεις μαζί με την ομάδα των κακών.', groupLabel: 'Ομάδα κακών'
    },
    absalom: {
      title: 'Αβεσσαλώμ — Λαοπλάνος', team: 'evil', ability: 'bonusVote', oncePerGame: true,
      image: '/images/roles/absalom.jpg', reference: '2 Σαμουήλ 15:1-6',
      description: 'Ανήκεις στους κακούς. Μία φορά προσθέτεις μία επιπλέον ψήφο σε παίκτη της επιλογής σου.',
      shortDescription: 'Μία φορά προσθέτει επιπλέον ψήφο σε στόχο που επιλέγει.',
      instructions: 'Κατά τη διάρκεια μιας ημερήσιας ψηφοφορίας, επίλεξε έναν ζωντανό παίκτη. Η ψήφος σου προσμετράται μία φορά επιπλέον στον συγκεκριμένο στόχο.',
      winCondition: 'Κερδίζεις μαζί με την ομάδα των κακών.', groupLabel: 'Ομάδα κακών'
    },
    joseph: {
      title: 'Ιωσήφ — Ερμηνευτής Ονείρων', team: 'independent', ability: 'dream', oncePerGame: true,
      image: '/images/roles/joseph-dream.jpg', reference: 'Γένεση 41:14-36',
      description: 'Είσαι ουδέτερος ειδικός. Μία φορά λαμβάνεις ένα κρυπτογραφημένο στοιχείο για την κατάσταση του παιχνιδιού και επιλέγεις ποια πλευρά θα βοηθήσεις.',
      shortDescription: 'Μία φορά διαβάζει κρυπτογραφημένο στοιχείο και διαλέγει πλευρά.',
      instructions: 'Μία φορά τη νύχτα επίλεξε αν θα βοηθήσεις τους καλούς ή τους κακούς. Θα λάβεις ένα συμβολικό στοιχείο για το πόσοι δολοφόνοι παραμένουν στο παιχνίδι. Από εκείνη τη στιγμή κερδίζεις μαζί με την πλευρά που επέλεξες.',
      winCondition: 'Κερδίζεις μαζί με την πλευρά που επιλέγεις όταν ενεργοποιήσεις την ικανότητά σου.', groupLabel: 'Ανεξάρτητος ρόλος'
    }
  });
})();

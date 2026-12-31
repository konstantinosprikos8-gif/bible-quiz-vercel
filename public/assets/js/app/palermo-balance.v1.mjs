// Bible Quiz — Γενικός Αναλυτής Ισορροπίας Ρόλων για το Βιβλικό Παλέρμο.
// Μονό αρχείο λογικής που χρησιμοποιείται από τον browser (window.PalermoRoleBalance)
// και από τον server (ESM import). Δεν αλλάζει κανέναν κανόνα παιχνιδιού·
// απλώς περιγράφει και αξιολογεί συνθέσεις ρόλων πριν ξεκινήσει η παρτίδα.

const MIN_PLAYERS = 6;
const MAX_PLAYERS = 16;
const BASE_ROLE_IDS = ['cain', 'ahab'];
const PAIR_EXPANSIONS = { aquila: ['aquila', 'priscilla'], david: ['david', 'jonathan'] };
const PAIR_REQUIRED = [['aquila', 'priscilla'], ['david', 'jonathan']];
const SELECTABLE_UNITS = ['luke', 'paul', 'delilah', 'judas', 'abigail', 'mordecai', 'gehazi', 'absalom', 'joseph', 'aquila', 'david', 'jezebel'];
const UNIT_TO_FLAT = { priscilla: 'aquila', jonathan: 'david' };
const LOVERS = ['aquila', 'priscilla'];
const LANDSLIDE_MARGIN = 8;

// Ελάχιστα κανονικά metadata ικανοτήτων/ομαδικών μηχανισμών, ανεξάρτητα από
// τον πίνακα ρόλων που περνά ο caller (BQ_SPECIAL_DATA.roles / PALERMO_ROLES).
// Αντικατοπτρίζει την υπάρχουσα λογική του παιχνιδιού· χρησιμοποιείται μόνο
// για την ανάλυση, ποτέ για την εκτέλεση του παιχνιδιού.
const CANONICAL_TEAMS = {
  disciple: 'good', luke: 'good', paul: 'good', abigail: 'good', mordecai: 'good',
  aquila: 'good', priscilla: 'good', david: 'good', jonathan: 'good', judas: 'good',
  cain: 'evil', ahab: 'evil', delilah: 'evil', gehazi: 'evil', absalom: 'evil',
  jezebel: 'independent', joseph: 'independent'
};
const ABILITIES = {
  luke: 'protect', paul: 'knowKillers', cain: 'kill', ahab: 'kill', delilah: 'knowKillers',
  judas: 'defect', aquila: 'loverLink', priscilla: 'loverLink',
  abigail: 'mediate', mordecai: 'investigatePair', gehazi: 'block', absalom: 'bonusVote',
  jezebel: 'jesterWin', joseph: 'dreamJoin', david: 'friendLink', jonathan: 'friendLink'
};
const ONCE_PER_GAME = new Set(['abigail', 'mordecai', 'gehazi', 'absalom', 'joseph']);

// Ειλικρινής κατάταξη του τι κάνει πραγματικά ο αναλυτής για κάθε ικανότητα:
//   simulated    -> η μετάβαση κατάστασης προσομοιώνεται και ο νικητής επαληθεύεται
//   evaluated    -> το μαθηματικό της αποτέλεσμα score/περιθώριο αποτιμάται
//   informational-> απλώς σημειώνεται η παρουσία της ικανότητας
const ABILITY_COVERAGE = {
  judas: 'simulated', joseph: 'simulated', jezebel: 'evaluated',
  luke: 'evaluated', gehazi: 'evaluated', aquila: 'evaluated', priscilla: 'evaluated',
  paul: 'informational', delilah: 'informational', mordecai: 'informational',
  abigail: 'informational', absalom: 'informational', david: 'informational', jonathan: 'informational',
  cain: 'evaluated', ahab: 'evaluated', disciple: 'evaluated'
};

const teamOf = (roleId, roles) => roles?.[roleId]?.team || CANONICAL_TEAMS[roleId] || 'good';

function normalizeUnits(selectedRoleIds = []) {
  const units = new Set();
  for (const raw of selectedRoleIds || []) {
    const id = UNIT_TO_FLAT[String(raw)] || String(raw);
    if (BASE_ROLE_IDS.includes(id) || id === 'disciple') continue;
    if (SELECTABLE_UNITS.includes(id)) units.add(id);
  }
  return units;
}

function expandUnits(units) {
  const flat = [...BASE_ROLE_IDS];
  for (const unit of units) flat.push(...(PAIR_EXPANSIONS[unit] || [unit]));
  return flat;
}

// stateFromCounts: οι μετρήσεις ζωτικών ομάδων όπως στον υπάρχοντα κώδικα.
// Το independent (Ιεζάβελ/Ιωσήφ πριν επιλέξει) δεν επηρεάζει τους αντίπαλους
// νικητές· η Ιεζάβελ κερδίζει μόνο αν αποβληθεί με ψηφοφορία.
function countsWinner(livingEvil, livingGood) {
  if (livingEvil === 0) return 'good';
  if (livingEvil >= livingGood) return 'evil';
  return null;
}

function buildComposition(playerCount, flatRoleIds, roles) {
  const special = [...new Set(flatRoleIds)];
  const roster = [...special];
  while (roster.length < playerCount) roster.push('disciple');
  const counts = { total: playerCount, evil: 0, good: 0, independent: 0, disciple: 0, special: special.length };
  for (const id of roster) {
    const team = teamOf(id, roles);
    if (team === 'evil') counts.evil += 1;
    else if (team === 'independent') counts.independent += 1;
    else {
      counts.good += 1;
      if (id === 'disciple') counts.disciple += 1;
    }
  }
  counts.margin = counts.good - counts.evil;
  return { roleIds: roster, specialRoleIds: special, counts };
}

function validateSelection(playerCount, selectedRoleIds, roles) {
  const errors = [];
  const count = Number(playerCount);
  if (!Number.isInteger(count) || count < MIN_PLAYERS || count > MAX_PLAYERS) {
    errors.push(`Το Βιβλικό Παλέρμο χρειάζεται ${MIN_PLAYERS}–${MAX_PLAYERS} παίκτες.`);
  }
  const selected = [...new Set((selectedRoleIds || []).map(String))];
  for (const id of selected) {
    if (id === 'disciple' || !roles?.[id] && !CANONICAL_TEAMS[id]) errors.push(`Μη έγκυρος ρόλος: ${id}.`);
  }
  if (errors.length) return { valid: false, errors };
  for (const [a, b] of PAIR_REQUIRED) {
    if (selected.includes(a) !== selected.includes(b)) errors.push('Οι ρόλοι των ζευγαριών πρέπει να επιλέγονται μαζί.');
  }
  const specialCount = BASE_ROLE_IDS.length + selected.filter(id => !BASE_ROLE_IDS.includes(id)).length;
  if (Number.isInteger(count) && specialCount > count) {
    errors.push(`Επίλεξες ${specialCount} ειδικούς ρόλους αλλά έχεις ${count} παίκτες.`);
  }
  if (Number.isInteger(count) && count >= MIN_PLAYERS && count <= MAX_PLAYERS && specialCount <= count) {
    const comp = buildComposition(count, [...BASE_ROLE_IDS, ...selected.filter(id => !BASE_ROLE_IDS.includes(id))], roles);
    if (comp.counts.evil >= comp.counts.good) errors.push('Οι κακοί είναι ισάριθμοι ή περισσότεροι από τους καλούς στην αρχή.');
  }
  return { valid: errors.length === 0, errors };
}

function hasRole(comp, id) { return comp.specialRoleIds.includes(id); }

function detectIssues(comp, roles) {
  const issues = [];
  const { counts } = comp;
  const margin = counts.margin;
  const judas = hasRole(comp, 'judas');
  const joseph = hasRole(comp, 'joseph');
  const jezebel = hasRole(comp, 'jezebel');
  const luke = hasRole(comp, 'luke');
  const gehazi = hasRole(comp, 'gehazi');
  const lovers = LOVERS.every(id => hasRole(comp, id));

  // Άμεση νίκη: Ιούδας περνά στους κακούς (μία φορά, σε φάση ημέρας).
  // Μετά την προδοσία: evil+1, good-1 → νίκη κακών αν (E+1) >= (G-1), δηλ. margin <= 2.
  if (judas && margin <= 2) {
    issues.push({
      severity: 'critical', code: 'JUDAS_DEFECT_WIN',
      title: 'Άμεση νίκη για τους κακούς μέσω Ιούδα',
      detail: `Ο Ιούδας μπορεί να προδώσει την ομάδα του μία φορά την ημέρα. Εδώ η καλή ομάδα προηγείται μόλις ${margin === 1 ? '1' : '2'} παίκτες, οπότε η προδοσία του δίνει στους κακούς τουλάχιστον ισοπαλία και νίκη αμέσως (κανόνας: κακοί ≥ καλοί).`
    });
  }
  // Άμεση νίκη: Ιωσήφ ονειρεύεται και διαλέγει ομάδα (μία φορά, τη νύχτα).
  // Αν διαλέξει "κακοί": evil+1, independent-1 → νίκη αν (E+1) >= G, δηλ. margin <= 1.
  if (joseph && margin <= 1) {
    issues.push({
      severity: 'critical', code: 'JOSEPH_DREAM_WIN',
      title: 'Άμεση νίκη για τους κακούς μέσω Ιωσήφ',
      detail: 'Ο Ιωσήφ είναι ανεξάρτητος και μπορεί μία φορά να ονειρευτεί και να περάσει σε οποιαδήποτε ομάδα. Εδώ η καλή ομάδα έχει προβάδισμα μόλις 1 παίκτη, οπότε αν περάσει στους κακούς το βράδυ, το σκορ γίνεται ισοπαλία και οι κακοί νικούν αμέσως.'
    });
  }
  if (margin <= 1) {
    issues.push({
      severity: 'critical', code: 'THIN_MARGIN',
      title: 'Ελάχιστο προβάδισμα καλών',
      detail: 'Οι καλοί είναι μπροστά μόλις κατά 1 παίκτη. Μία μόνο ευνοϊκή για τους κακούς αποβολή (νύχτα ή ψηφοφορία) ισοφαρίζει το σκορ και κερδίζουν αμέσως.'
    });
  } else if (margin === 2) {
    issues.push({
      severity: 'warning', code: 'THIN_MARGIN',
      title: 'Λεπτό προβάδισμα καλών',
      detail: 'Οι καλοί προηγούνται κατά 2 παίκτες. Δύο ευνοϊκές αποβολές αρκούν για να φέρουν τους κακούς σε θέση νίκης.'
    });
  }
  if (margin >= LANDSLIDE_MARGIN) {
    issues.push({
      severity: 'warning', code: 'GOOD_LANDSLIDE',
      title: 'Υπερβολικά μεγάλο πλεονέκτημα καλών',
      detail: `Οι καλοί προηγούνται κατά ${margin} παίκτες. Οι κακοί χρειάζονται περίπου ${margin} καθαρές ευνοϊκές αποβολές για να φτάσουν σε νίκη — πρακτικά αδύνατο· η παρτίδα θα είναι μονόπλευρη.`
    });
  }
  if (lovers) {
    issues.push({
      severity: 'warning', code: 'LOVER_LINK',
      title: 'Ερωτευμένοι: διπλή απώλεια',
      detail: 'Ακύλας & Πρίσκιλλα: αν ο ένας αποβληθεί (νύχτα ή ψηφοφορία), πεθαίνουν και οι δύο. Μία ενέργεια των κακών αφαιρεί 2 καλούς παίκτες και αλλάζει γρήγορα την ισορροπία.'
    });
  }
  if (luke && gehazi) {
    issues.push({
      severity: 'warning', code: 'DOCTOR_BLOCKABLE',
      title: 'Η προστασία του Λουκά μπορεί να μπλοκαριστεί',
      detail: 'Ο Γιεζής (κακός) μπορεί μία φορά να μπλοκάρει την νυχτερινή ενέργεια ενός αντιπάλου — συμπεριλαμβανομένης της προστασίας του Λουκά — αφήνοντας τους δολοφόνους ελεύθερους.'
    });
  }
  if (!luke) {
    issues.push({
      severity: 'info', code: 'NO_DOCTOR',
      title: 'Χωρίς γιατρό',
      detail: 'Δεν υπάρχει Λουκάς: καμία νύχτα δεν υπάρχει προστασία· οι δύο δολοφόνοι χτυπούν απερίσπαστοι.'
    });
  }
  if (hasRole(comp, 'abigail')) {
    issues.push({
      severity: 'info', code: 'ABIGAIL_MEDIATION',
      title: 'Μεσολάβηση: Αβιγαία',
      detail: 'Μπορεί μία φορά να ακυρώσει μία ψηφοφορία αποβολής — ισοδυναμεί με ένα επιπλέον «ζωής» για την ομάδα της.'
    });
  }
  if (hasRole(comp, 'absalom')) {
    issues.push({
      severity: 'info', code: 'ABSALOM_BONUS_VOTE',
      title: 'Επιπλέον ψήφος: Αβεσσαλώμ',
      detail: 'Μία φορά δίνει +1 κρυφή ψήφο στους κακούς την ημέρα — μπορεί να γείρει μια ισόπαλη ψηφοφορία.'
    });
  }
  if (hasRole(comp, 'mordecai')) {
    issues.push({
      severity: 'info', code: 'MORDECAI_INTEL',
      title: 'Έρευνα ζεύγους: Μαροδοχαίος',
      detail: 'Μία φορά εξετάζει δύο παίκτες και μαθαίνει αν ανήκουν στην ίδια ομάδα — πληροφοριακό πλεονέκτημα, όχι αλλαγή ισορροπίας.'
    });
  }
  if (LOVERS.every(id => hasRole(comp, id))) {
    issues.push({
      severity: 'info', code: 'LOVER_LINK_INFO',
      title: 'Σύνδεσμος εραστών',
      detail: 'Ακύλας & Πρίσκιλλα γνωρίζουν ο ένας τον άλλον· αν ένας αποβληθεί, πεθαίνουν και οι δύο.'
    });
  }
  if (hasRole(comp, 'david') && hasRole(comp, 'jonathan')) {
    issues.push({
      severity: 'info', code: 'FRIEND_LINK',
      title: 'Πιστοί φίλοι: Δαβίδ & Ιωνάθαν',
      detail: 'Οι δύο φίλοι γνωρίζουν ο ένας τον άλλον. Δεν υπάρχει μηχανισμός συνδεδεμένης αποβολής — καθαρά πληροφοριακό.'
    });
  }
  if (jezebel) {
    issues.push({
      severity: 'info', code: 'JEZEBEL_PATH',
      title: 'Ανεξάρτητη νίκη: Ιεζάβελ',
      detail: 'Η Ιεζάβελ κερδίζει προσωπικά αν αποβληθεί με ψηφοφορία (όχι τη νύχτα). Είναι άγνωστη μεταβλητή: μπορεί να ψηφίζει εναντίον οποιασδήποτε ομάδας.'
    });
  }
  if (joseph && !issues.some(i => i.code === 'JOSEPH_DREAM_WIN')) {
    issues.push({
      severity: 'info', code: 'JOSEPH_PATH',
      title: 'Ανεξάρτητος ρόλος: Ιωσήφ',
      detail: 'Ο Ιωσήφ μπορεί μία φορά να ονειρευτεί και να επιλέξει ομάδα. Με το παρόν προβάδισμα η επιλογή "κακοί" δεν δίνει άμεση νίκη, αλλά αλλάζει την ισορροπία.'
    });
  }
  const order = { critical: 0, warning: 1, info: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity]);
  return issues;
}

function unitsOf(comp) {
  const units = new Set();
  for (const id of comp.specialRoleIds) {
    if (BASE_ROLE_IDS.includes(id)) continue;
    units.add(UNIT_TO_FLAT[id] || id);
  }
  return units;
}

function scoreComposition(issues, changes) {
  const critical = issues.filter(i => i.severity === 'critical').length;
  const warning = issues.filter(i => i.severity === 'warning').length;
  const info = issues.filter(i => i.severity === 'info').length;
  return critical * 1000 + warning * 100 + info * 10 + changes;
}

// Βελτιστοποίηση: τοπική αναζήτηση (προσθήκη/αφαίρεση μίας μονάδας) για
// συνθέσεις με λιγότερα σοβαρά ζητήματα. Δεν αλλάζει ποτέ την τρέχουσα επιλογή·
// επιστρέφει μόνο προτάσεις.
function suggestAlternatives(playerCount, currentUnits, roles) {
  const suggestions = [];
  const seen = new Set();
  const evaluate = units => {
    const key = [...units].sort().join(',');
    if (seen.has(key)) return null;
    seen.add(key);
    const flat = expandUnits(units);
    const validation = validateSelection(playerCount, flat, roles);
    if (!validation.valid) return null;
    const comp = buildComposition(playerCount, flat, roles);
    const issues = detectIssues(comp, roles);
    return { units, flat, comp, issues };
  };
  const current = evaluate(currentUnits);
  if (!current) return suggestions;
  const currentScore = scoreComposition(current.issues, 0);
  let frontier = [{ units: new Set(currentUnits), score: currentScore, depth: 0, changes: 0 }];
  for (let depth = 0; depth < 3 && suggestions.length < 4; depth += 1) {
    const next = [];
    for (const node of frontier) {
      for (const unit of SELECTABLE_UNITS) {
        const units = new Set(node.units);
        if (units.has(unit)) units.delete(unit); else units.add(unit);
        const candidate = evaluate(units);
        if (!candidate) continue;
        const changes = node.changes + 1;
        const score = scoreComposition(candidate.issues, changes);
        if (candidate.issues.every(i => i.severity === 'info')) {
          const entry = {
            units: [...units].sort(),
            roleIds: candidate.flat,
            changes,
            issues: candidate.issues,
            note: 'Ισορροπημένη εναλλακτική σύνθεση.'
          };
          if (!suggestions.some(s => s.units.join(',') === entry.units.join(','))) suggestions.push(entry);
          continue;
        }
        next.push({ units, score, depth: depth + 1, changes });
      }
      if (suggestions.length >= 4) break;
    }
    frontier = next.slice(0, 200);
    if (!frontier.length) break;
  }
  suggestions.sort((a, b) => scoreComposition(a.issues, a.changes) - scoreComposition(b.issues, b.changes));
  return suggestions.slice(0, 4);
}

function analyzePalermoSetup({ playerCount, selectedRoleIds, roles, includeSuggestions = true } = {}) {
  const count = Number(playerCount);
  const validation = validateSelection(count, selectedRoleIds, roles);
  const base = {
    playerCount: count,
    valid: validation.valid,
    errors: validation.errors,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    selectableUnits: [...SELECTABLE_UNITS],
    abilities: { ...ABILITIES },
    abilityCoverage: { ...ABILITY_COVERAGE },
    oncePerGame: [...ONCE_PER_GAME]
  };
  if (!validation.valid) {
    // Ακόμη και για άκυρη σύνθεση δίνουμε μερική σύνθεση για αναφορά.
    const flat = expandUnits(normalizeUnits(selectedRoleIds));
    const comp = buildComposition(Number.isInteger(count) ? Math.min(Math.max(count, MIN_PLAYERS), MAX_PLAYERS) : MIN_PLAYERS, flat, roles);
    return { ...base, composition: comp, issues: [], suggestions: [] };
  }
  const flat = expandUnits(normalizeUnits(selectedRoleIds));
  const comp = buildComposition(count, flat, roles);
  const issues = detectIssues(comp, roles);
  const hasActionable = issues.some(i => i.severity !== 'info');
  const suggestions = includeSuggestions && hasActionable
    ? suggestAlternatives(count, normalizeUnits(selectedRoleIds), roles)
    : [];
  return { ...base, composition: comp, issues, suggestions };
}

// Εξάντληση: όλες οι έγκυρες επίπεδες συνθέσεις ρόλων για έναν αριθμό παικτών.
// Επιστρέφει πίνακα flat selectedRoleIds (με cain/ahab) ταξινομημένος.
function enumerateValidCompositions(playerCount, roles) {
  const count = Number(playerCount);
  if (!Number.isInteger(count) || count < MIN_PLAYERS || count > MAX_PLAYERS) return [];
  const results = [];
  const total = 1 << SELECTABLE_UNITS.length;
  for (let mask = 0; mask < total; mask += 1) {
    const units = new Set();
    SELECTABLE_UNITS.forEach((unit, index) => { if (mask & (1 << index)) units.add(unit); });
    const flat = expandUnits(units);
    const validation = validateSelection(count, flat, roles);
    if (validation.valid) results.push(flat.slice().sort());
  }
  return results;
}

// Μη κρίσιμες συμβατές συνθέσεις για τυχαία επιλογή / λίστα.
// Επαναχρησιμοποιεί την ίδια απαρίθμηση και τον ίδιο ανιχνευτή — χωρίς δεύτερο αλγόριθμο.
function listCompatibleCompositions(playerCount, roles) {
  const clean = [];
  const warning = [];
  for (const flat of enumerateValidCompositions(playerCount, roles)) {
    const analysis = analyzePalermoSetup({ playerCount, selectedRoleIds: flat, roles, includeSuggestions: false });
    if (!analysis.valid) continue;
    const hasCritical = analysis.issues.some(issue => issue.severity === 'critical');
    if (hasCritical) continue;
    const warningCount = analysis.issues.filter(issue => issue.severity === 'warning').length;
    const item = {
      roleIds: flat,
      units: [...normalizeUnits(flat)].sort(),
      counts: analysis.composition.counts,
      warnings: warningCount
    };
    (warningCount ? warning : clean).push(item);
  }
  return { clean, warning, total: clean.length + warning.length };
}

// Τυχαία έγκυρη και μη κρίσιμη σύνθεση. rng injectable για tests.
function pickRandomPalermoComposition({ playerCount, roles, rng = Math.random } = {}) {
  const { clean, warning } = listCompatibleCompositions(playerCount, roles);
  const pool = [...clean, ...warning];
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

const api = {
  MIN_PLAYERS, MAX_PLAYERS, BASE_ROLE_IDS, SELECTABLE_UNITS, PAIR_EXPANSIONS,
  CANONICAL_TEAMS, ABILITIES, ABILITY_COVERAGE, ONCE_PER_GAME,
  countsWinner, buildComposition, validateSelection, detectIssues,
  analyzePalermoSetup, enumerateValidCompositions, expandUnits, normalizeUnits,
  listCompatibleCompositions, pickRandomPalermoComposition
};
if (typeof window !== 'undefined') window.PalermoRoleBalance = api;
export {
  MIN_PLAYERS, MAX_PLAYERS, BASE_ROLE_IDS, SELECTABLE_UNITS, PAIR_EXPANSIONS,
  CANONICAL_TEAMS, ABILITIES, ABILITY_COVERAGE, ONCE_PER_GAME,
  countsWinner, buildComposition, validateSelection, detectIssues,
  analyzePalermoSetup, enumerateValidCompositions, expandUnits, normalizeUnits,
  listCompatibleCompositions, pickRandomPalermoComposition
};

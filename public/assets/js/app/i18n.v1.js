// Bible Quiz internationalization layer.
// Greek remains the source language. English question strings are kept separate
// and keyed by the original question ID, so scoring and online room IDs never change.
(() => {
    'use strict';

    const STORAGE_KEY = 'bible_quiz_language_v1';
    const CATEGORIES = {
        'Βιβλικά Πρόσωπα': 'Bible Characters',
        'Βιβλία & Προφητείες': 'Bible Books & Prophecies',
        'Γεγονότα & Θαύματα': 'Events & Miracles',
        'Γεωγραφία & Ιστορία': 'Geography & History',
        'Παραβολές & Διδασκαλίες του Ιησού': 'Jesus’ Parables & Teachings',
        'Βιβλικές Αρχές & Χριστιανική Ζωή': 'Bible Principles & Christian Life',
        'Βιβλικά Εδάφια & Αναφορές': 'Bible Verses & References'
    };

    // English book names follow the official JW.org New World Translation Study Edition index.
    const BIBLE_BOOKS = {
        '1 Χρονικών': '1 Chronicles', '2 Χρονικών': '2 Chronicles',
        '1 Σαμουήλ': '1 Samuel', '2 Σαμουήλ': '2 Samuel',
        '1 Βασιλέων': '1 Kings', '2 Βασιλέων': '2 Kings',
        '1 Κορινθίους': '1 Corinthians', '2 Κορινθίους': '2 Corinthians',
        '1 Θεσσαλονικείς': '1 Thessalonians', '2 Θεσσαλονικείς': '2 Thessalonians',
        '1 Τιμόθεο': '1 Timothy', '2 Τιμόθεο': '2 Timothy',
        '1 Πέτρου': '1 Peter', '2 Πέτρου': '2 Peter',
        '1 Ιωάννη': '1 John', '2 Ιωάννη': '2 John', '3 Ιωάννη': '3 John',
        'Γένεση': 'Genesis', 'Έξοδος': 'Exodus', 'Λευιτικό': 'Leviticus',
        'Αριθμοί': 'Numbers', 'Δευτερονόμιο': 'Deuteronomy',
        'Ιησούς του Ναυή': 'Joshua', 'Κριτές': 'Judges', 'Ρουθ': 'Ruth',
        'Έσδρας': 'Ezra', 'Νεεμίας': 'Nehemiah', 'Εσθήρ': 'Esther', 'Ιώβ': 'Job',
        'Ψαλμοί': 'Psalms', 'Ψαλμός': 'Psalm', 'Παροιμίες': 'Proverbs',
        'Εκκλησιαστής': 'Ecclesiastes', 'Άσμα Ασμάτων': 'Song of Solomon',
        'Ησαΐας': 'Isaiah', 'Ιερεμίας': 'Jeremiah', 'Θρήνοι': 'Lamentations',
        'Ιεζεκιήλ': 'Ezekiel', 'Δανιήλ': 'Daniel', 'Ωσηέ': 'Hosea', 'Ιωήλ': 'Joel',
        'Αμώς': 'Amos', 'Αβδιού': 'Obadiah', 'Ιωνάς': 'Jonah', 'Μιχαίας': 'Micah',
        'Ναούμ': 'Nahum', 'Αββακούμ': 'Habakkuk', 'Σοφονίας': 'Zephaniah',
        'Αγγαίος': 'Haggai', 'Ζαχαρίας': 'Zechariah', 'Μαλαχίας': 'Malachi',
        'Ματθαίος': 'Matthew', 'Κατά Ματθαίον': 'Matthew', 'Μάρκος': 'Mark',
        'Κατά Μάρκον': 'Mark', 'Λουκάς': 'Luke', 'Κατά Λουκάν': 'Luke',
        'Ιωάννης': 'John', 'Κατά Ιωάννην': 'John', 'Πράξεις': 'Acts',
        'Ρωμαίους': 'Romans', 'Γαλάτες': 'Galatians', 'Εφεσίους': 'Ephesians',
        'Φιλιππησίους': 'Philippians', 'Κολοσσαείς': 'Colossians',
        'Τίτο': 'Titus', 'Φιλήμονα': 'Philemon', 'Εβραίους': 'Hebrews',
        'Προς Εβραίους': 'Hebrews', 'Ιακώβου': 'James', 'Ιούδα': 'Jude',
        'Αποκάλυψη': 'Revelation'
    };

    const EN_QUESTIONS = {
        1: ['Who lived 969 years, longer than anyone else in the Bible?', ['Methuselah', 'Noah', 'Adam', 'Enoch'], 'All the days of Methuselah amounted to 969 years.'],
        2: ['Which woman became queen of Persia and saved her people from extermination?', ['Esther', 'Ruth', 'Abigail', 'Deborah'], 'Queen Esther courageously spoke to King Ahasuerus.'],
        3: ['Who was known as “the meekest man of all the men on the earth”?', ['Moses', 'David', 'Solomon', 'Job'], 'Moses stood out for his exceptional meekness.'],
        4: ['Which young shepherd defeated the giant Goliath with a sling and a stone?', ['David', 'Jonathan', 'Samson', 'Gideon'], 'David trusted in Jehovah and defeated the Philistine giant.'],
        5: ['Which prophet survived in a pit of hungry lions?', ['Daniel', 'Jeremiah', 'Elijah', 'Ezekiel'], 'God sent his angel and shut the lions’ mouths.'],
        6: ['Which Moabitess said to her mother-in-law: “Your people will be my people, and your God my God”?', ['Ruth', 'Orpah', 'Rahab', 'Hannah'], 'Ruth showed loyal love to Naomi.'],
        7: ['Which disciple was a tax collector before Jesus called him?', ['Matthew', 'Peter', 'Philip', 'Thomas'], 'Matthew (Levi) immediately left the tax office.'],
        8: ['Which Christian woman in Joppa was resurrected by the apostle Peter because of her many good deeds?', ['Dorcas (Tabitha)', 'Lydia', 'Priscilla', 'Phoebe'], 'Dorcas made garments for the widows.'],
        9: ['Who was the first king of ancient Israel?', ['Saul', 'David', 'Solomon', 'Jeroboam'], 'The prophet Samuel anointed Saul from the tribe of Benjamin.'],
        10: ['Which companion of the apostle Paul was a physician and wrote one Gospel and the book of Acts?', ['Luke', 'Mark', 'John', 'Barnabas'], 'Paul called him “Luke, the beloved physician.”'],
        11: ['Who built the ark to save his family from the Flood?', ['Noah', 'Shem', 'Abraham', 'Enoch'], 'Noah faithfully obeyed God’s instructions.'],
        12: ['Which woman hid the two Israelite spies in Jericho?', ['Rahab', 'Deborah', 'Jael', 'Sarah'], 'Rahab showed faith in Jehovah and was saved.'],
        13: ['Which judge of Israel had extraordinary strength as long as his hair was not cut?', ['Samson', 'Gideon', 'Jephthah', 'Barak'], 'Samson was a Nazirite from birth.'],
        14: ['Who was David’s close friend, the son of King Saul?', ['Jonathan', 'Absalom', 'Joab', 'Mephibosheth'], 'Jonathan and David made a covenant of friendship.'],
        15: ['Who was the first woman to become a Christian in Europe (in Philippi)?', ['Lydia', 'Priscilla', 'Eunice', 'Martha'], 'Lydia was a seller of purple from Thyatira.'],
        16: ['Which young companion of Paul was taught the sacred writings from infancy?', ['Timothy', 'Titus', 'Mark', 'Onesimus'], 'His mother Eunice and grandmother Lois taught him.'],
        17: ['Which prophet went up to the heavens in a windstorm while Elisha watched?', ['Elijah', 'Enoch', 'Samuel', 'Nathan'], 'A fiery chariot separated Elijah from Elisha.'],
        18: ['Which man walked with the true God and “was no more, for God took him”?', ['Enoch', 'Abel', 'Seth', 'Noah'], 'Enoch pleased God and was taken by him.'],
        19: ['Which woman served as a judge in Israel and helped Barak?', ['Deborah', 'Hannah', 'Miriam', 'Huldah'], 'The prophetess Deborah was judging Israel.'],
        20: ['Which king asked God for “an obedient heart” instead of riches?', ['Solomon', 'Hezekiah', 'Josiah', 'Asa'], 'Jehovah gave him unparalleled wisdom.'],
        21: ['Which woman prayed persistently for a child and dedicated her son Samuel at the tabernacle?', ['Hannah', 'Sarah', 'Rebekah', 'Elizabeth'], 'Hannah fulfilled her vow.'],
        22: ['Which apostle was originally known as Saul of Tarsus?', ['Paul', 'Peter', 'Barnabas', 'Silas'], 'Saul became “an apostle to the nations.”'],
        23: ['Which man from the land of Uz remained faithful to God despite terrible trials?', ['Job', 'Lot', 'Isaac', 'Jacob'], 'Job did not sin or accuse God of wrongdoing.'],
        24: ['Which brother of Moses became Israel’s first high priest?', ['Aaron', 'Caleb', 'Joshua', 'Eleazar'], 'Aaron was appointed as high priest.'],
        25: ['Which two spies brought back a good report about the Promised Land?', ['Joshua and Caleb', 'Moses and Aaron', 'David and Jonathan', 'Peter and John'], 'Only those two trusted in Jehovah.'],
        26: ['Which woman killed the Canaanite army chief Sisera with a tent peg?', ['Jael', 'Deborah', 'Rahab', 'Abigail'], 'Jael was the wife of Heber the Kenite.'],
        27: ['Which Ethiopian court official rescued the prophet Jeremiah from the muddy cistern?', ['Ebed-melech', 'Baruch', 'Gedaliah', 'Elnathan'], 'Ebed-melech received a promise that his life would be spared.'],
        28: ['Who was the faithful secretary of the prophet Jeremiah?', ['Baruch', 'Shaphan', 'Hilkiah', 'Gemariah'], 'Baruch wrote down Jehovah’s words from Jeremiah’s mouth.'],
        29: ['Which Jewish teacher of the Law advised the Sanhedrin not to fight the apostles?', ['Gamaliel', 'Caiaphas', 'Annas', 'Nicodemus'], 'He said: “If this scheme or this work is from God, you will not be able to overthrow them.”'],
        30: ['Which faithful Christian in Colossae “struggled” in his prayers for the congregation?', ['Epaphras', 'Archippus', 'Tychicus', 'Onesimus'], 'Epaphras faithfully served the brothers in Colossae, Laodicea, and Hierapolis.'],
        31: ['Which king of Judah was struck with leprosy because he presumptuously entered the temple to offer incense?', ['Uzziah (Azariah)', 'Jotham', 'Ahaz', 'Manasseh'], 'Pride led to Uzziah’s downfall.'],
        32: ['Which son of Jonathan was lame in both feet at the age of five and was shown kindness by David?', ['Mephibosheth', 'Ish-bosheth', 'Abinadab', 'Malchishua'], 'David showed loyal love to Mephibosheth because of Jonathan.'],
        33: ['Which king of Salem and priest of the Most High blessed Abraham?', ['Melchizedek', 'Abimelech', 'Barak', 'Jethro'], 'Melchizedek was a prophetic type of Christ’s priesthood (Hebrews 7:1-3).'],
        34: ['Which Midianite father-in-law of Moses advised him to appoint capable men as judges?', ['Jethro', 'Balaam', 'Hobab', 'Reuel'], 'Jethro suggested that Moses share the burden of judging.'],
        35: ['Which prophetess confirmed to King Josiah the authenticity of the book of the Law found in the temple?', ['Huldah', 'Deborah', 'Hannah', 'Miriam'], 'Huldah lived in the Second Quarter of Jerusalem.'],
        36: ['Who was the father of King David from Bethlehem?', ['Jesse', 'Obed', 'Boaz', 'Salmon'], 'David was the youngest of Jesse’s eight sons.'],
        37: ['How many books are included in the Bible canon?', ['66', '39', '27', '72'], 'There are 39 books of the Hebrew Scriptures and 27 books of the Christian Greek Scriptures.'],
        38: ['Which book of the Bible has the greatest number of chapters?', ['Psalms', 'Isaiah', 'Genesis', 'Jeremiah'], 'The book of Psalms consists of 150 inspired songs.'],
        39: ['At which verse do we read: “You, whose name is Jehovah, You alone are the Most High over all the earth”?', ['Psalm 83:18', 'Exodus 3:15', 'Isaiah 42:8', 'Matthew 6:9'], 'It clearly highlights God’s personal name.'],
        40: ['Which book of the Hebrew Scriptures does not explicitly mention the word “God”?', ['Esther', 'Ruth', 'Ecclesiastes', 'Lamentations'], 'Divine guidance can be seen throughout the events in the book.'],
        41: ['Which prophet foretold that the Messiah would be born in Bethlehem Ephrathah?', ['Micah', 'Isaiah', 'Zechariah', 'Hosea'], 'This was prophesied centuries before Jesus’ birth.'],
        42: ['Which is the last book of the Hebrew Scriptures?', ['Malachi', 'Zechariah', 'Haggai', 'Zephaniah'], 'Malachi was written in the fifth century B.C.E.'],
        43: ['Which Gospel was written first chronologically and is the shortest?', ['Mark', 'Matthew', 'Luke', 'John'], 'It has 16 chapters full of vivid action.'],
        44: ['Who wrote the book of Revelation while exiled on the island of Patmos?', ['The apostle John', 'The apostle Peter', 'The apostle Paul', 'Luke'], 'John received the visions around 96 C.E.'],
        45: ['Which prophecy in Daniel describes a huge statue made of gold, silver, copper, iron, and clay?', ['Daniel chapter 2', 'Daniel chapter 7', 'Daniel chapter 9', 'Daniel chapter 12'], 'It symbolizes the succession of world powers up to God’s Kingdom.'],
        46: ['Where do we find the well-known prophecy: “They will beat their swords into plowshares”?', ['Isaiah 2:4', 'Jeremiah 29:11', 'Psalm 37:11', 'Proverbs 3:5'], 'God’s people will no longer learn war.'],
        47: ['What is the first prophecy in the Bible, given in Eden?', ['Genesis 3:15', 'Genesis 1:28', 'Genesis 6:3', 'Genesis 12:3'], 'It foretold the crushing of the serpent by the offspring of the woman.'],
        48: ['How many letters in the Christian Greek Scriptures did the apostle Paul write?', ['14', '7', '10', '12'], 'They run from the letter to the Romans through the letter to the Hebrews.'],
        49: ['How many prophetic “weeks” of years (490 years) did the angel Gabriel foretell to Daniel until the Messiah?', ['70 weeks', '40 weeks', '7 weeks', '12 weeks'], 'The 69 weeks of years (483 years), counted from 455 B.C.E., lead to 29 C.E.'],
        50: ['What do the “seven times” in Daniel chapter 4 prophetically equal?', ['The appointed times of the nations', 'The years of desolation', 'The Thousand Year Reign', 'The years of the judges'], 'From Jerusalem’s fall in 607 B.C.E. until 1914 C.E.'],
        51: ['Which book of the Bible is the shortest in number of verses?', ['2 John (13 verses)', 'Philemon', 'Jude', 'Obadiah'], 'The Second Letter of John has 13 verses.'],
        52: ['Which chapter of the Bible has 176 verses and 22 alphabetic stanzas?', ['Psalm 119', 'Psalm 78', 'Numbers 7', '1 Chronicles 6'], 'Each stanza of eight verses begins with a successive letter of the Hebrew alphabet.'],
        53: ['Which prophetic book has only one chapter (21 verses) and concerns Edom?', ['Obadiah', 'Haggai', 'Nahum', 'Zephaniah'], 'It is the shortest book of the Hebrew Scriptures.'],
        54: ['Which two books of the Bible are named after women?', ['Ruth and Esther', 'Sarah and Rebekah', 'Miriam and Deborah', 'Hannah and Lydia'], 'Both books provide outstanding examples of faith and courage.'],
        55: ['What was the first miracle Jesus performed on earth?', ['He turned water into wine at Cana', 'He walked on the sea', 'He healed a leper', 'He fed 5,000 men'], 'It took place at a wedding feast in Cana of Galilee.'],
        56: ['How many days had Lazarus been dead before Jesus resurrected him?', ['4 days', '3 days', '2 days', '7 days'], 'Jesus resurrected Lazarus in Bethany.'],
        57: ['How many plagues did Jehovah bring on ancient Egypt before Israel was set free?', ['10 plagues', '7 plagues', '12 plagues', '3 plagues'], 'They ranged from the Nile turning to blood to the death of the firstborn.'],
        58: ['How did the fortified walls of Jericho fall before the Israelites?', ['They marched around them for 7 days and shouted', 'With battering rams', 'With fire', 'With a flood'], 'On the seventh day they marched around the city seven times, and the walls collapsed.'],
        59: ['With how many men did Gideon defeat the huge camp of the Midianites?', ['300 men', '3,000 men', '10,000 men', '32,000 men'], 'Jehovah gave the victory with only 300 men.'],
        60: ['With how many loaves and fish did Jesus feed about 5,000 men?', ['5 loaves and 2 fish', '7 loaves and a few fish', '2 loaves and 5 fish', '12 loaves and 3 fish'], 'In fact, 12 baskets full of pieces were left over!'],
        61: ['What name did the Israelites give to the food God miraculously provided for them in the wilderness?', ['Manna', 'Quail', 'Unleavened bread', 'Locusts'], 'The manna appeared each morning like dew.'],
        62: ['How many of the 10 lepers whom Jesus healed returned to thank him?', ['Only 1 (a Samaritan)', 'All 10', '5', '3'], 'Only one Samaritan returned, glorifying God.'],
        63: ['Which three Hebrews were thrown into a blazing furnace because they refused to bow down to the golden image?', ['Shadrach, Meshach, and Abednego', 'Daniel, Elijah, and Elisha', 'Peter, James, and John', 'Shem, Ham, and Japheth'], 'They came out unharmed, without even the smell of smoke.'],
        64: ['How many times did Elisha tell the Syrian army chief Naaman to wash in the Jordan to be healed of leprosy?', ['7 times', '3 times', '10 times', '1 time'], 'When he obeyed, his flesh became like that of a young boy.'],
        65: ['How many people were aboard the ship with the apostle Paul when they were shipwrecked on Malta?', ['276 people', '120 people', '70 people', '500 people'], 'All 276 passengers reached land safely.'],
        66: ['How many Israelites were initially sent to spy out the land of Canaan (one from each tribe)?', ['12 spies', '2 spies', '10 spies', '24 spies'], 'Of the 12 spies, only Joshua and Caleb showed faith.'],
        67: ['What was the name of the synagogue presiding officer whose 12-year-old daughter Jesus resurrected?', ['Jairus', 'Nicodemus', 'Joseph', 'Simeon'], 'Jesus said to her: “Talitha cumi” (“Little girl, I say to you, get up!”).'],
        68: ['What was the ninth plague on Egypt, immediately before the death of the firstborn?', ['Thick darkness for 3 days', 'Hail', 'Locusts', 'Frogs'], 'While darkness covered Egypt, the Israelites had light in Goshen.'],
        69: ['In which city did Jesus Christ grow up?', ['Nazareth', 'Bethlehem', 'Jerusalem', 'Capernaum'], 'Although he was born in Bethlehem, he grew up in Nazareth.'],
        70: ['In which city were the disciples first called “Christians” by divine providence?', ['Antioch of Syria', 'Jerusalem', 'Rome', 'Ephesus'], 'It happened in Antioch of Syria.'],
        71: ['In which river was Jesus baptized by John the Baptist?', ['Jordan', 'Nile', 'Euphrates', 'Tigris'], 'He was baptized in the Jordan River.'],
        72: ['On which mountains did Noah’s ark come to rest as the Floodwaters receded?', ['The mountains of Ararat', 'Mount Sinai', 'Mount Carmel', 'Mount Hermon'], 'The ark came to rest on the mountains of Ararat.'],
        73: ['From which Mesopotamian city did God call Abraham to leave?', ['Ur of the Chaldeans', 'Nineveh', 'Damascus', 'Haran'], 'Abraham left Ur in obedience to God.'],
        74: ['Where in Athens did the apostle Paul speak about the “Unknown God”?', ['The Areopagus', 'The Acropolis', 'Piraeus', 'Eleusis'], 'Paul spoke at the Areopagus about the Creator.'],
        75: ['Which city did Luke commend because its people were “carefully examining the Scriptures daily”?', ['Beroea', 'Thessalonica', 'Corinth', 'Athens'], 'The Beroeans checked what they heard against the Scriptures.'],
        76: ['In what year was Jerusalem and Solomon’s temple destroyed by the Babylonians?', ['607 B.C.E.', '537 B.C.E.', '70 C.E.', '740 B.C.E.'], 'The 70 years of desolation followed, until 537 B.C.E.'],
        77: ['In what year was Jerusalem destroyed by the Roman armies under Titus?', ['70 C.E.', '33 C.E.', '66 C.E.', '135 C.E.'], 'This fulfilled Jesus’ prophecy.'],
        78: ['How long did it take Nehemiah to rebuild Jerusalem’s walls?', ['52 days', '7 years', '3 years', '70 days'], 'The work was completed in only 52 days despite opposition from enemies.'],
        79: ['In the parable of the good Samaritan, who stopped to help the injured traveler?', ['A Samaritan', 'A priest', 'A Levite', 'A Roman soldier'], 'The Samaritan was moved with pity and cared for his wounds.'],
        80: ['In the parable of the prodigal son, what did the father do when he saw his son returning?', ['He ran, embraced him, and tenderly kissed him', 'He drove him away', 'He made him a slave', 'He scolded him'], 'This illustrates the mercy of our heavenly Father.'],
        81: ['What did Jesus compare the Kingdom of the heavens to, regarding its small beginning?', ['A mustard grain', 'A cedar tree', 'A drop of rain', 'A grain of sand'], 'A small seed grows into a large tree.'],
        82: ['How many times did Jesus tell Peter that we should forgive our brother?', ['Up to 77 times (without limit)', 'Up to 7 times', 'Up to 3 times', 'Once'], 'We should not keep count.'],
        83: ['What did Jesus say was the greatest and first commandment in the Law?', ['To love Jehovah your God with your whole heart', 'To honor your parents', 'Not to tell lies', 'To observe the Sabbath'], 'Love for Jehovah is the first commandment.'],
        84: ['In the parable of the ten virgins, what did the five foolish virgins forget to bring?', ['Extra oil for their lamps', 'Water', 'Bread', 'Wedding clothes'], 'The parable teaches the need to stay spiritually alert.'],
        85: ['In the illustration of the builder, on what did the wise man build his house?', ['On the rock', 'On the sand', 'On wood', 'Beside the river'], 'Those who apply Jesus’ sayings can withstand storms.'],
        86: ['What quality did Jesus say would identify his true disciples?', ['Love among themselves', 'Wearing special clothing', 'Performing miracles', 'Living in isolation'], 'Love among them is the identifying mark of Christ’s disciples.'],
        87: ['In the parable of the unrighteous steward, how much did he reduce the debt of the man who owed 100 measures of olive oil?', ['To 50 measures', 'To 80 measures', 'To 20 measures', 'He canceled it completely'], 'Jesus taught the use of material wealth to make friends in the heavens.'],
        88: ['How many talents did the master give the three slaves altogether in the parable of the talents?', ['8 talents (5, 2, and 1)', '10 talents', '3 talents', '12 talents'], 'He gave one five, another two, and the third one, according to their abilities.'],
        89: ['Which nine qualities make up the “fruitage of the spirit” in Galatians 5:22, 23?', ['Love, joy, peace, patience, kindness, goodness, faith, mildness, self-control', 'Wisdom, power, wealth, glory', 'Fasting, prayer, almsgiving', 'Courage, bravery, victory'], 'Against such things there is no law.'],
        90: ['What does Proverbs 3:5, 6 advise us about life decisions?', ['“Trust in Jehovah with all your heart”', '“Rely only on your own understanding”', '“Take risks without thinking”', '“Rely on money”'], '“He will make your paths straight.”'],
        91: ['What principle does 1 Corinthians 15:33 state about our associations?', ['“Bad associations spoil useful habits”', '“All friends are alike”', '“No one influences us”', '“Avoid everyone”'], 'Close friendships influence our habits.'],
        92: ['What spiritual armor is described at Ephesians 6:14-17?', ['The belt of truth, breastplate of righteousness, large shield of faith, helmet of salvation, and sword of the spirit', 'A shield of wisdom and a spear', 'Golden armor', 'A bow and arrows'], 'The complete suit of armor from God helps us stand firm.'],
        93: ['Which verse in James says: “Draw close to God, and he will draw close to you”?', ['James 4:8', 'James 1:5', 'James 2:26', 'James 5:16'], 'Friendship with God is mutual and alive.'],
        94: ['Who was used by God to write the book of Genesis?', ['Ezekiel', 'Moses', 'Luke', 'The apostle John'], 'The book of Genesis was recorded by Moses.'],
        95: ['In which major section of the Bible is the book of Genesis classified?', ['The Pentateuch', 'Poetry and Wisdom', 'Gospels and Acts', 'Historical Books'], 'Genesis belongs to the Pentateuch.'],
        96: ['Which Bible book describes creation, the Flood, and the patriarchs Abraham, Isaac, and Jacob?', ['Haggai', '1 Corinthians', 'Genesis', 'Habakkuk'], 'It is the book of Genesis (Genesis 1:1).'],
        97: ['Who was used by God to write the book of Exodus?', ['Moses', 'Jonah', 'The apostle John', 'The apostle Paul'], 'The book of Exodus was recorded by Moses.'],
        98: ['In which major section of the Bible is the book of Exodus classified?', ['Letters and Revelation', 'Poetry and Wisdom', 'Prophetic Books', 'The Pentateuch'], 'Exodus belongs to the Pentateuch.'],
        99: ['Which Bible book tells of Israel’s deliverance from Egypt and the giving of the Ten Commandments?', ['Zechariah', 'Exodus', '2 Kings', '1 Samuel'], 'It is the book of Exodus (Exodus 12:31).'],
        100: ['Who was used by God to write the book of Leviticus?', ['Solomon', 'Habakkuk', 'Moses', 'Obadiah'], 'The book of Leviticus was recorded by Moses.']
    };

    // The full question bank is stored separately so the interface layer stays small.
    const ALL_EN_QUESTIONS = { ...EN_QUESTIONS, ...(window.BIBLE_QUIZ_EN_QUESTIONS || {}) };

    const UI_EN = {
        'Βιβλικό Κουίζ Γνώσεων': 'Bible Knowledge Quiz',
        'Βιβλικό Κουίζ': 'Bible Quiz',
        'Βιβλικό Κουίζ Γνώσεων | Καθημερινή Βιβλική Πρόκληση': 'Bible Knowledge Quiz | Daily Bible Challenge',
        'Μελέτη • Γνώση • Παιχνίδι με φίλους': 'Study • Knowledge • Play with friends',
        'Ήχος': 'Sound', 'Σίγαση': 'Mute', 'Οδηγίες': 'Instructions', 'Εγκατάσταση': 'Install',
        'Αναφορά': 'Report', 'Αρχική': 'Home',
        '📖 Μετάφραση Νέου Κόσμου • Βιβλικό Κουίζ': '📖 New World Translation • Bible Quiz',
        '✨ Μάθε κάτι νέο κάθε μέρα': '✨ Learn something new every day',
        'Δοκιμάστε τις Βιβλικές σας Γνώσεις!': 'Test Your Bible Knowledge!',
        'Επιλέξτε βαθμό δυσκολίας (': 'Choose a difficulty level (',
        'Εύκολο': 'Easy', 'Μεσαίο': 'Medium', 'Δύσκολο': 'Hard',
        '), παίξτε με παρέα σε': '), play with friends in an',
        'Online Δωμάτιο': 'Online Room', 'και ανεβείτε στην κορυφή του': 'and climb to the top of the',
        'Παγκόσμιου Leaderboard': 'Global Leaderboard', 'Βάση Ερωτήσεων': 'Question Bank',
        'Ρεκόρ Συνεδρίας': 'Session Record', '0 π.': '0 pts', 'Κατάταξη': 'Ranking',
        '🏆 Top Παγκόσμια': '🏆 Global Top Players', '☀️ Η ΠΡΟΚΛΗΣΗ ΤΗΣ ΗΜΕΡΑΣ': '☀️ DAILY CHALLENGE',
        '10 ερωτήσεις. Μια νέα ευκαιρία για γνώση.': '10 questions. A new opportunity to learn.',
        'Μια σύντομη καθημερινή πρόκληση με ερωτήσεις από όλη τη βιβλική βιβλιοθήκη.': 'A short daily challenge with questions from the entire Bible library.',
        'Ξεκίνα την πρόκληση': 'Start the challenge', 'ημέρες σερί': 'day streak',
        'Οι ερωτήσεις της ημέρας είναι ίδιες για όλους τους επισκέπτες την ίδια ημερομηνία σε αυτή την έκδοση.': 'The daily questions are the same for every visitor on the same date in this version.',
        'Η πρόοδός σου': 'Your Progress', 'Μικρά βήματα, μεγάλη γνώση': 'Small steps, great knowledge',
        'Μίξη εύκολων, μεσαίων & δύσκολων': 'A mix of easy, medium, and hard questions',
        'επιτεύγματα ξεκλειδωμένα': 'achievements unlocked', 'Δες την πρόοδό σου →': 'View your progress →',
        'Η πρόοδος και τα επιτεύγματα αποθηκεύονται σε αυτή τη συσκευή.': 'Your progress and achievements are saved on this device.',
        'Έλεγχος σύνδεσης…': 'Checking connection…',
        'Δημιουργήστε δωμάτιο με κωδικό, προσκαλέστε φίλους και παίξτε ζωντανά από κινητό ή υπολογιστή.': 'Create a room with a code, invite friends, and play live from a phone or computer.',
        'Δημιουργία / Είσοδος →': 'Create / Join →', 'Τοπικό Παιχνίδι': 'Local Game',
        '2–8 Παίκτες': '2–8 Players',
        'Ιδανικό για Οικογενειακή Λατρεία ή παρέα. Παίζετε εναλλάξ στην ίδια συσκευή ή σε ομάδες!': 'Ideal for Family Worship or a group of friends. Take turns on the same device or play in teams!',
        'Έναρξη με Ομάδες →': 'Start with Teams →', 'Ατομική Εξάσκηση': 'Solo Practice',
        'Επιλέξτε επίπεδο δυσκολίας, χτίστε σερί σωστών απαντήσεων και ανεβάστε το σκορ σας στο Leaderboard.': 'Choose a difficulty level, build a streak of correct answers, and raise your score on the leaderboard.',
        'Παίξτε Μόνοι →': 'Play Solo →', '⚡ ΝΕΟ MODE': '⚡ NEW MODE',
        'Μάχη Επιβίωσης': 'Survival Battle',
        '3 ζωές • 12 δευτερόλεπτα ανά ερώτηση • η δυσκολία ανεβαίνει. Διατήρησε το σερί σου και μάζεψε πόντους!': '3 lives • 12 seconds per question • difficulty rises. Keep your streak going and rack up points!',
        'Δοκίμασε την επιβίωση →': 'Try Survival →',
        '🛡️ ΜΑΧΗ ΕΠΙΒΙΩΣΗΣ': '🛡️ SURVIVAL BATTLE', 'ΕΠΙΠΕΔΟ': 'STAGE', 'ΖΩΕΣ': 'LIVES', '🛡️ Επιβίωση': '🛡️ Survival',
        'Ηχητικός Γύρος': 'Audio Quiz',
        'Άκουσε τα βιβλικά ηχητικά στοιχεία και βρες ποιος, ποια ή ποιοι περιγράφονται.': 'Listen to the Bible audio clues and identify who is being described.',
        'Έναρξη Ηχητικού Γύρου →': 'Start Audio Quiz →',
        'Πίσω στην αρχική': 'Back to Home', '← Πίσω στην αρχική': '← Back to Home',
        '14 ηχητικά βιβλικά στοιχεία': '14 Bible audio clues',
        'Η Προσωπική μου Μελέτη': 'My Personal Study',
        'Δες την πρόοδό σου και επανάλαβε ερωτήσεις και βιβλικά σημεία που σε δυσκόλεψαν.': 'Review your progress and revisit questions and Bible passages you found challenging.',
        'Άνοιγμα καθημερινής μελέτης': 'Open daily study', 'Παγκόσμιο Leaderboard': 'Global Leaderboard',
        'Δείτε τους κορυφαίους παίκτες παγκοσμίως.': 'See the top players worldwide.',
        'Προβολή Κατάταξης': 'View Rankings', 'Ερωτήσεις & Προτάσεις': 'Questions & Suggestions',
        'Εξερευνήστε τη βάση και στείλτε προτάσεις νέων ερωτήσεων.': 'Explore the bank and submit suggestions for new questions.',
        'Προβολή / Πρότεινε ερωτήσεις': 'View / Suggest Questions',
        'Ρυθμίσεις Παιχνιδιού': 'Game Settings', 'Προσαρμόστε τον Γύρο σας': 'Customize Your Round',
        '← Πίσω': '← Back', 'Παίκτες ή Ομάδες (2 έως 8)': 'Players or Teams (2 to 8)',
        'Πατήστε στο εικονίδιο για να αλλάξετε σύμβολο ή πληκτρολογήστε όνομα.': 'Tap the icon to change the avatar or type a name.',
        '+ Προσθήκη Παίκτη': '+ Add Player', '1. Βαθμός Δυσκολίας Ερωτήσεων': '1. Question Difficulty',
        'Καθορίζει πόσο εύκολες ή απαιτητικές θα είναι οι ερωτήσεις και τον πολλαπλασιαστή πόντων.': 'Determines how easy or challenging the questions are and the points multiplier.',
        'Πολλαπλασιαστής: 1.0x': 'Multiplier: 1.0x', '2. Θεματικές Κατηγορίες': '2. Topic Categories',
        'Διαθέσιμες ερωτήσεις με βάση δυσκολία & κατηγορίες:': 'Available questions by difficulty and category:',
        'Επιλογή Όλων': 'Select All', 'Καθαρισμός': 'Clear', '3. Πλήθος Ερωτήσεων': '3. Number of Questions',
        'Ή ορίστε ακριβή αριθμό:': 'Or enter an exact number:', '4. Χρόνος ανά Ερώτηση': '4. Time per Question',
        'Οι γρήγορες σωστές απαντήσεις χαρίζουν επιπλέον πόντους ταχύτητας!': 'Quick correct answers earn extra speed points!',
        '🚀 Έναρξη Παιχνιδιού': '🚀 Start Game', '🌐 Live Multiplayer Δωμάτιο': '🌐 Live Multiplayer Room',
        'Παίξτε Μαζί Online': 'Play Together Online', '← Έξοδος': '← Exit', '1. Το Προφίλ σας': '1. Your Profile',
        'Το Όνομά σας': 'Your Name', 'Επιλέξτε Σύμβολο': 'Choose Avatar',
        'Δημιουργία Νέου Δωματίου': 'Create a New Room',
        'Φτιάξτε δωμάτιο και μοιραστείτε τον 4ψήφιο κωδικό με την παρέα σας.': 'Create a room and share the 4-digit code with your friends.',
        '✨ Δημιουργία Δωματίου': '✨ Create Room', 'Ή ΜΠΕΙΤΕ ΣΕ ΥΠΑΡΧΟΝ': 'OR JOIN AN EXISTING ROOM',
        'Κωδικός Δωματίου (4 ψηφία)': 'Room Code (4 digits)', 'Είσοδος →': 'Join →',
        '🟢 Συνδεδεμένο Live': '🟢 Connected Live', 'Κωδικός Δωματίου:': 'Room Code:',
        '📋 Αντιγραφή Κωδικού': '📋 Copy Code', '🔗 Αντιγραφή Συνδέσμου Πρόσκλησης': '🔗 Copy Invitation Link',
        'Παίκτες στο Δωμάτιο (': 'Players in Room (', '🔄 Ανανέωση': '🔄 Refresh',
        'Ρυθμίσεις Αγώνα (Δημιουργός Δωματίου)': 'Match Settings (Room Host)',
        'Κατηγορία Ερωτήσεων': 'Question Category', '📚 Όλες οι κατηγορίες': '📚 All Categories',
        '👥 Βιβλικά Πρόσωπα': '👥 Bible Characters', '📜 Βιβλία & Προφητείες': '📜 Bible Books & Prophecies',
        '✨ Γεγονότα & Θαύματα': '✨ Events & Miracles', '🗺️ Γεωγραφία & Ιστορία': '🗺️ Geography & History',
        '📖 Παραβολές & Διδασκαλίες': '📖 Parables & Teachings', '💚 Βιβλικές Αρχές & Ζωή': '💚 Bible Principles & Life',
        '🔎 Βιβλικά Εδάφια & Αναφορές': '🔎 Bible Verses & References',
        'Βαθμός Δυσκολίας': 'Difficulty', '🌈 Όλα τα Επίπεδα': '🌈 All Levels', '🟢 Εύκολο': '🟢 Easy',
        '🟡 Μεσαίο (1.25x)': '🟡 Medium (1.25x)', '🔴 Δύσκολο (1.5x)': '🔴 Hard (1.5x)',
        'Αριθμός Ερωτήσεων': 'Number of Questions', 'Από 1 έως όσες διαθέτει η επιλεγμένη κατηγορία.': 'From 1 up to the number available in the selected category.',
        'Χρόνος ανά Ερώτηση': 'Time per Question', '15 Δευτερόλεπτα': '15 Seconds',
        '25 Δευτερόλεπτα': '25 Seconds', '40 Δευτερόλεπτα': '40 Seconds',
        '🚀 Έναρξη Αγώνα για Όλους!': '🚀 Start the Match for Everyone!',
        'Συνδεθήκατε επιτυχώς! Αναμονή για έναρξη...': 'You joined successfully! Waiting for the match to start...',
        'Ο δημιουργός ρυθμίζει τον αγώνα. Κατά τη διάρκεια, κάθε παίκτης απαντά με τον δικό του χρόνο και η επόμενη ερώτηση ανοίγει όταν απαντήσουν όλοι.': 'The host is setting up the match. Each player answers on their own timer, and the next question opens when everyone has answered.',
        '🔥 Σερί x': '🔥 Streak x', 'Τώρα παίζει': 'Now playing', 'Η σειρά σας!': 'Your turn!',
        '📜 Υπόδειξη': '📜 Hint', '⏩ Αλλαγή': '⏩ Swap',
        'Αφαιρεί 2 λάθος απαντήσεις': 'Removes 2 incorrect answers',
        'Δείχνει το βιβλίο της Αγίας Γραφής': 'Shows the Bible book to look up',
        'Αντικαθιστά την ερώτηση με άλλη': 'Replaces the question with another one',
        'Απάντησε': 'Answered', 'Σκέφτεται...': 'Thinking...',
        'Ενδεικτική εικονογράφηση — όχι ιστορικό πορτρέτο': 'Illustrative artwork — not a historical portrait',
        'Φόρτωση ερώτησης...': 'Loading question...', 'Υπόδειξη: Ψάξτε στο βιβλίο Γένεση': 'Hint: Look in the book of Genesis',
        'Σωστή Απάντηση!': 'Correct Answer!', '⏳ Αναμονή για τους υπόλοιπους παίκτες...': '⏳ Waiting for the other players...',
        'Επόμενη Ερώτηση →': 'Next Question →', 'Συγχαρητήρια!': 'Congratulations!',
        'Ολοκληρώσατε το Βιβλικό Κουίζ Γνώσεων!': 'You completed the Bible Knowledge Quiz!',
        '🌍 Καταχωρήστε το σκορ σας στο Παγκόσμιο Leaderboard!': '🌍 Submit your score to the Global Leaderboard!',
        '🏆 Δημοσίευση Σκορ': '🏆 Publish Score', '🔄 Παίξτε Ξανά': '🔄 Play Again',
        '🏠 Αρχική': '🏠 Home', 'Οι κορυφαίες επιδόσεις παικτών σε πραγματικό χρόνο': 'Top player scores in real time',
        '✍️ Βάση & Διαχειριστής Βιβλικών Ερωτήσεων': '✍️ Bible Question Bank & Manager',
        'Σύνολο διαθέσιμων ερωτήσεων:': 'Total questions available:', '💡 Πρότεινε ερώτηση': '💡 Suggest a Question',
        'Οι προτάσεις αποθηκεύονται για έλεγχο και δεν μπαίνουν αυτόματα στο παιχνίδι.': 'Suggestions are saved for review and are not added to the game automatically.',
        'Κατηγορία': 'Category', 'Δυσκολία': 'Difficulty', '🟡 Μεσαίο': '🟡 Medium', '🔴 Δύσκολο': '🔴 Hard',
        'Γραφική αναφορά': 'Bible Reference', 'Ερώτηση': 'Question', 'Σωστή επιλογή': 'Correct Option',
        'Επιλογή Α': 'Option A', 'Επιλογή Β': 'Option B', 'Επιλογή Γ': 'Option C', 'Επιλογή Δ': 'Option D',
        'Επεξήγηση (προαιρετικά)': 'Explanation (optional)', '📨 Αποστολή πρότασης': '📨 Submit Suggestion',
        '📥 Προτάσεις που έλαβα': '📥 Suggestions I Received',
        'Ο διαχειριστής μπορεί να δει εδώ τις προτάσεις μετά τη σύνδεση του λογαριασμού του.': 'The administrator can view suggestions here after signing in.',
        'Αντιγραφή ID διαχειριστή': 'Copy Administrator ID', 'Φόρτωση προτάσεων': 'Load Suggestions',
        'Δεν έχουν φορτωθεί προτάσεις.': 'No suggestions have been loaded.', '🐞 Αναφορές προβλημάτων': '🐞 Bug Reports',
        'Οι αναφορές των παικτών αποθηκεύονται σε ιδιωτικά εισερχόμενα, ορατά μόνο στον διαχειριστή.': 'Player reports are stored in a private inbox visible only to the administrator.',
        'Φόρτωση αναφορών': 'Load Reports', 'Δεν έχουν φορτωθεί αναφορές.': 'No reports have been loaded.',
        'Αναζήτηση στη βάση ερωτήσεων': 'Search the question bank', '🐞 Αναφορά προβλήματος': '🐞 Report a Problem',
        'Βοήθησέ μας να βελτιώσουμε το Βιβλικό Κουίζ.': 'Help us improve the Bible Quiz.',
        'Η αναφορά θα αποθηκευτεί με ασφάλεια και θα εμφανιστεί στα ιδιωτικά εισερχόμενα του διαχειριστή. Μην γράφεις κωδικούς ή ευαίσθητα προσωπικά στοιχεία.': 'Your report will be stored securely in the administrator’s private inbox. Do not include passwords or sensitive personal information.',
        'Τι θέλεις να αναφέρεις;': 'What would you like to report?',
        'Τεχνικό πρόβλημα / bug': 'Technical problem / bug', 'Λάθος ή ασαφής ερώτηση': 'Incorrect or unclear question',
        'Ιδέα / πρόταση βελτίωσης': 'Idea / improvement suggestion', 'Άλλο': 'Other',
        'Σύντομος τίτλος': 'Short title', 'Περιγραφή': 'Description', 'Στοιχείο επικοινωνίας (προαιρετικό)': 'Contact information (optional)',
        'Ακύρωση': 'Cancel', '📨 Αποστολή αναφοράς': '📨 Submit Report',
        '📖 Πώς Παίζεται το Κουίζ': '📖 How to Play the Quiz',
        '1. Βαθμός Δυσκολίας & Πόντοι:': '1. Difficulty & Points:',
        'Το': 'The', 'δίνει 1.0x πόντους, το': 'gives 1.0x points,', '1.25x και το': '1.25x, and', '1.5x (+ έως 50 μπόνους ταχύτητας & +25 σερί)!': '1.5x (+ up to 50 speed bonus and +25 streak bonus)!',
        '2. Online Δωμάτιο:': '2. Online Room:', 'Πατήστε': 'Tap', 'Online Δωμάτιο → Δημιουργία': 'Online Room → Create',
        '. Ο 4ψήφιος κωδικός συγχρονίζεται αυτόματα σε πολλαπλούς cloud servers ώστε να συνδέονται αμέσως κινητά και υπολογιστές.': '. The 4-digit code is automatically synchronized across cloud servers so phones and computers can connect immediately.',
        '3. Παγκόσμιο Leaderboard:': '3. Global Leaderboard:',
        'Τα αποτελέσματα των αγώνων δημοσιεύονται στην παγκόσμια κατάταξη για να συγκρίνετε τις επιδόσεις σας.': 'Match results are published to the global rankings so you can compare your scores.',
        '4. Βοηθήματα:': '4. Lifelines:', 'Χρησιμοποιήστε': 'Use', 'όταν δυσκολεύεστε.': 'when you need help.',
        'Κατάλαβα!': 'Got it!', 'Επιβεβαίωση': 'Confirm', 'Άκυρο': 'Cancel', 'Συνέχεια': 'Continue',
        'Ετοιμαστείτε!': 'Get Ready!', 'Ο online αγώνας ξεκινά…': 'The online match is starting…',
        'Καλή επιτυχία σε όλους τους παίκτες!': 'Good luck to all players!',
        'Καθημερινή επανάληψη βασισμένη στις δικές σου απαντήσεις': 'Daily review based on your answers',
        '⏳ Φόρτωση της προσωπικής σου μελέτης...': '⏳ Loading your personal study...',
        'Βιβλικά Πρόσωπα': 'Bible Characters', 'Βιβλία & Προφητείες': 'Bible Books & Prophecies',
        'Γεγονότα & Θαύματα': 'Events & Miracles', 'Γεωγραφία & Ιστορία': 'Geography & History',
        'Παραβολές & Διδασκαλίες του Ιησού': 'Jesus’ Parables & Teachings',
        'Βιβλικές Αρχές & Χριστιανική Ζωή': 'Bible Principles & Christian Life',
        'Βιβλικά Εδάφια & Αναφορές': 'Bible Verses & References',
        'Όλα τα Επίπεδα': 'All Levels', 'Όλα': 'All',
        '🟢 Εύκολο': '🟢 Easy', '🟡 Μεσαίο': '🟡 Medium', '🔴 Δύσκολο': '🔴 Hard',
        'Εύκολες, μεσαίες & δύσκολες ερωτήσεις': 'A mix of easy, medium, and hard questions',
        'Βασικές βιβλικές γνώσεις (1.0x)': 'Basic Bible knowledge (1.0x)',
        'Για τακτικούς αναγνώστες (1.25x)': 'For regular readers (1.25x)',
        'Βαθιές λεπτομέρειες & προφητείες (1.5x)': 'In-depth details & prophecies (1.5x)',
        'Σωστά!': 'Correct!', 'Σωστά! +': 'Correct! +', 'Όχι ακριβώς — Δείτε τη Γραφή:': 'Not quite — see the Scriptures:',
        'Έληξε ο χρόνος!': 'Time is up!', 'Η σωστή απάντηση καταγράφηκε.': 'Your correct answer was recorded.',
        'Δείτε τη σωστή απάντηση:': 'See the correct answer:',
        'Η απάντησή σου έχει διατηρηθεί. Περιμένουμε τους υπόλοιπους παίκτες…': 'Your answer has been saved. Waiting for the other players…',
        '⏳ Η απάντησή σας καταχωρίστηκε. Περιμένουμε να ολοκληρώσουν και οι υπόλοιποι παίκτες...': '⏳ Your answer has been recorded. Waiting for the other players to finish...',
        'Επόμενη Ερώτηση →': 'Next Question →', '🏆 Δείτε τα Αποτελέσματα →': '🏆 View Results →',
        '📖 Βιβλική αναφορά': '📖 Bible reference', 'Αγία Γραφή': 'Bible',
        'Υπόδειξη Γραφής: Ανατρέξτε στο βιβλίο': 'Scripture hint: Look in the book of',
        'Η σωστή απάντηση είναι:': 'The correct answer is:',
        '✂️ 50:50: Αφαιρέθηκαν 2 λανθασμένες απαντήσεις!': '✂️ 50:50: Two incorrect answers were removed!',
        '⏩ Η ερώτηση αντικαταστάθηκε με νέα!': '⏩ The question was replaced with a new one!',
        'Πρέπει να υπάρχει τουλάχιστον μία επιλεγμένη κατηγορία.': 'At least one category must be selected.',
        'Χωρίς Όριο': 'No Limit', '15 δευτ.': '15 sec', '25 δευτ.': '25 sec', '40 δευτ.': '40 sec',
        'Ερώτηση': 'Question', 'από': 'of', 'π.': 'pts'
    };

    const QUESTION_TYPE_EN = {
        riddle: '🕵️ CHARACTER RIDDLE · ',
        scenario: '💡 PRACTICAL APPLICATION · ',
        true_false: '⚖️ TRUE / FALSE · ',
        fill_blank: '✍️ FILL IN THE BLANK · ',
        image_choice: '🖼️ PICTURE QUESTION · '
    };

    const nodeState = new WeakMap();
    const attributeState = new WeakMap();

    function getSavedLanguage() {
        try {
            return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'el';
        } catch (_) {
            return 'el';
        }
    }

    function replaceBibleBookNames(value) {
        let output = String(value || '');
        const entries = Object.entries(BIBLE_BOOKS).sort((a, b) => b[0].length - a[0].length);
        for (const [greek, english] of entries) {
            const escaped = greek.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            // Bible book names in references are followed by a chapter number, a range, or the end.
            const re = new RegExp(`(^|[\\s·;,(])${escaped}(?=\\s+\\d|$)`, 'g');
            output = output.replace(re, `$1${english}`);
        }
        output = output.replace(/^Ρωμαίους έως Εβραίους$/, 'Romans through Hebrews');
        return output;
    }

    function translateDynamicGreek(value) {
        if (Object.prototype.hasOwnProperty.call(UI_EN, value)) return UI_EN[value];
        let match = value.match(/^Ερώτηση\s+(\d+)\s+από\s+(\d+)$/);
        if (match) return `Question ${match[1]} of ${match[2]}`;
        match = value.match(/^🔥\s*Σερί\s*x(\d+)$/);
        if (match) return `🔥 Streak x${match[1]}`;
        match = value.match(/^(.+?)\s+πόντοι$/);
        if (match) return `${match[1]} points`;
        match = value.match(/^(.+?)\s+π\.$/);
        if (match) return `${match[1]} pts`;
        match = value.match(/^([0-9]+)δ$/);
        if (match) return `${match[1]}s`;
        match = value.match(/^Σωστά!\s*\+(\d+)\s*πόντοι$/);
        if (match) return `Correct! +${match[1]} points`;
        match = value.match(/^📖\s*(.+)$/);
        if (match) return `📖 ${replaceBibleBookNames(match[1])}`;
        if (value.startsWith('Η σωστή απάντηση είναι:')) return value.replace('Η σωστή απάντηση είναι:', 'The correct answer is:');
        if (value.startsWith('Πολλαπλασιαστής:')) return value.replace('Πολλαπλασιαστής:', 'Multiplier:');
        if (value.startsWith('Επιλέξτε βαθμό δυσκολίας')) return value.replace('Επιλέξτε βαθμό δυσκολίας', 'Choose a difficulty level');
        if (value.startsWith('Παίκτες στο Δωμάτιο')) return value.replace('Παίκτες στο Δωμάτιο', 'Players in Room');
        if (value.startsWith('Υπόδειξη Γραφής: Ανατρέξτε στο βιβλίο')) return value.replace('Υπόδειξη Γραφής: Ανατρέξτε στο βιβλίο', 'Scripture hint: Look in the book of');
        if (value.startsWith('Βιβλική αναφορά')) return value.replace('Βιβλική αναφορά', 'Bible reference');
        return value;
    }

    function preserveWhitespaceAndTranslate(value) {
        const leading = (value.match(/^\s*/) || [''])[0];
        const trailing = (value.match(/\s*$/) || [''])[0];
        const core = value.slice(leading.length, value.length - trailing.length || undefined);
        return leading + translateDynamicGreek(core) + trailing;
    }

    function translateTextNode(node, language) {
        const current = node.nodeValue;
        let state = nodeState.get(node);
        if (!state) {
            state = { original: current, lastApplied: null };
            nodeState.set(node, state);
        } else if (state.lastApplied !== null && current !== state.lastApplied) {
            // The app updated this node (for example, the timer) after our last translation.
            state.original = current;
            state.lastApplied = null;
        }
        const desired = language === 'en' ? preserveWhitespaceAndTranslate(state.original) : state.original;
        if (desired !== current) {
            state.lastApplied = desired;
            node.nodeValue = desired;
        } else if (language === 'el') {
            state.lastApplied = null;
        }
    }

    function translateAttribute(element, attribute, language) {
        const current = element.getAttribute(attribute);
        if (current === null) return;
        let stateMap = attributeState.get(element);
        if (!stateMap) {
            stateMap = new Map();
            attributeState.set(element, stateMap);
        }
        let state = stateMap.get(attribute);
        if (!state) {
            state = { original: current, lastApplied: null };
            stateMap.set(attribute, state);
        } else if (state.lastApplied !== null && current !== state.lastApplied) {
            state.original = current;
            state.lastApplied = null;
        }
        const desired = language === 'en' ? translateDynamicGreek(state.original) : state.original;
        if (desired !== current) {
            state.lastApplied = desired;
            element.setAttribute(attribute, desired);
        } else if (language === 'el') {
            state.lastApplied = null;
        }
    }

    function translateDom(language) {
        const root = document.body;
        if (!root) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                const parent = node.parentElement;
                if (!parent || parent.closest('script,style,textarea,code,#btn-language-toggle')) return NodeFilter.FILTER_REJECT;
                if (!/[Α-Ωα-ω]/.test(node.nodeValue) && !nodeState.has(node)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        let node;
        while ((node = walker.nextNode())) translateTextNode(node, language);

        root.querySelectorAll('[title],[placeholder],[aria-label]').forEach(element => {
            if (element.closest('#btn-language-toggle')) return;
            ['title', 'placeholder', 'aria-label'].forEach(attr => translateAttribute(element, attr, language));
        });

        const title = document.querySelector('title');
        if (title) title.textContent = language === 'en'
            ? 'Bible Knowledge Quiz | Daily Bible Challenge'
            : 'Βιβλικό Κουίζ Γνώσεων | Καθημερινή Βιβλική Πρόκληση';
        const description = document.querySelector('meta[name="description"]');
        if (description) description.content = language === 'en'
            ? 'Test your Bible knowledge with daily challenges, solo practice, online multiplayer, and personal study.'
            : 'Δοκίμασε τις βιβλικές σου γνώσεις με καθημερινές προκλήσεις, ατομικό παιχνίδι και online multiplayer.';
    }

    function getLocalizedQuestion(question, language) {
        if (!question || language !== 'en') return { ...question, translationAvailable: true };
        const entry = ALL_EN_QUESTIONS[String(question.id)];
        const base = {
            ...question,
            category: CATEGORIES[question.category] || question.category,
            reference: replaceBibleBookNames(question.reference || '')
        };
        if (!entry) return { ...base, translationAvailable: false };
        return {
            ...base,
            question: entry[0],
            options: entry[1].slice(),
            explanation: entry[2],
            imageAlt: entry[3] || base.imageAlt,
            translationAvailable: true
        };
    }

    function getQuestionTypeLabel(questionType, language) {
        if (language === 'en') return QUESTION_TYPE_EN[questionType] || '';
        return questionType === 'riddle' ? '🕵️ ΓΡΙΦΟΣ ΠΡΟΣΩΠΟΥ · '
            : questionType === 'scenario' ? '💡 ΠΡΑΚΤΙΚΗ ΕΦΑΡΜΟΓΗ · '
            : questionType === 'true_false' ? '⚖️ ΣΩΣΤΟ / ΛΑΘΟΣ · '
            : questionType === 'fill_blank' ? '✍️ ΣΥΜΠΛΗΡΩΣΗ ΚΕΝΟΥ · '
            : questionType === 'image_choice' ? '🖼️ ΕΡΩΤΗΣΗ ΜΕ ΕΙΚΟΝΑ · ' : '';
    }

    function addLanguageButton() {
        const button = document.getElementById('btn-language-toggle');
        if (!button) return;
        button.textContent = window.app?.language === 'en' ? '🇬🇷 Ελληνικά' : '🇬🇧 English';
        button.title = window.app?.language === 'en' ? 'Switch language to Greek' : 'Change language to English';
        button.setAttribute('aria-label', button.title);
    }

    function refreshGameForLanguage(app) {
        if (app.currentView === 'game' && app.activeQuestions?.length) {
            app.renderCurrentQuestion({ restore: true });
        }
        if (app.currentView === 'setup' && typeof app.renderSetupControls === 'function') {
            app.renderSetupControls();
        }
        translateDom(app.language);
        addLanguageButton();
    }

    Object.assign(window.BibleQuizApp.prototype, {
        getLocalizedQuestion(question) {
            return getLocalizedQuestion(question, this.language || 'el');
        },
        getQuestionTypeLabel(questionType) {
            return getQuestionTypeLabel(questionType, this.language || 'el');
        },
        translateUi(value) {
            return this.language === 'en' ? translateDynamicGreek(String(value ?? '')) : String(value ?? '');
        },
        toggleLanguage() {
            this.setLanguage(this.language === 'en' ? 'el' : 'en');
        },
        setLanguage(language) {
            const next = language === 'en' ? 'en' : 'el';
            if (this.language === next) return;
            if (this.currentView === 'game' && !this.hasAnsweredCurrent) {
                this.timerResumeSeconds = Number.isFinite(this.timeLeft) ? this.timeLeft : null;
            }
            this.language = next;
            try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
            document.documentElement.lang = next === 'en' ? 'en' : 'el';
            // Online rooms share question IDs, never a shared display language.
            // Publish this device's locale as presence metadata so the room can
            // show which language each player is using without affecting scoring.
            const onlineMe = this.online?.playersMap?.get(this.online.myId);
            if (onlineMe) {
                onlineMe.language = next;
                this.publishMyRetainedPresence?.()?.catch?.(() => {});
                this.renderOnlinePlayersList?.();
                this.renderScoreboardStrip?.();
            }
            refreshGameForLanguage(this);
        }
    });

    // Load the saved locale before the app's first render and keep newly-rendered UI translated.
    const originalInit = window.BibleQuizApp.prototype.init;
    window.BibleQuizApp.prototype.init = async function(...args) {
        this.language = getSavedLanguage();
        document.documentElement.lang = this.language === 'en' ? 'en' : 'el';
        const button = document.getElementById('btn-language-toggle');
        if (button) button.addEventListener('click', () => this.toggleLanguage());
        addLanguageButton();
        translateDom(this.language);
        const observer = new MutationObserver(() => translateDom(this.language));
        observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
        this._languageObserver = observer;
        const result = await originalInit.apply(this, args);
        translateDom(this.language);
        addLanguageButton();
        return result;
    };

    window.BibleQuizI18N = {
        getLocalizedQuestion,
        replaceBibleBookNames,
        questionTranslationCount: Object.keys(ALL_EN_QUESTIONS).length,
        totalBuiltinQuestions: 2091
    };
})();

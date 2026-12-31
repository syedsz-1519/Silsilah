export type NarratorReliabilityTier =
  | 'mutawatir'
  | 'sahabi'
  | 'thiqah-thabt'
  | 'thiqah'
  | 'saduq'
  | 'review';

export type DossierProvenance = 'curated' | 'ai-grounded';

export interface ScholarVerdict {
  scholar: string;
  era?: string;
  verdict: string;
  note?: string;
}

export interface ParallelMatnRecord {
  id: string;
  collection: string;
  reference: string;
  bookLabel?: string;
  arabicText: string;
  translation: string;
  grading: string;
  reliability: 'mutawatir' | 'sahih' | 'hasan' | 'review';
  isPrimary?: boolean;
  deltaNote: string;
  isnadSummary: string;
  sourceUrl: string;
  sourceType: 'quran' | 'hadith' | 'scholar';
  narratorIds: string[];
  provenance: DossierProvenance;
}

export interface NarratorDossierRecord {
  id: string;
  name: string;
  arabicName: string;
  aliases: string[];
  kunya?: string;
  tabaqah: string;
  lifespanAH: string;
  lifespanCE: string;
  region: string;
  summary: string;
  reliabilityTier: NarratorReliabilityTier;
  reliabilityLabel: string;
  verdicts: ScholarVerdict[];
  collections: string[];
  teachers: Array<{ label: string; narratorId?: string }>;
  students: Array<{ label: string; narratorId?: string }>;
  crossReferenceIds: string[];
  externalUrls?: Array<{ label: string; url: string }>;
  provenance: DossierProvenance;
  checkedAt?: string;
  disclaimer?: string;
}

export const CURATED_PARALLEL_MATN: ParallelMatnRecord[] = [
  {
    id: 'matn-niyyat-bukhari-1',
    collection: 'Sahih al-Bukhari',
    reference: 'Sahih al-Bukhari 1',
    bookLabel: 'Book 1 · Revelation (Kitab al-Wahy)',
    arabicText:
      'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    translation:
      'The reward of deeds depends upon the intentions and every person will get the reward according to what he has intended.',
    grading: 'Sahih · Muttafaq Alayh (Agreed Upon)',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Opening narration of al-Bukhari’s Sahih; uses the plural form “bi-n-niyyat” (by intentions) and frames intention as the defining anchor of outward deeds.',
    isnadSummary:
      'al-Humaydi ← Sufyan ← Yahya ibn Sa‘id ← Muhammad ibn Ibrahim al-Taymi ← ‘Alqamah ibn Waqqas ← ‘Umar ibn al-Khattab',
    sourceUrl: 'https://sunnah.com/bukhari:1',
    sourceType: 'hadith',
    narratorIds: [
      'imam-al-bukhari',
      'umar-ibn-al-khattab',
      'yahya-ibn-said-al-ansari',
      'muhammad-ibn-ibrahim-al-taymi',
    ],
    provenance: 'curated',
  },
  {
    id: 'matn-niyyat-muslim-1907',
    collection: 'Sahih Muslim',
    reference: 'Sahih Muslim 1907a',
    bookLabel: 'Book 33 · The Book on Government (Kitab al-Imarah)',
    arabicText:
      'إِنَّمَا الأَعْمَالُ بِالنِّيَّةِ، وَإِنَّمَا لامْرِئٍ مَا نَوَى',
    translation:
      'Deeds (their correctness and rewards) depend upon intentions, and every person gets but what he has intended.',
    grading: 'Sahih · Muttafaq Alayh (Agreed Upon)',
    reliability: 'sahih',
    deltaNote:
      'Parallel wording in Muslim uses the singular “bi-n-niyyah” (by intention) and omits the definite article on “li-mri’in” — conveying identical legal and spiritual meaning.',
    isnadSummary:
      'Yahya ibn Sa‘id al-Ansari ← Muhammad ibn Ibrahim al-Taymi ← ‘Alqamah ibn Waqqas ← ‘Umar ibn al-Khattab',
    sourceUrl: 'https://sunnah.com/muslim:1907a',
    sourceType: 'hadith',
    narratorIds: [
      'imam-muslim',
      'umar-ibn-al-khattab',
      'yahya-ibn-said-al-ansari',
      'muhammad-ibn-ibrahim-al-taymi',
    ],
    provenance: 'curated',
  },
  {
    id: 'matn-niyyat-tirmidhi-1647',
    collection: 'Jami‘ at-Tirmidhi',
    reference: 'Jami‘ at-Tirmidhi 1647',
    bookLabel: 'Book 22 · Virtues of Jihad',
    arabicText:
      'إِنَّمَا الأَعْمَالُ بِالنِّيَّةِ وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    translation:
      'Actions are but by intention, and every man shall have only what he intended.',
    grading: 'Hasan Sahih (at-Tirmidhi)',
    reliability: 'sahih',
    deltaNote:
      'Combines Muslim’s singular “bi-n-niyyah” with al-Bukhari’s “li-kulli mri’in”, graded Hasan Sahih by Imam at-Tirmidhi.',
    isnadSummary:
      'al-Tirmidhi ← Malik / Sufyan lineage via Yahya ibn Sa‘id ← Muhammad ibn Ibrahim ← ‘Alqamah ← ‘Umar ibn al-Khattab',
    sourceUrl: 'https://sunnah.com/tirmidhi:1647',
    sourceType: 'hadith',
    narratorIds: [
      'imam-al-tirmidhi',
      'malik-ibn-anas',
      'umar-ibn-al-khattab',
      'yahya-ibn-said-al-ansari',
    ],
    provenance: 'curated',
  },
  {
    id: 'matn-niyyat-abudawud-2201',
    collection: 'Sunan Abi Dawud',
    reference: 'Sunan Abi Dawud 2201',
    bookLabel: 'Book 13 · Divorce (Kitab at-Talaq)',
    arabicText:
      'الأَعْمَالُ بِالنِّيَّةِ وَلِكُلِّ امْرِئٍ مَا نَوَى',
    translation:
      'Actions are to be judged only by intentions, and a person will have only what he intended.',
    grading: 'Sahih',
    reliability: 'sahih',
    deltaNote:
      'Placed under jurisprudence of divorce to illustrate how the same core narration anchors both devotional worship and legal rulings.',
    isnadSummary:
      'Abu Dawud ← via Yahya ibn Sa‘id al-Ansari ← Muhammad ibn Ibrahim ← ‘Alqamah ← ‘Umar ibn al-Khattab',
    sourceUrl: 'https://sunnah.com/abudawud:2201',
    sourceType: 'hadith',
    narratorIds: [
      'imam-abu-dawud',
      'umar-ibn-al-khattab',
      'yahya-ibn-said-al-ansari',
    ],
    provenance: 'curated',
  },
  {
    id: 'matn-knowledge-muslim-2699',
    collection: 'Sahih Muslim',
    reference: 'Sahih Muslim 2699a',
    bookLabel: 'Book 48 · Remembrance, Supplication & Repentance',
    arabicText:
      'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    translation:
      'Whoever follows a path in pursuit of knowledge, Allah will make easy for him a path to Paradise.',
    grading: 'Sahih (Muslim)',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Recorded in full inside Sahih Muslim with the phrasing “sahhala Allahu lahu bihi” (Allah makes easy for him through it).',
    isnadSummary:
      'Muslim ← Yahya ibn Yahya ← Abu Mu‘awiyah ← al-A‘mash ← Abu Salih ← Abu Hurairah',
    sourceUrl: 'https://sunnah.com/muslim:2699a',
    sourceType: 'hadith',
    narratorIds: ['imam-muslim', 'abu-hurairah'],
    provenance: 'curated',
  },
  {
    id: 'matn-knowledge-abudawud-3641',
    collection: 'Sunan Abi Dawud',
    reference: 'Sunan Abi Dawud 3641',
    bookLabel: 'Book 26 · Knowledge (Kitab al-‘Ilm)',
    arabicText:
      'مَنْ سَلَكَ طَرِيقًا يَطْلُبُ فِيهِ عِلْمًا سَلَكَ اللَّهُ بِهِ طَرِيقًا مِنْ طُرُقِ الْجَنَّةِ',
    translation:
      'If anyone travels on a road in search of knowledge, Allah will cause him to travel on one of the roads of Paradise.',
    grading: 'Sahih (via parallel witnesses)',
    reliability: 'sahih',
    deltaNote:
      'Parallel chain via Abu al-Darda’ uses “yatlubu” (seeks) and “salaka Allahu bihi tariqan min turuq al-jannah”, reinforcing the Abu Hurairah transmission.',
    isnadSummary: 'Abu Dawud ← via Kathir ibn Qays ← Abu al-Darda’',
    sourceUrl: 'https://sunnah.com/abudawud:3641',
    sourceType: 'hadith',
    narratorIds: ['imam-abu-dawud', 'imam-al-tirmidhi', 'imam-ibn-majah'],
    provenance: 'curated',
  },
  {
    id: 'matn-ihsan-bukhari-50',
    collection: 'Sahih al-Bukhari',
    reference: 'Sahih al-Bukhari 50',
    bookLabel: 'Book 2 · Belief (Kitab al-Iman)',
    arabicText:
      'أَنْ تَعْبُدَ اللَّهَ كَأَنَّكَ تَرَاهُ، فَإِنْ لَمْ تَكُنْ تَرَاهُ فَإِنَّهُ يَرَاكَ',
    translation:
      'To worship Allah as if you see Him, and if you cannot achieve this state of devotion, then you must consider that He is looking at you.',
    grading: 'Sahih · Muttafaq Alayh',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Part of the celebrated Hadith of Jibril narrated in Bukhari via Abu Hurairah; defines Ihsaan as spiritual presence and excellence.',
    isnadSummary:
      'al-Bukhari ← Musaddad ← Isma‘il ibn Ibrahim ← Abu Hayyan al-Taymi ← Abu Zur‘ah ← Abu Hurairah',
    sourceUrl: 'https://sunnah.com/bukhari:50',
    sourceType: 'hadith',
    narratorIds: ['imam-al-bukhari', 'abu-hurairah'],
    provenance: 'curated',
  },
  {
    id: 'matn-ihsan-muslim-8a',
    collection: 'Sahih Muslim',
    reference: 'Sahih Muslim 8a',
    bookLabel: 'Book 1 · Faith (Kitab al-Iman)',
    arabicText:
      'قَالَ: فَأَخْبِرْنِي عَنِ الإِحْسَانِ. قَالَ: أَنْ تَعْبُدَ اللَّهَ كَأَنَّكَ تَرَاهُ فَإِنْ لَمْ تَكُنْ تَرَاهُ فَإِنَّهُ يَرَاكَ',
    translation:
      'He said: Tell me about Ihsan. He replied: That you worship Allah as though you see Him, for though you see Him not, verily He sees you.',
    grading: 'Sahih (Muslim)',
    reliability: 'sahih',
    deltaNote:
      'Opening narration of Sahih Muslim via ‘Umar ibn al-Khattab through ‘Abdullah ibn ‘Umar, adding the rich dialogue setting with Jibril.',
    isnadSummary:
      'Muslim ← Abu Khaythamah ← via Yahya ibn Ya‘mar ← ‘Abdullah ibn ‘Umar ← ‘Umar ibn al-Khattab',
    sourceUrl: 'https://sunnah.com/muslim:8a',
    sourceType: 'hadith',
    narratorIds: ['imam-muslim', 'umar-ibn-al-khattab', 'abdullah-ibn-umar'],
    provenance: 'curated',
  },
  {
    id: 'matn-quran-20-114',
    collection: 'Al-Quran al-Kareem',
    reference: 'Surah Ta-Ha (20:114)',
    bookLabel: 'Hafs ‘an ‘Asim · Uthmani Script',
    arabicText: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    translation: 'And say, “My Lord, increase me in knowledge.”',
    grading: 'Mutawatir · Definitive Revelation',
    reliability: 'mutawatir',
    isPrimary: true,
    deltaNote:
      'Preserved verbatim across all canonical Qira’at with uninterrupted mass transmission (tawatur); Hafs ‘an ‘Asim represents the most widely recited orthographic reading.',
    isnadSummary:
      'Prophet Muhammad ﷺ ← ‘Abdullah ibn Mas‘ud / ‘Uthman / ‘Ali / Zayd / Ubayy ← Abu ‘Abd al-Rahman al-Sulami ← ‘Asim ibn Abi al-Najud ← Hafs ibn Sulayman',
    sourceUrl: 'https://quran.com/20/114',
    sourceType: 'quran',
    narratorIds: ['asim-ibn-abi-al-najud', 'hafs-ibn-sulayman'],
    provenance: 'curated',
  },
  {
    id: 'matn-quran-94-5',
    collection: 'Al-Quran al-Kareem',
    reference: 'Surah Ash-Sharh (94:5–6)',
    bookLabel: 'Hafs ‘an ‘Asim · Uthmani Script',
    arabicText: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    translation:
      'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    grading: 'Mutawatir · Definitive Revelation',
    reliability: 'mutawatir',
    deltaNote:
      'Classical exegetes such as Ibn ‘Abbas noted the definite “al-‘usr” (the hardship) paired twice with indefinite “yusran” (ease), emphasizing enduring relief.',
    isnadSummary:
      'Prophet Muhammad ﷺ ← Sahabah ← Abu ‘Abd al-Rahman al-Sulami ← ‘Asim ibn Abi al-Najud ← Hafs ibn Sulayman',
    sourceUrl: 'https://quran.com/94/5',
    sourceType: 'quran',
    narratorIds: [
      'asim-ibn-abi-al-najud',
      'hafs-ibn-sulayman',
      'abdullah-ibn-abbas',
    ],
    provenance: 'curated',
  },
  {
    id: 'matn-aisha-excellence-bukhari-3447',
    collection: 'Sahih al-Bukhari',
    reference: 'Sahih al-Bukhari 5027',
    bookLabel: 'Book 66 · Virtues of the Quran',
    arabicText: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    translation:
      'The best among you are those who learn the Quran and teach it.',
    grading: 'Sahih (al-Bukhari)',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Transmitted through ‘Uthman ibn ‘Affan via Abu ‘Abd al-Rahman al-Sulami (the very teacher of ‘Asim ibn Abi al-Najud), linking recitation preservation directly to ethical teaching.',
    isnadSummary:
      'al-Bukhari ← Hajjaj ibn Minhal ← Shu‘bah ← ‘Alqamah ibn Marthad ← Sa‘d ibn ‘Ubaydah ← Abu ‘Abd al-Rahman al-Sulami ← ‘Uthman ibn ‘Affan',
    sourceUrl: 'https://sunnah.com/bukhari:5027',
    sourceType: 'hadith',
    narratorIds: ['imam-al-bukhari', 'asim-ibn-abi-al-najud'],
    provenance: 'curated',
  },
  {
    id: 'matn-aisha-deeds-bukhari-6464',
    collection: 'Sahih al-Bukhari',
    reference: 'Sahih al-Bukhari 6464',
    bookLabel: 'Book 81 · Heart-Softening Traditions (Kitab al-Riqaq)',
    arabicText:
      'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ',
    translation:
      'The most beloved deeds to Allah are those done consistently, even if they are small.',
    grading: 'Sahih · Muttafaq Alayh',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Narrated by ‘A’ishah (ra); mirrored in Sahih Muslim 783b with “adwamuha wa in qalla”, emphasizing steady discipline in spiritual practice and teaching.',
    isnadSummary:
      'al-Bukhari ← ‘Abd al-‘Aziz ← Ibrahim ibn Sa‘d ← Hisham ibn ‘Urwah ← ‘Urwah ibn al-Zubayr ← ‘A’ishah bint Abi Bakr',
    sourceUrl: 'https://sunnah.com/bukhari:6464',
    sourceType: 'hadith',
    narratorIds: ['imam-al-bukhari', 'imam-muslim', 'aisha-bint-abi-bakr'],
    provenance: 'curated',
  },
  {
    id: 'matn-anas-facilitation-bukhari-69',
    collection: 'Sahih al-Bukhari',
    reference: 'Sahih al-Bukhari 69',
    bookLabel: 'Book 3 · Knowledge (Kitab al-‘Ilm)',
    arabicText:
      'يَسِّرُوا وَلاَ تُعَسِّرُوا، وَبَشِّرُوا وَلاَ تُنَفِّرُوا',
    translation:
      'Make things easy and do not make them difficult; give glad tidings and do not repel people.',
    grading: 'Sahih · Muttafaq Alayh',
    reliability: 'sahih',
    isPrimary: true,
    deltaNote:
      'Foundational pedagogical principle transmitted by Anas ibn Malik; parallel report in Sahih Muslim 1734a uses “bashshiru wa la tunaffiru”.',
    isnadSummary: 'al-Bukhari ← Muhammad ibn Bashshar ← Yahya ← Shu‘bah ← Abu al-Tayyah ← Anas ibn Malik',
    sourceUrl: 'https://sunnah.com/bukhari:69',
    sourceType: 'hadith',
    narratorIds: ['imam-al-bukhari', 'imam-muslim', 'anas-ibn-malik'],
    provenance: 'curated',
  },
];

export const CURATED_NARRATORS: NarratorDossierRecord[] = [
  {
    id: 'hafs-ibn-sulayman',
    name: 'Hafs ibn Sulayman al-Kufi',
    arabicName: 'حَفْصُ بْنُ سُلَيْمَانَ الْكُوفِيّ',
    aliases: ['hafs', 'hafs an asim', 'uthmani script', 'hafs ibn sulayman'],
    kunya: 'Abu ‘Umar',
    tabaqah: 'Qira’at Transmitter · Kufa',
    lifespanAH: '90 – 180 AH',
    lifespanCE: '709 – 796 CE',
    region: 'Kufa & Baghdad',
    summary:
      'Foremost transmitter (rawi) of the canonical Quranic recitation of Imam ‘Asim ibn Abi al-Najud. Classical scholars of Qira’at recognized his exact precision in Quranic recitation (dabt al-huruf), noting that he studied every letter directly from his stepfather ‘Asim.',
    reliabilityTier: 'mutawatir',
    reliabilityLabel: 'Canonical Mutawatir Qira’at Transmitter',
    verdicts: [
      {
        scholar: 'Imam al-Dhahabi',
        era: 'd. 748 AH',
        verdict: 'Authoritative in Qira’at (Thabt fi al-Qira’ah)',
        note: 'Distinguished precision in Quranic recitation transmission even where hadith critics exercised caution on non-Quranic reports.',
      },
      {
        scholar: 'Ibn al-Jazari',
        era: 'd. 833 AH',
        verdict: 'Leading transmitter of ‘Asim',
        note: 'Documented his unbroken chain reaching ‘Ali ibn Abi Talib (ra) via Abu ‘Abd al-Rahman al-Sulami.',
      },
    ],
    collections: ['Al-Quran al-Kareem (Hafs ‘an ‘Asim)', 'Qira’at al-‘Ashr'],
    teachers: [{ label: '‘Asim ibn Abi al-Najud', narratorId: 'asim-ibn-abi-al-najud' }],
    students: [{ label: '‘Ubayd ibn al-Sabbah' }, { label: '‘Amr ibn al-Sabbah' }],
    crossReferenceIds: ['matn-quran-20-114', 'matn-quran-94-5'],
    externalUrls: [{ label: 'Quran.com', url: 'https://quran.com' }],
    provenance: 'curated',
  },
  {
    id: 'asim-ibn-abi-al-najud',
    name: '‘Asim ibn Abi al-Najud al-Asadi',
    arabicName: 'عَاصِمُ بْنُ أَبِي النَّجُودِ الأَسَدِيّ',
    aliases: ['asim', 'imam asim', 'asim ibn abi al-najud'],
    kunya: 'Abu Bakr',
    tabaqah: 'Tabi‘i · One of the Seven Readers (al-Qurra’ as-Sab‘ah)',
    lifespanAH: 'd. 127 AH',
    lifespanCE: 'd. 745 CE',
    region: 'Kufa',
    summary:
      'Master Imam of Quranic recitation in Kufa who received his readings from Abu ‘Abd al-Rahman al-Sulami (student of ‘Ali and ‘Uthman) and Zirr ibn Hubaysh (student of Ibn Mas‘ud). His recitation forms the primary backbone of Hafs ‘an ‘Asim and Shu‘bah ‘an ‘Asim.',
    reliabilityTier: 'saduq',
    reliabilityLabel: 'Imam in Qira’at · Saduq in Hadith',
    verdicts: [
      {
        scholar: 'Imam Ahmad ibn Hanbal',
        era: 'd. 241 AH',
        verdict: 'Righteous, trustworthy in recitation',
        note: '“A righteous man, good and trustworthy; his recitation is preferred by me.”',
      },
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Saduq (truthful), master of Qira’at',
        note: 'Taqrib al-Tahdhib.',
      },
    ],
    collections: ['Al-Quran al-Kareem (Seven Qira’at)', 'Sunan Works'],
    teachers: [
      { label: 'Abu ‘Abd al-Rahman al-Sulami' },
      { label: 'Zirr ibn Hubaysh' },
    ],
    students: [
      { label: 'Hafs ibn Sulayman', narratorId: 'hafs-ibn-sulayman' },
      { label: 'Shu‘bah ibn ‘Ayyash' },
    ],
    crossReferenceIds: ['matn-quran-20-114', 'matn-aisha-excellence-bukhari-3447'],
    externalUrls: [{ label: 'Quran.com', url: 'https://quran.com' }],
    provenance: 'curated',
  },
  {
    id: 'umar-ibn-al-khattab',
    name: '‘Umar ibn al-Khattab',
    arabicName: 'عُمَرُ بْنُ الْخَطَّابِ رضي الله عنه',
    aliases: ['umar', 'omar', 'al-faruq', 'umar ibn al-khattab'],
    kunya: 'Abu Hafs · al-Faruq',
    tabaqah: 'Sahabi (Companion) · Second Rightly Guided Caliph',
    lifespanAH: '40 BH – 23 AH',
    lifespanCE: '584 – 644 CE',
    region: 'Makkah & Madinah',
    summary:
      'Close Companion and second Caliph of Islam. Famous for his deep care in authenticating Prophetic reports and for transmitting two of the foundational pillars of Islamic teaching: the Hadith of Intentions and the Hadith of Jibril.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabi · Unanimously ‘Adl (Upright)',
    verdicts: [
      {
        scholar: 'Consensus of Ahl al-Hadith',
        verdict: '‘Adl (Upright Companion)',
        note: 'All Companions are upheld as upright transmitters in classical Sunni hadith methodology (al-sahabah kulluhum ‘udul).',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Muwatta Malik', 'Musnad Ahmad'],
    teachers: [{ label: 'Prophet Muhammad ﷺ' }],
    students: [
      { label: '‘Abdullah ibn ‘Umar', narratorId: 'abdullah-ibn-umar' },
      { label: '‘Abdullah ibn ‘Abbas', narratorId: 'abdullah-ibn-abbas' },
      { label: '‘Alqamah ibn Waqqas' },
    ],
    crossReferenceIds: [
      'matn-niyyat-bukhari-1',
      'matn-niyyat-muslim-1907',
      'matn-ihsan-muslim-8a',
    ],
    externalUrls: [{ label: 'Sunnah.com · Bukhari 1', url: 'https://sunnah.com/bukhari:1' }],
    provenance: 'curated',
  },
  {
    id: 'abu-hurairah',
    name: 'Abu Hurairah (‘Abd al-Rahman ibn Sakhr)',
    arabicName: 'أَبُو هُرَيْرَةَ رضي الله عنه',
    aliases: ['abu hurairah', 'abu hurayrah', 'abd al-rahman ibn sakhr'],
    kunya: 'Abu Hurairah',
    tabaqah: 'Sahabi (Companion)',
    lifespanAH: 'c. 19 BH – 59 AH',
    lifespanCE: 'c. 603 – 679 CE',
    region: 'Yemen & Madinah',
    summary:
      'Dedicated student of the Prophet ﷺ from Ahl al-Suffah and the most prolific narrator of Prophetic traditions. Scholars preserve thousands of unique and corroborated chains through his devoted memorization and vast circle of Madinan students.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabi · Unanimously ‘Adl (Upright)',
    verdicts: [
      {
        scholar: 'Imam al-Bukhari',
        era: 'd. 256 AH',
        verdict: 'Foremost memorizer among his generation',
        note: 'Over 800 Companions and Tabi‘un transmitted hadith from him.',
      },
      {
        scholar: 'Imam al-Shafi‘i',
        era: 'd. 204 AH',
        verdict: 'Highest memorization of his time',
        note: 'Recognized for devoted study beside the Prophet ﷺ.',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [{ label: 'Prophet Muhammad ﷺ' }],
    students: [
      { label: 'Abu Salih al-Samman' },
      { label: 'Sa‘id ibn al-Musayyib' },
      { label: 'Hammam ibn Munabbih' },
    ],
    crossReferenceIds: ['matn-knowledge-muslim-2699', 'matn-ihsan-bukhari-50'],
    externalUrls: [
      { label: 'Sunnah.com · Muslim 2699a', url: 'https://sunnah.com/muslim:2699a' },
    ],
    provenance: 'curated',
  },
  {
    id: 'aisha-bint-abi-bakr',
    name: '‘A’ishah bint Abi Bakr',
    arabicName: 'عَائِشَةُ بِنْتُ أَبِي بَكْرٍ رضي الله عنها',
    aliases: ['aisha', 'ayesha', 'umm al-muminin', 'aisha bint abi bakr'],
    kunya: 'Umm ‘Abdillah · Umm al-Mu’minin',
    tabaqah: 'Sahabiyyah · Jurist & Leading Scholar of Madinah',
    lifespanAH: 'c. 9 BH – 58 AH',
    lifespanCE: 'c. 613 – 678 CE',
    region: 'Makkah & Madinah',
    summary:
      'Mother of the Believers and one of the greatest jurists, exegetes, and hadith scholars in Islamic history. Preserved intimate Prophetic guidance on character, family law, worship, and critical verification of narrations against the Quran.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabiyyah · Unanimously ‘Adl',
    verdicts: [
      {
        scholar: 'Imam al-Zuhri',
        era: 'd. 124 AH',
        verdict: 'Unmatched breadth of sacred knowledge',
        note: '“If the knowledge of ‘A’ishah were gathered against all women of her era, hers would surpass.”',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [{ label: 'Prophet Muhammad ﷺ' }],
    students: [
      { label: '‘Urwah ibn al-Zubayr' },
      { label: 'al-Qasim ibn Muhammad' },
      { label: '‘Amrah bint ‘Abd al-Rahman' },
    ],
    crossReferenceIds: ['matn-aisha-deeds-bukhari-6464'],
    externalUrls: [
      { label: 'Sunnah.com · Bukhari 6464', url: 'https://sunnah.com/bukhari:6464' },
    ],
    provenance: 'curated',
  },
  {
    id: 'abdullah-ibn-abbas',
    name: '‘Abdullah ibn ‘Abbas',
    arabicName: 'عَبْدُ اللَّهِ بْنُ عَبَّاسٍ رضي الله عنهما',
    aliases: ['ibn abbas', 'abdullah ibn abbas', 'habr al-ummah'],
    kunya: 'Abu al-‘Abbas · Tarjuman al-Quran',
    tabaqah: 'Sahabi · Premier Exegete of the Quran',
    lifespanAH: '3 BH – 68 AH',
    lifespanCE: '619 – 687 CE',
    region: 'Madinah, Makkah & Ta’if',
    summary:
      'Cousin of the Prophet ﷺ for whom the Prophet prayed for deep comprehension of religion and Quranic interpretation. Anchors foundational lines of Tafsir, jurisprudence, and Prophetic traditions in Makkah.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabi · Unanimously ‘Adl',
    verdicts: [
      {
        scholar: '‘Umar ibn al-Khattab',
        era: 'd. 23 AH',
        verdict: 'Recognized senior jurist despite youth',
        note: 'Seated alongside the elders of Badr for consultation.',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Classical Tafsir Archives'],
    teachers: [
      { label: 'Prophet Muhammad ﷺ' },
      { label: '‘Umar ibn al-Khattab', narratorId: 'umar-ibn-al-khattab' },
    ],
    students: [
      { label: 'Mujahid ibn Jabr' },
      { label: '‘Ikrimah' },
      { label: 'Sa‘id ibn Jubayr' },
    ],
    crossReferenceIds: ['matn-quran-94-5'],
    provenance: 'curated',
  },
  {
    id: 'abdullah-ibn-umar',
    name: '‘Abdullah ibn ‘Umar',
    arabicName: 'عَبْدُ اللَّهِ بْنُ عُمَرَ رضي الله عنهما',
    aliases: ['ibn umar', 'abdullah ibn umar', 'golden chain'],
    kunya: 'Abu ‘Abd al-Rahman',
    tabaqah: 'Sahabi · Anchor of the Golden Chain',
    lifespanAH: '10 BH – 73 AH',
    lifespanCE: '613 – 693 CE',
    region: 'Madinah',
    summary:
      'Renowned for scrupulous fidelity to Prophetic wording and practice. His transmission via Nafi‘ and Imam Malik forms what Imam al-Bukhari hailed as the “Golden Chain” (Silsilat al-Dhahab) of hadith authenticity.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabi · Unanimously ‘Adl',
    verdicts: [
      {
        scholar: 'Imam al-Bukhari',
        era: 'd. 256 AH',
        verdict: 'Most authentic chain: Malik ← Nafi‘ ← Ibn ‘Umar',
        note: 'Regarded as the pinnacle of unbroken scholarly transmission.',
      },
    ],
    collections: ['Muwatta Malik', 'Sahih al-Bukhari', 'Sahih Muslim'],
    teachers: [
      { label: 'Prophet Muhammad ﷺ' },
      { label: '‘Umar ibn al-Khattab', narratorId: 'umar-ibn-al-khattab' },
    ],
    students: [
      { label: 'Nafi‘ Mawla Ibn ‘Umar', narratorId: 'nafi-mawla-ibn-umar' },
      { label: 'Salim ibn ‘Abdillah' },
    ],
    crossReferenceIds: ['matn-ihsan-muslim-8a'],
    provenance: 'curated',
  },
  {
    id: 'anas-ibn-malik',
    name: 'Anas ibn Malik',
    arabicName: 'أَنَسُ بْنُ مَالِكٍ رضي الله عنه',
    aliases: ['anas', 'anas ibn malik'],
    kunya: 'Abu Hamzah',
    tabaqah: 'Sahabi · Attendant of the Prophet ﷺ',
    lifespanAH: '10 BH – 93 AH',
    lifespanCE: '612 – 712 CE',
    region: 'Madinah & Basrah',
    summary:
      'Served the Prophet ﷺ closely for ten years in Madinah and later taught a vast generation of Tabi‘un in Basrah. His reports vividly preserve Prophetic gentleness, mercy, and educational wisdom.',
    reliabilityTier: 'sahabi',
    reliabilityLabel: 'Sahabi · Unanimously ‘Adl',
    verdicts: [
      {
        scholar: 'Consensus of Ahl al-Hadith',
        verdict: '‘Adl · Major Basran anchor',
        note: 'Over 2,000 narrations attributed across canonical collections.',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [{ label: 'Prophet Muhammad ﷺ' }],
    students: [
      { label: 'Ibn Shihab al-Zuhri', narratorId: 'ibn-shihab-al-zuhri' },
      { label: 'Thabit al-Bunani' },
      { label: 'Qatadah' },
    ],
    crossReferenceIds: ['matn-anas-facilitation-bukhari-69'],
    provenance: 'curated',
  },
  {
    id: 'nafi-mawla-ibn-umar',
    name: 'Nafi‘ Mawla Ibn ‘Umar',
    arabicName: 'نَافِعٌ مَوْلَى ابْنِ عُمَرَ',
    aliases: ['nafi', 'nafi mawla ibn umar'],
    kunya: 'Abu ‘Abdillah',
    tabaqah: 'Tabi‘i · Senior Jurist of Madinah',
    lifespanAH: 'd. 117 AH',
    lifespanCE: 'd. 735 CE',
    region: 'Madinah',
    summary:
      'Freedman and closest disciple of ‘Abdullah ibn ‘Umar for thirty years. Served as teacher to Imam Malik and key link in al-Bukhari’s famed Golden Chain.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Thiqah Thabt (Firmly Reliable)',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Thiqah Thabt, Faqih, Mashhur',
        note: 'Taqrib al-Tahdhib.',
      },
      {
        scholar: 'Yahya ibn Ma‘in',
        era: 'd. 233 AH',
        verdict: 'Highest authority on Ibn ‘Umar',
        note: 'Preferred over nearly all other transmitters of his tier.',
      },
    ],
    collections: ['Muwatta Malik', 'Sahih al-Bukhari', 'Sahih Muslim'],
    teachers: [{ label: '‘Abdullah ibn ‘Umar', narratorId: 'abdullah-ibn-umar' }],
    students: [
      { label: 'Malik ibn Anas', narratorId: 'malik-ibn-anas' },
      { label: '‘Ubaydullah ibn ‘Umar' },
    ],
    crossReferenceIds: ['matn-niyyat-bukhari-1'],
    provenance: 'curated',
  },
  {
    id: 'ibn-shihab-al-zuhri',
    name: 'Muhammad ibn Muslim ibn Shihab al-Zuhri',
    arabicName: 'مُحَمَّدُ بْنُ شِهَابٍ الزُّهْرِيّ',
    aliases: ['al-zuhri', 'zuhri', 'ibn shihab'],
    kunya: 'Abu Bakr',
    tabaqah: 'Minor Tabi‘i · Early Compiler of Hadith',
    lifespanAH: '58 – 124 AH',
    lifespanCE: '678 – 742 CE',
    region: 'Madinah & Sham',
    summary:
      'Pioneering historian, jurist, and one of the first scholars tasked with systematically compiling Prophetic traditions in writing. Central junction connecting Madinan Companions to Malik, Sufyan, and the great six collections.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Thiqah Thabt · Hafiz',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Al-Faqih al-Hafiz, universally agreed upon for mastery',
        note: 'Taqrib al-Tahdhib.',
      },
    ],
    collections: ['Muwatta Malik', 'Sahih al-Bukhari', 'Sahih Muslim'],
    teachers: [
      { label: 'Anas ibn Malik', narratorId: 'anas-ibn-malik' },
      { label: 'Sa‘id ibn al-Musayyib' },
      { label: '‘Urwah ibn al-Zubayr' },
    ],
    students: [
      { label: 'Malik ibn Anas', narratorId: 'malik-ibn-anas' },
      { label: 'Sufyan ibn ‘Uyaynah' },
    ],
    crossReferenceIds: ['matn-anas-facilitation-bukhari-69'],
    provenance: 'curated',
  },
  {
    id: 'yahya-ibn-said-al-ansari',
    name: 'Yahya ibn Sa‘id al-Ansari',
    arabicName: 'يَحْيَى بْنُ سَعِيدٍ الأَنْصَارِيّ',
    aliases: ['yahya ibn said', 'yahya al-ansari'],
    kunya: 'Abu Sa‘id',
    tabaqah: 'Tabi‘i · Judge of Madinah',
    lifespanAH: 'd. 143 AH',
    lifespanCE: 'd. 760 CE',
    region: 'Madinah & Iraq',
    summary:
      'Respected Madinan jurist and judge through whom the celebrated Hadith of Intentions spread widely from a single chain (gharib) into dozens of famous disciples across Iraq, Hijaz, and Sham.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Thiqah Thabt (Firmly Reliable)',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Thiqah Thabt',
        note: 'Taqrib al-Tahdhib.',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [
      {
        label: 'Muhammad ibn Ibrahim al-Taymi',
        narratorId: 'muhammad-ibn-ibrahim-al-taymi',
      },
    ],
    students: [
      { label: 'Malik ibn Anas', narratorId: 'malik-ibn-anas' },
      { label: 'Sufyan al-Thawri', narratorId: 'sufyan-al-thawri' },
    ],
    crossReferenceIds: ['matn-niyyat-bukhari-1', 'matn-niyyat-muslim-1907'],
    provenance: 'curated',
  },
  {
    id: 'muhammad-ibn-ibrahim-al-taymi',
    name: 'Muhammad ibn Ibrahim al-Taymi',
    arabicName: 'مُحَمَّدُ بْنُ إِبْرَاهِيمَ التَّيْمِيّ',
    aliases: ['muhammad ibn ibrahim', 'al-taymi'],
    kunya: 'Abu ‘Abdillah',
    tabaqah: 'Tabi‘i · Madinah',
    lifespanAH: 'd. 120 AH',
    lifespanCE: 'd. 738 CE',
    region: 'Madinah',
    summary:
      'Early Madinan transmitter bridging ‘Alqamah ibn Waqqas al-Laythi to Yahya ibn Sa‘id al-Ansari in the singular early chain of the Hadith of Intentions.',
    reliabilityTier: 'thiqah',
    reliabilityLabel: 'Thiqah (Trustworthy)',
    verdicts: [
      {
        scholar: 'Imam Ahmad ibn Hanbal',
        era: 'd. 241 AH',
        verdict: 'La ba’sa bihi (Sound & trustworthy)',
      },
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Thiqah',
        note: 'Taqrib al-Tahdhib.',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [{ label: '‘Alqamah ibn Waqqas al-Laythi' }],
    students: [
      { label: 'Yahya ibn Sa‘id al-Ansari', narratorId: 'yahya-ibn-said-al-ansari' },
    ],
    crossReferenceIds: ['matn-niyyat-bukhari-1'],
    provenance: 'curated',
  },
  {
    id: 'malik-ibn-anas',
    name: 'Imam Malik ibn Anas',
    arabicName: 'الإِمَامُ مَالِكُ بْنُ أَنَسٍ',
    aliases: ['malik', 'imam malik', 'muwatta', 'malik ibn anas'],
    kunya: 'Abu ‘Abdillah · Imam Dar al-Hijrah',
    tabaqah: 'Tabi‘ al-Tabi‘in · Founder of Maliki School',
    lifespanAH: '93 – 179 AH',
    lifespanCE: '711 – 795 CE',
    region: 'Madinah',
    summary:
      'Scholar of Madinah and author of al-Muwatta, one of the earliest surviving compendiums of hadith and jurisprudence. Renowned for rigorous narrator vetting and deep reverence while teaching Prophetic traditions.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Thiqah Thabt · Hujjah',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Ra’s al-Mutqinīn (Head of the meticulous masters)',
      },
      {
        scholar: 'Imam al-Shafi‘i',
        era: 'd. 204 AH',
        verdict: 'The star among scholars when hadith is mentioned',
      },
    ],
    collections: ['Muwatta Malik', 'Sahih al-Bukhari', 'Sahih Muslim'],
    teachers: [
      { label: 'Nafi‘ Mawla Ibn ‘Umar', narratorId: 'nafi-mawla-ibn-umar' },
      { label: 'Ibn Shihab al-Zuhri', narratorId: 'ibn-shihab-al-zuhri' },
      { label: 'Yahya ibn Sa‘id al-Ansari', narratorId: 'yahya-ibn-said-al-ansari' },
    ],
    students: [{ label: 'Imam al-Shafi‘i' }, { label: '‘Abdullah ibn Wahb' }],
    crossReferenceIds: ['matn-niyyat-tirmidhi-1647'],
    externalUrls: [{ label: 'Sunnah.com · Muwatta', url: 'https://sunnah.com/malik' }],
    provenance: 'curated',
  },
  {
    id: 'sufyan-al-thawri',
    name: 'Sufyan al-Thawri',
    arabicName: 'سُفْيَانُ الثَّوْرِيّ',
    aliases: ['sufyan', 'sufyan al-thawri', 'al-thawri'],
    kunya: 'Abu ‘Abdillah · Amir al-Mu’minin fi al-Hadith',
    tabaqah: 'Tabi‘ al-Tabi‘in · Kufa',
    lifespanAH: '97 – 161 AH',
    lifespanCE: '716 – 778 CE',
    region: 'Kufa & Basrah',
    summary:
      'Eminent Kufan hadith master, jurist, and ascetic celebrated for both prodigious memory and unwavering moral integrity.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Thiqah Hafiz Faqih',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Thiqah Hafiz Faqih ‘Abid Imam Hujjah',
      },
    ],
    collections: ['Sahih al-Bukhari', 'Sahih Muslim', 'Kutub al-Sittah'],
    teachers: [
      { label: 'Yahya ibn Sa‘id al-Ansari', narratorId: 'yahya-ibn-said-al-ansari' },
    ],
    students: [{ label: 'Yahya ibn Sa‘id al-Qattan' }, { label: '‘Abd al-Rahman ibn Mahdi' }],
    crossReferenceIds: ['matn-niyyat-bukhari-1'],
    provenance: 'curated',
  },
  {
    id: 'ahmad-ibn-hanbal',
    name: 'Imam Ahmad ibn Hanbal',
    arabicName: 'الإِمَامُ أَحْمَدُ بْنُ حَنْبَلٍ',
    aliases: ['ahmad', 'imam ahmad', 'musnad ahmad', 'ibn hanbal'],
    kunya: 'Abu ‘Abdillah',
    tabaqah: 'Senior Muhaddith · Compiler of the Musnad',
    lifespanAH: '164 – 241 AH',
    lifespanCE: '780 – 855 CE',
    region: 'Baghdad',
    summary:
      'Iconic Imam of Ahl al-Sunnah, compiler of the monumental Musnad containing over 27,000 narrations, and primary teacher to both al-Bukhari and Muslim in hadith criticism and integrity.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Thiqah Hafiz Hujjah',
    verdicts: [
      {
        scholar: 'Imam al-Dhahabi',
        era: 'd. 748 AH',
        verdict: 'Shaykh al-Islam, unequaled Imam of Sunnah & Hadith',
      },
    ],
    collections: ['Musnad Ahmad', 'Sahih al-Bukhari', 'Sahih Muslim'],
    teachers: [{ label: 'Imam al-Shafi‘i' }, { label: 'Sufyan ibn ‘Uyaynah' }],
    students: [
      { label: 'Imam al-Bukhari', narratorId: 'imam-al-bukhari' },
      { label: 'Imam Muslim', narratorId: 'imam-muslim' },
      { label: 'Imam Abu Dawud', narratorId: 'imam-abu-dawud' },
    ],
    crossReferenceIds: ['matn-niyyat-bukhari-1'],
    externalUrls: [{ label: 'Sunnah.com · Musnad Ahmad', url: 'https://sunnah.com/ahmad' }],
    provenance: 'curated',
  },
  {
    id: 'imam-al-bukhari',
    name: 'Imam Muhammad ibn Isma‘il al-Bukhari',
    arabicName: 'الإِمَامُ مُحَمَّدُ بْنُ إِسْمَاعِيلَ الْبُخَارِيّ',
    aliases: ['bukhari', 'sahih bukhari', 'sahih al-bukhari', 'al-bukhari'],
    kunya: 'Abu ‘Abdillah · Amir al-Mu’minin fi al-Hadith',
    tabaqah: 'Master Compiler · Sahih al-Bukhari',
    lifespanAH: '194 – 256 AH',
    lifespanCE: '810 – 870 CE',
    region: 'Bukhara, Nishapur & Samarqand',
    summary:
      'Compiler of al-Jami‘ al-Sahih, universally regarded as the most authentic book after the Quran. Required verified personal meeting (liqa’) between every consecutive pair of narrators alongside impeccable memory and moral character.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam al-Huffaz · Gold Standard of Isnād',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Jabal al-Hifz (Mountain of Memorization)',
      },
      {
        scholar: 'Imam Muslim',
        era: 'd. 261 AH',
        verdict: 'Master of masters and physician of hadith defects',
      },
    ],
    collections: ['Sahih al-Bukhari', 'al-Adab al-Mufrad', 'al-Tarikh al-Kabir'],
    teachers: [
      { label: 'Ahmad ibn Hanbal', narratorId: 'ahmad-ibn-hanbal' },
      { label: '‘Ali ibn al-Madini' },
    ],
    students: [
      { label: 'Imam Muslim', narratorId: 'imam-muslim' },
      { label: 'Imam al-Tirmidhi', narratorId: 'imam-al-tirmidhi' },
    ],
    crossReferenceIds: [
      'matn-niyyat-bukhari-1',
      'matn-ihsan-bukhari-50',
      'matn-aisha-excellence-bukhari-3447',
      'matn-aisha-deeds-bukhari-6464',
      'matn-anas-facilitation-bukhari-69',
    ],
    externalUrls: [{ label: 'Sunnah.com · Sahih al-Bukhari', url: 'https://sunnah.com/bukhari' }],
    provenance: 'curated',
  },
  {
    id: 'imam-muslim',
    name: 'Imam Muslim ibn al-Hajjaj',
    arabicName: 'الإِمَامُ مُسْلِمُ بْنُ الْحَجَّاجِ النَّيْسَابُورِيّ',
    aliases: ['muslim', 'sahih muslim', 'imam muslim', 'ibn al-hajjaj'],
    kunya: 'Abu al-Husayn',
    tabaqah: 'Master Compiler · Sahih Muslim',
    lifespanAH: '206 – 261 AH',
    lifespanCE: '821 – 875 CE',
    region: 'Nishapur',
    summary:
      'Author of Sahih Muslim, celebrated for grouping every parallel wording variant (matn) and chain of a hadith together in one chapter for effortless comparative study.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Thiqah Hafiz Musannif',
    verdicts: [
      {
        scholar: 'Imam al-Dhahabi',
        era: 'd. 748 AH',
        verdict: 'Hafiz Kabir, trustworthy and meticulous compiler',
      },
    ],
    collections: ['Sahih Muslim', 'al-Tamyiz', 'al-Kuna wa al-Asma’'],
    teachers: [
      { label: 'Imam al-Bukhari', narratorId: 'imam-al-bukhari' },
      { label: 'Ahmad ibn Hanbal', narratorId: 'ahmad-ibn-hanbal' },
    ],
    students: [{ label: 'Imam al-Tirmidhi', narratorId: 'imam-al-tirmidhi' }],
    crossReferenceIds: [
      'matn-niyyat-muslim-1907',
      'matn-knowledge-muslim-2699',
      'matn-ihsan-muslim-8a',
    ],
    externalUrls: [{ label: 'Sunnah.com · Sahih Muslim', url: 'https://sunnah.com/muslim' }],
    provenance: 'curated',
  },
  {
    id: 'imam-al-tirmidhi',
    name: 'Imam Abu ‘Isa at-Tirmidhi',
    arabicName: 'الإِمَامُ أَبُو عِيسَى التِّرْمِذِيّ',
    aliases: ['tirmidhi', 'at-tirmidhi', 'jami tirmidhi', 'al-tirmidhi'],
    kunya: 'Abu ‘Isa',
    tabaqah: 'Master Compiler · Jami‘ at-Tirmidhi',
    lifespanAH: '209 – 279 AH',
    lifespanCE: '824 – 892 CE',
    region: 'Tirmidh (Central Asia)',
    summary:
      'Disciple of Imam al-Bukhari who pioneered explicit grading annotations (Sahih, Hasan, Gharib) directly beneath each narration, along with notes on jurists’ views and parallel Companion reports.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Hafiz · Grading Pioneer',
    verdicts: [
      {
        scholar: 'Imam al-Bukhari',
        era: 'd. 256 AH',
        verdict: '“I benefited from you more than you benefited from me.”',
      },
    ],
    collections: ['Jami‘ at-Tirmidhi', 'Shama’il al-Muhammadiyyah'],
    teachers: [
      { label: 'Imam al-Bukhari', narratorId: 'imam-al-bukhari' },
      { label: 'Imam Muslim', narratorId: 'imam-muslim' },
    ],
    students: [{ label: 'Abu al-‘Abbas al-Mahbubi' }],
    crossReferenceIds: ['matn-niyyat-tirmidhi-1647', 'matn-knowledge-abudawud-3641'],
    externalUrls: [{ label: 'Sunnah.com · at-Tirmidhi', url: 'https://sunnah.com/tirmidhi' }],
    provenance: 'curated',
  },
  {
    id: 'imam-abu-dawud',
    name: 'Imam Abu Dawud al-Sijistani',
    arabicName: 'الإِمَامُ أَبُو دَاوُدَ السِّجِسْتَانِيّ',
    aliases: ['abu dawud', 'abi dawud', 'sunan abi dawud', 'sunan abu dawud'],
    kunya: 'Abu Dawud',
    tabaqah: 'Master Compiler · Sunan Abi Dawud',
    lifespanAH: '202 – 275 AH',
    lifespanCE: '817 – 889 CE',
    region: 'Basrah',
    summary:
      'Student of Imam Ahmad ibn Hanbal who distilled over 500,000 narrations into ~5,274 legal traditions in his Sunan, flagging notable chain defects transparently.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Thiqah Hafiz Faqih',
    verdicts: [
      {
        scholar: 'Ibn Hajar al-‘Asqalani',
        era: 'd. 852 AH',
        verdict: 'Thiqah Hafiz, author of the renowned Sunan',
      },
    ],
    collections: ['Sunan Abi Dawud', 'al-Marasil'],
    teachers: [{ label: 'Ahmad ibn Hanbal', narratorId: 'ahmad-ibn-hanbal' }],
    students: [{ label: 'Imam al-Nasa’i', narratorId: 'imam-al-nasai' }],
    crossReferenceIds: ['matn-niyyat-abudawud-2201', 'matn-knowledge-abudawud-3641'],
    externalUrls: [{ label: 'Sunnah.com · Abu Dawud', url: 'https://sunnah.com/abudawud' }],
    provenance: 'curated',
  },
  {
    id: 'imam-al-nasai',
    name: 'Imam Ahmad ibn Shu‘ayb al-Nasa’i',
    arabicName: 'الإِمَامُ أَحْمَدُ بْنُ شُعَيْبٍ النَّسَائِيّ',
    aliases: ['nasai', 'an-nasai', 'sunan nasai', 'al-nasai'],
    kunya: 'Abu ‘Abd al-Rahman',
    tabaqah: 'Master Compiler · Sunan an-Nasa’i',
    lifespanAH: '215 – 303 AH',
    lifespanCE: '830 – 915 CE',
    region: 'Nasa, Egypt & Sham',
    summary:
      'Known for having among the strictest narrator-vetting standards of the four Sunan compilers, pairing careful chain analysis with subtle variant comparisons.',
    reliabilityTier: 'thiqah-thabt',
    reliabilityLabel: 'Imam · Hafiz · Strict Vetting',
    verdicts: [
      {
        scholar: 'Imam al-Dhahabi',
        era: 'd. 748 AH',
        verdict: 'More discerning in narrator grading than many contemporaries',
      },
    ],
    collections: ['Sunan an-Nasa’i (al-Mujtaba)', 'al-Sunan al-Kubra'],
    teachers: [{ label: 'Imam Abu Dawud', narratorId: 'imam-abu-dawud' }],
    students: [{ label: 'Abu Bakr ibn al-Sunni' }],
    crossReferenceIds: ['matn-niyyat-bukhari-1'],
    externalUrls: [{ label: 'Sunnah.com · an-Nasa’i', url: 'https://sunnah.com/nasai' }],
    provenance: 'curated',
  },
  {
    id: 'imam-ibn-majah',
    name: 'Imam Ibn Majah al-Qazwini',
    arabicName: 'الإِمَامُ ابْنُ مَاجَه الْقَزْوِينِيّ',
    aliases: ['ibn majah', 'sunan ibn majah'],
    kunya: 'Abu ‘Abdillah',
    tabaqah: 'Master Compiler · Sunan Ibn Majah',
    lifespanAH: '209 – 273 AH',
    lifespanCE: '824 – 887 CE',
    region: 'Qazwin',
    summary:
      'Compiler of the sixth book of Kutub al-Sittah. Contains valuable unique narrations (zawa’id) alongside corroborated authentic reports, requiring scholars to review grading on reports unique to his Sunan.',
    reliabilityTier: 'thiqah',
    reliabilityLabel: 'Imam · Hafiz · Verify Unique Chains',
    verdicts: [
      {
        scholar: 'Imam al-Dhahabi',
        era: 'd. 748 AH',
        verdict: 'Hafiz and honest compiler; unique narrations require individual grading review',
      },
    ],
    collections: ['Sunan Ibn Majah'],
    teachers: [{ label: 'Abu Bakr ibn Abi Shaybah' }],
    students: [{ label: '‘Ali ibn Ibrahim al-Qattan' }],
    crossReferenceIds: ['matn-knowledge-abudawud-3641'],
    externalUrls: [{ label: 'Sunnah.com · Ibn Majah', url: 'https://sunnah.com/ibnmajah' }],
    provenance: 'curated',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['‘’`ʿʾ]/g, '')
    .replace(/[^a-z0-9\s:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getNarratorById(id: string): NarratorDossierRecord | null {
  return CURATED_NARRATORS.find((n) => n.id === id) ?? null;
}

export function getCrossReferencesForNarrator(
  narrator: NarratorDossierRecord,
): ParallelMatnRecord[] {
  const byId = new Set(narrator.crossReferenceIds);
  const direct = CURATED_PARALLEL_MATN.filter(
    (m) => byId.has(m.id) || m.narratorIds.includes(narrator.id),
  );
  return direct.length > 0 ? direct : CURATED_PARALLEL_MATN.slice(0, 3);
}

export function getParallelMatnByReference(reference: string): ParallelMatnRecord[] {
  const norm = normalizeText(reference);
  if (!norm) return [];

  if (/20:114|ta\s*ha|taha/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter((m) => m.id === 'matn-quran-20-114');
  }
  if (/94:5|94:6|sharh|inshirah/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter((m) => m.id === 'matn-quran-94-5');
  }
  if (/niyyat|bukhari\s*1\b|muslim\s*1907|tirmidhi\s*1647|2201/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter((m) => m.id.startsWith('matn-niyyat-'));
  }
  if (/2699|3641|salaka/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter((m) => m.id.startsWith('matn-knowledge-'));
  }
  if (/ihsan|bukhari\s*50\b|muslim\s*8/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter((m) => m.id.startsWith('matn-ihsan-'));
  }
  if (/5027|khayrukum/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter(
      (m) => m.id === 'matn-aisha-excellence-bukhari-3447',
    );
  }
  if (/6464|783|adwamuha/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter(
      (m) => m.id === 'matn-aisha-deeds-bukhari-6464',
    );
  }
  if (/bukhari\s*69\b|1734|yassiru/.test(norm)) {
    return CURATED_PARALLEL_MATN.filter(
      (m) => m.id === 'matn-anas-facilitation-bukhari-69',
    );
  }

  return CURATED_PARALLEL_MATN.filter((m) => {
    const col = normalizeText(m.collection);
    const ref = normalizeText(m.reference);
    return ref.includes(norm) || norm.includes(ref) || norm.includes(col);
  });
}

export function resolveNarratorFromQuery(
  query: string,
): NarratorDossierRecord | null {
  const norm = normalizeText(query);
  if (!norm) return null;

  // Exact ID or full name match first
  const exact = CURATED_NARRATORS.find(
    (n) =>
      n.id === norm.replace(/\s+/g, '-') || normalizeText(n.name) === norm,
  );
  if (exact) return exact;

  // Strong alias substring match (longest alias wins)
  let best: { narrator: NarratorDossierRecord; score: number } | null = null;
  for (const narrator of CURATED_NARRATORS) {
    const terms = [narrator.name, ...narrator.aliases].map(normalizeText);
    for (const term of terms) {
      if (!term || term.length < 3) continue;
      if (norm === term) {
        return narrator;
      }
      if (norm.includes(term)) {
        const score = term.length + 10;
        if (!best || score > best.score) {
          best = { narrator, score };
        }
      } else if (term.includes(norm) && norm.length >= 4) {
        const score = norm.length;
        if (!best || score > best.score) {
          best = { narrator, score };
        }
      }
    }
  }

  return best?.narrator ?? null;
}

export function searchCuratedNarrators(query: string): NarratorDossierRecord[] {
  const norm = normalizeText(query);
  if (!norm) return CURATED_NARRATORS;
  return CURATED_NARRATORS.filter((n) => {
    const hay = normalizeText(
      [
        n.name,
        n.arabicName,
        n.kunya ?? '',
        n.tabaqah,
        n.region,
        ...n.aliases,
        ...n.collections,
      ].join(' '),
    );
    return hay.includes(norm);
  });
}

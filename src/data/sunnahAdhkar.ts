import type { FardPrayerId } from '../services/prayerTimes';

export interface DhikrQuranSegment {
  surahNumber: number;
  startAyah: number;
  endAyah: number;
}

export interface SunnahDhikrStep {
  id: string;
  title: string;
  arabicTitle: string;
  arabicText: string;
  transliteration: string;
  translation: string;
  targetCount: number;
  source: string;
  virtue: string;
  /** Optional Quran passages attached to this step so the user can listen with any of our 47 reciters */
  quranSegments?: DhikrQuranSegment[];
  /** Optional estimated Arabic letters when this step contains Quran verses */
  estimatedQuranLetters?: number;
}

const FARD_LABELS: Record<FardPrayerId, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

/**
 * Builds the complete, authentic Sunnah Post-Fard Prayer Adhkar deck in exact Prophetic order
 * tailored to the specific prayer (including Fajr & Maghrib 3x Quls and Fajr/Maghrib additions).
 */
export function buildPostFardAdhkarDeck(prayerId: FardPrayerId): {
  title: string;
  subtitle: string;
  steps: SunnahDhikrStep[];
} {
  const label = FARD_LABELS[prayerId];
  const isFajrOrMaghrib = prayerId === 'fajr' || prayerId === 'maghrib';
  const qulsRepeats = isFajrOrMaghrib ? 3 : 1;

  const steps: SunnahDhikrStep[] = [
    {
      id: 'istighfar-3',
      title: 'Seeking Forgiveness (Istighfar)',
      arabicTitle: 'الاستغفار',
      arabicText: 'أَسْتَغْفِرُ اللَّهَ',
      transliteration: 'Astaghfirullah',
      translation: 'I seek the forgiveness of Allah.',
      targetCount: 3,
      source: 'Sahih Muslim 591',
      virtue: 'The Prophet ﷺ would say Astaghfirullah three times immediately upon finishing every obligatory prayer.',
    },
    {
      id: 'antas-salam',
      title: 'Allahumma Antas-Salam',
      arabicTitle: 'اللهم أنت السلام',
      arabicText:
        'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
      transliteration:
        'Allahumma Antas-Salamu wa minkas-salam, tabarakta ya Dhal-Jalali wal-Ikram.',
      translation:
        'O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of majesty and honor.',
      targetCount: 1,
      source: 'Sahih Muslim 591',
      virtue: 'Recited immediately after the three Istighfars upon ending Salat.',
    },
    {
      id: 'tahlil-la-mania',
      title: 'Declaration of Tawhid & Reliance',
      arabicTitle: 'التهليل والدعاء',
      arabicText:
        'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
      transliteration:
        'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa Huwa ‘ala kulli shay’in Qadir. Allahumma la mani‘a lima a‘tayta, wa la mu‘tiya lima mana‘ta, wa la yanfa‘u dhal-jaddi minkal-jadd.',
      translation:
        'None has the right to be worshipped except Allah alone, without partner. To Him belongs all sovereignty and praise, and He is over all things omnipotent. O Allah, none can withhold what You give, and none can give what You withhold, and the wealth or status of the fortunate avails him nothing against You.',
      targetCount: 1,
      source: 'Sahih al-Bukhari 844 & Sahih Muslim 593',
      virtue: 'A consistent Sunnah of the Prophet ﷺ after every obligatory prayer.',
    },
    {
      id: 'ainni-ala-dhikrika',
      title: 'Dua for Remembrance & Gratitude',
      arabicTitle: 'اللهم أعني على ذكرك',
      arabicText:
        'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
      transliteration:
        'Allahumma a‘inni ‘ala dhikrika, wa shukrika, wa husni ‘ibadatika.',
      translation:
        'O Allah, help me to remember You, to give thanks to You, and to worship You in the best of manners.',
      targetCount: 1,
      source: 'Sunan Abi Dawud 1522 (Sahih)',
      virtue: 'The Prophet ﷺ took Mu‘adh ibn Jabal by the hand and advised him never to leave this dua after every prayer.',
    },
    {
      id: 'tasbih-33',
      title: 'Tasbih — SubhanAllah',
      arabicTitle: 'سبحان الله',
      arabicText: 'سُبْحَانَ اللَّهِ',
      transliteration: 'SubhanAllah',
      translation: 'Glory be to Allah (far removed is He from every imperfection).',
      targetCount: 33,
      source: 'Sahih Muslim 597',
      virtue: 'Part 1 of the post-prayer Tasbih that wipes away sins even if they are like the foam of the sea.',
    },
    {
      id: 'tahmid-33',
      title: 'Tahmid — Alhamdulillah',
      arabicTitle: 'الحمد لله',
      arabicText: 'الْحَمْدُ لِلَّهِ',
      transliteration: 'Alhamdulillah',
      translation: 'All praise and gratitude belong to Allah.',
      targetCount: 33,
      source: 'Sahih Muslim 597',
      virtue: 'Part 2 of the post-prayer Tasbih (33 times).',
    },
    {
      id: 'takbir-33',
      title: 'Takbir — Allahu Akbar',
      arabicTitle: 'الله أكبر',
      arabicText: 'اللَّهُ أَكْبَرُ',
      transliteration: 'Allahu Akbar',
      translation: 'Allah is the Greatest.',
      targetCount: 33,
      source: 'Sahih Muslim 597',
      virtue: 'Part 3 of the post-prayer Tasbih (33 times).',
    },
    {
      id: 'completion-100',
      title: 'Completing the 100th (Tahleel)',
      arabicTitle: 'تمام المائة',
      arabicText:
        'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      transliteration:
        'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa Huwa ‘ala kulli shay’in Qadir.',
      translation:
        'None has the right to be worshipped except Allah alone, without partner. To Him belongs all sovereignty and praise, and He is over all things omnipotent.',
      targetCount: 1,
      source: 'Sahih Muslim 597',
      virtue: 'Whoever says SubhanAllah 33×, Alhamdulillah 33×, Allahu Akbar 33× and completes 100 with this will have their sins forgiven even if like the foam of the sea.',
    },
    {
      id: 'ayatul-kursi',
      title: 'Ayat al-Kursi (2:255)',
      arabicTitle: 'آية الكرسي',
      arabicText:
        'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
      transliteration:
        'Allahu la ilaha illa Huwal-Hayyul-Qayyum. La ta’khudhuhu sinatun wa la nawm. Lahu ma fis-samawati wa ma fil-ard...',
      translation:
        'Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep...',
      targetCount: 1,
      source: 'An-Nasa’i al-Kubra 9928 (Sahih)',
      virtue: 'Nothing stands between the one who recites Ayat al-Kursi after every obligatory prayer and Paradise except death.',
      quranSegments: [{ surahNumber: 2, startAyah: 255, endAyah: 255 }],
      estimatedQuranLetters: 170,
    },
    {
      id: 'three-quls',
      title: `The Three Quls (${qulsRepeats}×)`,
      arabicTitle: 'المعوذات',
      arabicText:
        'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
      transliteration:
        'Surah Al-Ikhlas (112), Surah Al-Falaq (113), and Surah An-Nas (114).',
      translation:
        'Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas for comprehensive refuge and protection.',
      targetCount: qulsRepeats,
      source: 'Sunan Abi Dawud 1523 & At-Tirmidhi 2903',
      virtue: isFajrOrMaghrib
        ? 'Recited 3 times after Fajr and Maghrib for complete morning/evening protection.'
        : 'Recited once after Dhuhr, Asr, and Isha as commanded by the Prophet ﷺ.',
      quranSegments: [
        { surahNumber: 112, startAyah: 1, endAyah: 4 },
        { surahNumber: 113, startAyah: 1, endAyah: 5 },
        { surahNumber: 114, startAyah: 1, endAyah: 6 },
      ],
      estimatedQuranLetters: 198,
    },
  ];

  if (isFajrOrMaghrib) {
    steps.push({
      id: 'fajr-maghrib-10',
      title: `${label} Special — Tahleel (10×)`,
      arabicTitle: 'أذكار الفجر والمغرب',
      arabicText:
        'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      transliteration:
        'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu, yuhyi wa yumitu, wa Huwa ‘ala kulli shay’in Qadir.',
      translation:
        'None has the right to be worshipped except Allah alone, without partner. To Him belongs all sovereignty and praise; He gives life and causes death, and He is over all things omnipotent.',
      targetCount: 10,
      source: 'Jami‘ at-Tirmidhi 3474 (Hasan Sahih)',
      virtue: `Reciting this 10 times after ${label} records 10 good deeds, erases 10 sins, raises 10 degrees, and grants protection all day/night.`,
    });
  }

  if (prayerId === 'fajr') {
    steps.push({
      id: 'fajr-ilman-nafian',
      title: 'Fajr Dua for Knowledge & Provision',
      arabicTitle: 'دعاء بعد صلاة الفجر',
      arabicText:
        'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
      transliteration:
        'Allahumma inni as’aluka ‘ilman nafi‘an, wa rizqan tayyiban, wa ‘amalan mutaqabbalan.',
      translation:
        'O Allah, I ask You for beneficial knowledge, pure and wholesome provision, and deeds that are accepted.',
      targetCount: 1,
      source: 'Sunan Ibn Majah 925 (Sahih)',
      virtue: 'The Prophet ﷺ would recite this heartfelt dua immediately after the salam of Fajr prayer.',
    });
  }

  return {
    title: `Post-${label} Adhkar & Duas`,
    subtitle: `Complete authentic Sunnah remembrance after ${label} obligatory prayer`,
    steps,
  };
}

/**
 * Complete Before-Sleep Sunnah Duas & Bedtime Adhkar deck.
 */
export const BEDTIME_DUAS_DECK: SunnahDhikrStep[] = [
  {
    id: 'bed-bismika-amootu',
    title: 'In Your Name I Die and Live',
    arabicTitle: 'باسمك اللهم أموت وأحيا',
    arabicText: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amootu wa ahyaa.',
    translation: 'In Your name, O Allah, I die and I live.',
    targetCount: 1,
    source: 'Sahih al-Bukhari 6324',
    virtue: 'The Prophet ﷺ would say these words whenever he lay down to sleep.',
  },
  {
    id: 'bed-wadaatu-janbi',
    title: 'Entrusting the Soul to Allah',
    arabicTitle: 'باسمك ربي وضعت جنبي',
    arabicText:
      'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ',
    transliteration:
      'Bismika Rabbi wada‘tu janbi, wa bika arfa‘uhu, fa in amsakta nafsi farhamha, wa in arsaltaha fahfazha bima tahfazu bihi ‘ibadakas-salihin.',
    translation:
      'In Your name, my Lord, I lay down my side, and in Your name I raise it. If You take my soul, have mercy upon it; and if You send it back, protect it as You protect Your righteous servants.',
    targetCount: 1,
    source: 'Sahih al-Bukhari 6320 & Sahih Muslim 2714',
    virtue: 'Recited after dusting the bed and lying on the right side.',
  },
  {
    id: 'bed-qini-adhabaka',
    title: 'Protection on the Day of Resurrection (3×)',
    arabicTitle: 'اللهم قني عذابك',
    arabicText: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ',
    transliteration: 'Allahumma qini ‘adhabaka yawma tab‘athu ‘ibadak.',
    translation: 'O Allah, protect me from Your punishment on the Day You resurrect Your servants.',
    targetCount: 3,
    source: 'Sunan Abi Dawud 5045 & At-Tirmidhi 3398 (Sahih)',
    virtue: 'The Prophet ﷺ would place his right hand beneath his right cheek and recite this three times.',
  },
  {
    id: 'bed-tasbih-33',
    title: 'Bedtime Tasbih — SubhanAllah (33×)',
    arabicTitle: 'سبحان الله قبل النوم',
    arabicText: 'سُبْحَانَ اللَّهِ',
    transliteration: 'SubhanAllah',
    translation: 'Glory be to Allah.',
    targetCount: 33,
    source: 'Sahih al-Bukhari 3705 & Sahih Muslim 2727',
    virtue: 'Taught by the Prophet ﷺ to Fatimah and ‘Ali (may Allah be pleased with them) as better than a servant.',
  },
  {
    id: 'bed-tahmid-33',
    title: 'Bedtime Tahmid — Alhamdulillah (33×)',
    arabicTitle: 'الحمد لله قبل النوم',
    arabicText: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    translation: 'All praise belongs to Allah.',
    targetCount: 33,
    source: 'Sahih al-Bukhari 3705 & Sahih Muslim 2727',
    virtue: 'Part 2 of the blessed bedtime Tasbih (33 times).',
  },
  {
    id: 'bed-takbir-34',
    title: 'Bedtime Takbir — Allahu Akbar (34×)',
    arabicTitle: 'الله أكبر قبل النوم',
    arabicText: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest.',
    targetCount: 34,
    source: 'Sahih al-Bukhari 3705 & Sahih Muslim 2727',
    virtue: 'Completes the 100 bedtime remembrances (33 + 33 + 34) before sleep.',
  },
  {
    id: 'bed-aslamtu-nafsi',
    title: 'Complete Surrender Before Sleep',
    arabicTitle: 'اللهم أسلمت نفسي إليك',
    arabicText:
      'اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ',
    transliteration:
      'Allahumma aslamtu nafsi ilayka, wa wajjahtu wajhi ilayka, wa fawwadtu amri ilayka, wa alja’tu zahri ilayka, raghbatan wa rahbatan ilayka. La malja’a wa la manja minka illa ilayk. Amantu bi-Kitabikal-ladhi anzalta, wa bi-Nabiyyikal-ladhi arsalt.',
    translation:
      'O Allah, I have submitted myself to You, turned my face to You, entrusted my affairs to You, and relied completely upon You out of hope and awe of You. There is no refuge nor escape from You except to You. I believe in Your Book which You revealed and in Your Prophet whom You sent.',
    targetCount: 1,
    source: 'Sahih al-Bukhari 247 & Sahih Muslim 2710',
    virtue: 'The Prophet ﷺ said: “Make these the last words you speak; if you die that night, you will die upon the natural state of Islam (Fitrah).”',
  },
];

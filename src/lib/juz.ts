import { SURAHS } from "@/lib/surahs";

// The 30 juz (para) of the Quran, each by where it starts and ends
// ([surah, verse]) in the Hafs mushaf, with the name it is known by: the
// opening words of the juz.
export type Juz = {
  id: number;
  name: string;
  arabic: string;
  start: [number, number];
  end: [number, number];
};

export const JUZ: Juz[] = [
  { id: 1, name: "Alif Lam Meem", arabic: "الٓمٓ", start: [1, 1], end: [2, 141] },
  { id: 2, name: "Sayaqool", arabic: "سَيَقُولُ", start: [2, 142], end: [2, 252] },
  { id: 3, name: "Tilkal Rusul", arabic: "تِلْكَ ٱلرُّسُلُ", start: [2, 253], end: [3, 92] },
  { id: 4, name: "Lan Tanaloo", arabic: "لَن تَنَالُوا", start: [3, 93], end: [4, 23] },
  { id: 5, name: "Wal Mohsanat", arabic: "وَٱلْمُحْصَنَٰتُ", start: [4, 24], end: [4, 147] },
  { id: 6, name: "La Yuhibbullah", arabic: "لَا يُحِبُّ ٱللَّهُ", start: [4, 148], end: [5, 81] },
  { id: 7, name: "Wa Iza Samiu", arabic: "وَإِذَا سَمِعُوا", start: [5, 82], end: [6, 110] },
  { id: 8, name: "Wa Lau Annana", arabic: "وَلَوْ أَنَّنَا", start: [6, 111], end: [7, 87] },
  { id: 9, name: "Qalal Malao", arabic: "قَالَ ٱلْمَلَأُ", start: [7, 88], end: [8, 40] },
  { id: 10, name: "Wa A'lamu", arabic: "وَٱعْلَمُوا", start: [8, 41], end: [9, 92] },
  { id: 11, name: "Ya'taziroon", arabic: "يَعْتَذِرُونَ", start: [9, 93], end: [11, 5] },
  { id: 12, name: "Wa Ma Min Dabbah", arabic: "وَمَا مِن دَآبَّةٍ", start: [11, 6], end: [12, 52] },
  { id: 13, name: "Wa Ma Ubarri'u", arabic: "وَمَا أُبَرِّئُ", start: [12, 53], end: [14, 52] },
  { id: 14, name: "Rubama", arabic: "رُبَمَا", start: [15, 1], end: [16, 128] },
  { id: 15, name: "Subhanallazi", arabic: "سُبْحَٰنَ ٱلَّذِىٓ", start: [17, 1], end: [18, 74] },
  { id: 16, name: "Qal Alam", arabic: "قَالَ أَلَمْ", start: [18, 75], end: [20, 135] },
  { id: 17, name: "Iqtaraba", arabic: "ٱقْتَرَبَ", start: [21, 1], end: [22, 78] },
  { id: 18, name: "Qad Aflaha", arabic: "قَدْ أَفْلَحَ", start: [23, 1], end: [25, 20] },
  { id: 19, name: "Wa Qalallazina", arabic: "وَقَالَ ٱلَّذِينَ", start: [25, 21], end: [27, 55] },
  { id: 20, name: "Amman Khalaq", arabic: "أَمَّنْ خَلَقَ", start: [27, 56], end: [29, 45] },
  { id: 21, name: "Utlu Ma Oohi", arabic: "ٱتْلُ مَآ أُوحِىَ", start: [29, 46], end: [33, 30] },
  { id: 22, name: "Wa Man Yaqnut", arabic: "وَمَن يَقْنُتْ", start: [33, 31], end: [36, 27] },
  { id: 23, name: "Wa Mali", arabic: "وَمَا لِىَ", start: [36, 28], end: [39, 31] },
  { id: 24, name: "Faman Azlam", arabic: "فَمَنْ أَظْلَمُ", start: [39, 32], end: [41, 46] },
  { id: 25, name: "Ilayhi Yuraddu", arabic: "إِلَيْهِ يُرَدُّ", start: [41, 47], end: [45, 37] },
  { id: 26, name: "Ha Meem", arabic: "حٰمٓ", start: [46, 1], end: [51, 30] },
  { id: 27, name: "Qala Fama Khatbukum", arabic: "قَالَ فَمَا خَطْبُكُمْ", start: [51, 31], end: [57, 29] },
  { id: 28, name: "Qad Sami Allah", arabic: "قَدْ سَمِعَ ٱللَّهُ", start: [58, 1], end: [66, 12] },
  { id: 29, name: "Tabarakallazi", arabic: "تَبَٰرَكَ ٱلَّذِى", start: [67, 1], end: [77, 50] },
  { id: 30, name: "Amma", arabic: "عَمَّ", start: [78, 1], end: [114, 6] },
];

// The surahs a juz takes in, each with the verses of it that fall in the juz
export function juzSurahs(juz: Juz): { surah: number; from: number; to: number }[] {
  const list: { surah: number; from: number; to: number }[] = [];
  for (let s = juz.start[0]; s <= juz.end[0]; s++) {
    const from = s === juz.start[0] ? juz.start[1] : 1;
    const to = s === juz.end[0] ? juz.end[1] : SURAHS[s - 1].verses;
    list.push({ surah: s, from, to });
  }
  return list;
}

export function juzVerseCount(juz: Juz): number {
  return juzSurahs(juz).reduce((n, r) => n + (r.to - r.from + 1), 0);
}

"use client";

import * as React from "react";
import { BookViewer, type BookJump } from "./book-viewer";
import { SURAHS } from "@/lib/surahs";

// The whole Madani Mushaf (604 pages), read page by page like a printed
// copy. Page images come from the Quran.com app's public page set: plain
// black script on a transparent sheet, so they sit on our own paper colour.
// This replaced an archive.org BookReader iframe that often stayed blank
// inside the dashboard and never worked on phones.
const TOTAL = 604;
const pageUrl = (p: number) =>
  `https://files.quran.app/hafs/madani/width_1024/page${String(p).padStart(3, "0")}.png`;

// First page of each surah (index + 1 = surah number), Madani 604 layout
const SURAH_START = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208, 221, 235, 249, 255, 262, 267, 282, 293, 305, 312,
  322, 332, 342, 350, 359, 367, 377, 385, 396, 404, 411, 415, 418, 428, 434, 440, 446, 453, 458,
  467, 477, 483, 489, 496, 499, 502, 507, 511, 515, 518, 520, 523, 526, 528, 531, 534, 537, 542,
  545, 549, 551, 553, 554, 556, 558, 560, 562, 564, 566, 568, 570, 572, 574, 575, 577, 578, 580,
  582, 583, 585, 586, 587, 587, 589, 590, 591, 591, 592, 593, 594, 595, 595, 596, 596, 597, 597,
  598, 598, 599, 599, 600, 600, 601, 601, 601, 602, 602, 602, 603, 603, 603, 604, 604, 604,
];
// First page of each juz (index + 1 = juz number)
const JUZ_START = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402,
  422, 442, 462, 482, 502, 522, 542, 562, 582,
];

// The 1-based entry of a start-page list that a page falls in
export function sectionOn(starts: number[], page: number) {
  let s = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= page) s = i;
  return s + 1;
}

const surahName = (n: number) => SURAHS[n - 1]?.name ?? `Surah ${n}`;

const JUMPS: BookJump[] = [
  {
    label: "Go to surah",
    width: 170,
    options: SURAH_START.map((_, i) => ({ value: String(i + 1), label: `${i + 1}. ${surahName(i + 1)}` })),
    valueFor: (p) => String(sectionOn(SURAH_START, p)),
    pageFor: (v) => SURAH_START[Number(v) - 1],
  },
  {
    label: "Go to juz",
    width: 104,
    options: JUZ_START.map((_, i) => ({ value: String(i + 1), label: `Juz ${i + 1}` })),
    valueFor: (p) => String(sectionOn(JUZ_START, p)),
    pageFor: (v) => JUZ_START[Number(v) - 1],
  },
];

const heading = (p: number) => ({
  title: surahName(sectionOn(SURAH_START, p)),
  sub: `Juz ${sectionOn(JUZ_START, p)}`,
});

export function MushafViewer({
  focus,
  onFocusChange,
}: {
  focus: boolean;
  onFocusChange: (on: boolean) => void;
}) {
  return (
    <BookViewer
      total={TOTAL}
      src={pageUrl}
      ratio={1024 / 1656}
      padded
      storeKey="mushaf:last-page"
      alt="Mushaf"
      heading={heading}
      jumps={JUMPS}
      focus={focus}
      onFocusChange={onFocusChange}
    />
  );
}

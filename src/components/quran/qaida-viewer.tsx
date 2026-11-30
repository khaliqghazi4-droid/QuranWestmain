"use client";

import * as React from "react";
import { BookViewer, type BookJump } from "./book-viewer";

// The Norani Qaida (31 pages), read page by page. The pages are the
// archive.org "noorani-qaida" scans, kept in /public/qaida so they open at
// once; archive.org's own reader was too slow and often stayed blank.
const TOTAL = 31;
const pageUrl = (p: number) => `/qaida/page-${String(p).padStart(2, "0")}.jpg`;

// Where each lesson (takhti) begins; several share a page
const LESSONS: { name: string; page: number }[] = [
  { name: "Takhti 1 · Mufradat", page: 1 },
  { name: "Takhti 2 · Murakkabat", page: 2 },
  { name: "Takhti 3 · Huroof Muqatta'at", page: 5 },
  { name: "Takhti 4 · Harakat", page: 5 },
  { name: "Takhti 5 · Tanween", page: 7 },
  { name: "Takhti 6 · Harakat & Tanween practice", page: 9 },
  { name: "Takhti 7 · Khari Zabar, Zer, Ulta Pesh", page: 10 },
  { name: "Takhti 8 · Madd & Leen", page: 11 },
  { name: "Takhti 9 · Harakat practice", page: 14 },
  { name: "Takhti 10 · Sukoon (Jazm)", page: 17 },
  { name: "Takhti 11 · Sukoon practice", page: 18 },
  { name: "Takhti 12 · Tashdeed", page: 23 },
  { name: "Takhti 13 · Tashdeed practice", page: 24 },
  { name: "Takhti 14 · Tashdeed with Sukoon", page: 26 },
  { name: "Takhti 15 · Tashdeed with Tashdeed", page: 27 },
  { name: "Takhti 16 · Tashdeed after Madd", page: 28 },
  { name: "Special words & tilawat adab", page: 31 },
];
const STARTS = LESSONS.map((l) => l.page);

// The lesson a page belongs to (1-based): the first one that begins on it
// (the one at the top of the page), else the last one begun before it
function lessonOn(p: number) {
  const here = STARTS.indexOf(p);
  if (here >= 0) return here + 1;
  let s = 0;
  for (let i = 0; i < STARTS.length; i++) if (STARTS[i] < p) s = i;
  return s + 1;
}

const JUMPS: BookJump[] = [
  {
    label: "Go to lesson",
    width: 230,
    options: LESSONS.map((l, i) => ({ value: String(i + 1), label: l.name })),
    valueFor: (p) => String(lessonOn(p)),
    pageFor: (v) => LESSONS[Number(v) - 1].page,
  },
];

const heading = (p: number) => {
  const [takhti, title] = LESSONS[lessonOn(p) - 1].name.split(" · ");
  return title ? { title, sub: takhti } : { title: takhti, sub: "" };
};

export function QaidaViewer({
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
      ratio={474 / 756}
      storeKey="qaida:last-page"
      alt="Norani Qaida"
      heading={heading}
      jumps={JUMPS}
      focus={focus}
      onFocusChange={onFocusChange}
    />
  );
}

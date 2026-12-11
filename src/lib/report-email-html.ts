import { escapeHtml } from "@/lib/email";
import { siteConfig } from "@/lib/siteConfig";
import type { PeriodReportData } from "@/lib/period-report";

// The report email: the whole report (loadPeriodReport) in the email itself,
// written for email clients: tables, inline styles, no scripts, images from
// the site's /email folder (made from the site's own logo and footer art).
// The footer takes the website footer's look (the arch with the calligraphy,
// the glowing logo, the gold rule and copyright) with an email's content:
// contact, the website, why this email came. Plain text alongside.

const NAVY = "#0B1A37";
const GOLD = "#D6A11F";
const GOLD_SOFT = "#E3C26B";
const INK = "#1f2937";
const MUTED = "#6b7280";
const LINE = "#ece3cf";
const CARD = "#fffdf8";
const TONE = { green: "#059669", amber: "#d97706", red: "#e11d48", muted: "#6b7280" };
const TINT = { green: "#e7f6ef", amber: "#fdf1e0", red: "#fde8ec", muted: "#f1f1f3" };
type Tone = keyof typeof TONE;

const TITLE = { week: "Weekly progress report", month: "Monthly progress report", year: "Yearly progress report" };
const FONT = "Georgia,'Times New Roman',serif";

export const DEFAULT_OPENING =
  "Here is {student}'s progress for {period}, put together from what their teachers recorded in class.";
export const DEFAULT_CLOSING =
  "If you would like to talk about anything in this report, just reply to this email and our team will get back to you.";

// The footer's contact line
const PHONE = "+92 318 7728074";
const PHONE_LINK = "+923187728074";
const CONTACT_EMAIL = "info@quranwest.com";

const e = (s: string) => escapeHtml(s);
const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
const time12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const attendanceTone = (p: number | null): Tone => (p === null ? "muted" : p >= 90 ? "green" : p >= 75 ? "amber" : "red");
const workTone = (p: number | null): Tone => (p === null ? "muted" : p >= 80 ? "green" : p >= 50 ? "amber" : "red");
const fill = (text: string, r: PeriodReportData) =>
  text.replace(/\{student\}/g, r.student.name).replace(/\{period\}/g, r.period.label);

const STATUS: Record<string, [string, Tone]> = {
  PRESENT: ["Present", "green"],
  LATE: ["Late", "amber"],
  ABSENT: ["Absent", "red"],
  PENDING: ["Not marked yet", "muted"],
  UPCOMING: ["Upcoming", "muted"],
  UNMARKED: ["Not marked", "muted"],
};

type ClassRow = PeriodReportData["classes"][number];

export function renderReportEmail(
  r: PeriodReportData,
  { opening, closing, assetBase = siteConfig.url }: { opening: string | null; closing: string | null; assetBase?: string }
): { subject: string; html: string; text: string } {
  const kind = r.period.kind;
  const word = kind;
  const title = TITLE[kind];
  const subject = `${r.student.name} — ${kind === "week" ? "Weekly" : kind === "month" ? "Monthly" : "Yearly"} report (${r.period.label})`;
  const site = siteConfig.url.replace(/\/$/, "");
  const img = (file: string) => `${assetBase.replace(/\/$/, "")}/email/${file}`;
  const open = fill(opening?.trim() || DEFAULT_OPENING, r);
  const close = fill(closing?.trim() || DEFAULT_CLOSING, r);

  const classes = r.classes.filter((c) => c.status !== "UPCOMING");
  const taught = r.classes.filter((c) => c.record?.lessonCovered);
  const hwSet = r.classes.filter((c) => c.record?.homeworkSet);
  const revision = r.classes.filter((c) => c.record?.revision);
  const comments = r.classes.filter((c) => c.record?.comment);
  const a = r.attendance;
  const targetsPct = r.targetsDone.total ? Math.round((r.targetsDone.done / r.targetsDone.total) * 100) : null;

  const figures: { label: string; value: string; tone: Tone }[] = [
    { label: "Attendance", value: a.pct === null ? "0%" : `${a.pct}%`, tone: attendanceTone(a.pct) },
    { label: "Homework done", value: r.homework.pct === null ? "0%" : `${r.homework.pct}%`, tone: workTone(r.homework.pct) },
    { label: "Targets done", value: r.targetsDone.total ? `${r.targetsDone.done}/${r.targetsDone.total}` : "0/0", tone: workTone(targetsPct) },
    { label: "Surahs memorised", value: String(r.hifz.memorized.length), tone: r.hifz.memorized.length ? "green" : "muted" },
    { label: "Lessons completed", value: String(r.lessons.length), tone: r.lessons.length ? "green" : "muted" },
  ];

  // ---------- building blocks ----------

  // A section: a soft card with a gold-barred heading and an optional count
  const section = (heading: string, body: string, count?: number) => `
  <tr><td style="padding:16px 24px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CARD};border:1px solid ${LINE};border-radius:16px;">
      <tr><td style="padding:16px 18px 6px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td width="4" style="background:${GOLD};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>
          <td style="padding-left:10px;font-family:${FONT};font-size:17px;font-weight:700;color:${NAVY};">${e(heading)}</td>
          ${count !== undefined ? `<td style="padding-left:8px;"><span style="display:inline-block;background:#efe7d4;color:${NAVY};font-family:${FONT};font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;">${count}</span></td>` : ""}
        </tr></table>
      </td></tr>
      <tr><td style="padding:8px 18px 16px;">${body}</td></tr>
    </table>
  </td></tr>`;

  const empty = (text: string) =>
    `<p style="margin:0;font-family:${FONT};font-size:14px;color:${MUTED};font-style:italic;">${e(text)}</p>`;
  const label = (text: string, color = MUTED) =>
    `<p style="margin:0 0 6px;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:1.5px;color:${color};">${e(text.toUpperCase())}</p>`;
  const pill = (text: string, tone: Tone) =>
    `<span style="display:inline-block;background:${TINT[tone]};color:${TONE[tone]};font-family:${FONT};font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;white-space:nowrap;">${e(text)}</span>`;

  // The day as a navy tile: date over month
  const dayTile = (iso: string) => `
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="46" style="background:${NAVY};border-radius:10px;padding:6px 0;font-family:${FONT};">
      <div style="font-size:16px;font-weight:700;line-height:18px;color:#ffffff;">${day(iso, { day: "numeric" })}</div>
      <div style="font-size:10px;font-weight:700;line-height:13px;letter-spacing:1px;color:${GOLD_SOFT};">${day(iso, { month: "short" }).toUpperCase()}</div>
    </td></tr></table>`;

  const list = (rows: string[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows
      .map((row, i) => row.replace("<tr>", `<tr${i ? ` style="border-top:1px solid ${LINE};"` : ""}>`))
      .join("")}</table>`;

  // A day's note: date tile, the course (and teacher), the text
  const noteRows = (items: ClassRow[], pick: (c: ClassRow) => string) =>
    list(
      items.map(
        (c) => `<tr><td width="56" valign="top" style="padding:10px 0;">${dayTile(c.date)}</td>
        <td valign="top" style="padding:10px 0 10px 4px;font-family:${FONT};">
          <div style="font-size:12px;color:${MUTED};">${day(c.date, { weekday: "long" })} · ${e(c.courseName)} · ${e(c.teacherName)}</div>
          <div style="margin-top:3px;font-size:14px;line-height:21px;color:${INK};">${e(pick(c)).replace(/\n/g, "<br>")}</div>
        </td></tr>`
      )
    );

  const figureTiles = figures
    .map(
      (f) => `<div style="display:inline-block;vertical-align:top;width:100px;margin:4px;background:#ffffff;border:1px solid ${LINE};border-top:3px solid ${f.tone === "muted" ? GOLD : TONE[f.tone]};border-radius:12px;padding:12px 2px 10px;text-align:center;font-family:${FONT};">
        <div style="font-size:22px;font-weight:700;color:${TONE[f.tone]};">${f.value}</div>
        <div style="margin-top:2px;font-size:11px;color:${MUTED};">${f.label}</div></div>`
    )
    .join("");

  // ---------- sections ----------

  const attendanceBody =
    classes.length === 0
      ? empty(`No classes this ${word}.`)
      : `<p style="margin:0 0 8px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};">${a.present} present · ${a.late} late · ${a.absent} absent, out of ${a.marked} ${
          a.marked === 1 ? "class" : "classes"
        }. Late counts as attended.${
          a.compare && a.compare.pct !== null
            ? ` ${e(a.compare.label)}: <b style="color:${TONE[attendanceTone(a.compare.pct)]};">${a.compare.pct}%</b>.`
            : ""
        }</p>${list(
          classes.map((c) => {
            const [text, tone] = STATUS[c.status] ?? ["", "muted" as Tone];
            return `<tr><td width="56" valign="middle" style="padding:9px 0;">${dayTile(c.date)}</td>
              <td valign="middle" style="padding:9px 6px 9px 4px;font-family:${FONT};">
                <div style="font-size:14px;color:${INK};font-weight:700;">${e(c.courseName)}</div>
                <div style="font-size:12px;color:${MUTED};">${day(c.date, { weekday: "short" })} · ${time12(c.startTime)} PKT · ${e(c.teacherName)}</div>
              </td>
              <td align="right" valign="middle" style="padding:9px 0;">${pill(text, tone)}${
                c.auto ? `<div style="margin-top:3px;font-family:${FONT};font-size:11px;color:${MUTED};">auto-marked</div>` : ""
              }</td></tr>`;
          })
        )}`;

  const homeworkBody = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;"><tr>
      ${(
        [
          ["Done", String(r.homework.done), r.homework.done ? "green" : "muted"],
          ["Not done", String(r.homework.notDone), r.homework.notDone ? "red" : "muted"],
          ["Completion", r.homework.pct === null ? "0%" : `${r.homework.pct}%`, workTone(r.homework.pct)],
        ] as [string, string, Tone][]
      )
        .map(
          ([l, v, t]) => `<td width="33%" align="center" style="padding:10px 4px;background:#ffffff;border:1px solid ${LINE};border-radius:12px;font-family:${FONT};">
            <div style="font-size:18px;font-weight:700;color:${TONE[t]};">${v}</div><div style="font-size:11px;color:${MUTED};">${l}</div></td>`
        )
        .join(`<td width="8"></td>`)}
    </tr></table>
    ${label(`Set this ${word}`)}
    ${hwSet.length ? noteRows(hwSet, (c) => c.record!.homeworkSet!) : empty(`No homework was set this ${word}.`)}`;

  const chips = (items: string[], tone: "green" | "navy") =>
    items
      .map(
        (s) =>
          `<span style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;border-radius:999px;background:${tone === "green" ? TINT.green : "#e9edf6"};font-family:${FONT};font-size:13px;font-weight:700;color:${tone === "green" ? TONE.green : NAVY};">${e(s)}</span>`
      )
      .join("");
  const hifzBody = `
    ${label(`Memorised this ${word}`)}
    ${r.hifz.memorized.length ? chips(r.hifz.memorized.map((s) => `${s.surah}. ${s.name}`), "green") : empty(`No surah was completed this ${word}.`)}
    <div style="height:12px;"></div>
    ${label("Started learning")}
    ${r.hifz.started.length ? chips(r.hifz.started.map((s) => `${s.surah}. ${s.name}`), "navy") : empty("No new surah was started.")}
    <div style="height:12px;"></div>
    ${label("Lessons completed")}
    ${
      r.lessons.length
        ? r.lessons
            .map((l) => `<p style="margin:0 0 4px;font-family:${FONT};font-size:14px;color:${INK};"><b>${e(l.title)}</b> <span style="color:${MUTED};">· ${e(l.courseName)}</span></p>`)
            .join("")
        : empty(`No lessons completed this ${word}.`)
    }
    <p style="margin:12px 0 0;font-family:${FONT};font-size:13px;color:${MUTED};">${r.hifz.totalMemorized} ${r.hifz.totalMemorized === 1 ? "surah" : "surahs"} memorised in all.</p>`;

  const groups = [
    ["COMPLETED", `Completed this ${word}`, "green"],
    ["PENDING", "Pending", "amber"],
    ["NOT_COMPLETED", "Not completed", "red"],
  ] as const;
  const targetsBody = r.targets.length
    ? groups
        .map(([status, heading, tone]) => {
          const items = r.targets.filter((t) => t.status === status);
          if (!items.length) return "";
          return `${label(`${heading} · ${items.length}`, TONE[tone])}${items
            .map(
              (t) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;background:#ffffff;border:1px solid ${LINE};border-left:3px solid ${TONE[tone]};border-radius:10px;"><tr><td style="padding:10px 12px;font-family:${FONT};">
                <div style="font-size:14px;font-weight:700;color:${INK};">${e(t.title)}${
                  t.isNew
                    ? ` <span style="display:inline-block;margin-left:4px;font-size:10px;font-weight:700;letter-spacing:1px;color:${NAVY};background:#e9edf6;padding:1px 7px;border-radius:999px;">NEW THIS ${word.toUpperCase()}</span>`
                    : ""
                }</div>
                ${t.detail ? `<div style="margin-top:2px;font-size:13px;color:${MUTED};">${e(t.detail)}</div>` : ""}
                ${t.dueDate ? `<div style="margin-top:2px;font-size:12px;color:${MUTED};">Due ${day(t.dueDate, { day: "numeric", month: "short", year: "numeric" })}</div>` : ""}
              </td></tr></table>`
            )
            .join("")}`;
        })
        .join(`<div style="height:6px;"></div>`)
    : empty(`No targets set for this ${word}.`);

  // ---------- the footer: the website footer's look ----------
  // (the arch with the calligraphy, the navy gradient, the glowing logo, the
  // gold rule and gold copyright), with only an email's content: how to reach
  // the academy, its website, and why this email came

  const goldRule = (margin: string) =>
    `<div style="height:1px;margin:${margin};background:#D4AF37;background-image:linear-gradient(90deg,rgba(212,175,55,0),#D4AF37 18%,#F1D67E 50%,#D4AF37 82%,rgba(212,175,55,0));font-size:0;line-height:0;">&nbsp;</div>`;
  const footLink = "color:#ffffff;text-decoration:none;";
  const siteHost = site.replace(/^https?:\/\//, "");
  const footer = `
  <tr><td style="padding:28px 0 0;font-size:0;line-height:0;">
    <img src="${img("footer-top.jpg")}" width="640" alt="" style="display:block;width:100%;max-width:640px;height:auto;border:0;">
  </td></tr>
  <tr><td align="center" bgcolor="#123B7D" style="background-color:#123B7D;background-image:linear-gradient(180deg,#123B7D 0%,#10295a 50%,#111D37 100%);padding:6px 28px 0;">
    <a href="${site}" style="text-decoration:none;"><img src="${img("logo-glow.png")}" width="210" alt="${e(siteConfig.name)}" style="display:block;width:210px;height:auto;border:0;margin:0 auto 14px;"></a>
    <p style="margin:0;font-family:${FONT};font-size:14px;line-height:24px;color:#d9dfeb;">
      <a href="mailto:${CONTACT_EMAIL}" style="${footLink}">${CONTACT_EMAIL}</a>
      <span style="color:${GOLD_SOFT};">&nbsp;&middot;&nbsp;</span>
      <a href="tel:${PHONE_LINK}" style="${footLink}">${PHONE}</a>
    </p>
    <p style="margin:6px 0 0;font-family:${FONT};font-size:15px;font-weight:700;">
      <a href="${site}" style="color:${GOLD_SOFT};text-decoration:none;">${e(siteHost)}</a>
    </p>
    ${goldRule("20px 0 0")}
    <p style="margin:0;padding:16px 0 6px;font-family:${FONT};font-size:14px;color:${GOLD_SOFT};">&copy; ${new Date().getFullYear()} Quran West. All rights reserved.</p>
    <p style="margin:0;padding:0 0 20px;font-family:${FONT};font-size:11px;color:#8d97ad;">You are receiving this because ${e(r.student.name)} is a student at ${e(siteConfig.name)}.</p>
  </td></tr>`;

  // ---------- the email ----------

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${e(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3eee2;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee2;"><tr><td align="center" style="padding:20px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid ${LINE};">

  <tr><td align="center" bgcolor="${NAVY}" style="background-color:${NAVY};background-image:linear-gradient(135deg,#0b1a37 0%,#152b55 55%,#1d3a6e 100%);padding:26px 24px 24px;">
    <img src="${img("logo-glow.png")}" width="190" alt="${e(siteConfig.name)}" style="display:block;width:190px;height:auto;border:0;margin:0 auto 14px;">
    <p style="margin:0;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:3px;color:${GOLD_SOFT};">${title.toUpperCase()}</p>
    <p style="margin:8px 0 0;font-family:${FONT};font-size:28px;line-height:34px;font-weight:700;color:#ffffff;">${e(r.student.name)}</p>
    <p style="margin:12px 0 0;"><span style="display:inline-block;border:1px solid ${GOLD_SOFT};border-radius:999px;padding:5px 16px;font-family:${FONT};font-size:13px;font-weight:700;color:${GOLD_SOFT};">${e(r.period.label)}</span></p>
  </td></tr>
  <tr><td style="height:3px;background:${GOLD};background-image:linear-gradient(90deg,#b8860b,#F1D67E,#b8860b);font-size:0;line-height:0;">&nbsp;</td></tr>

  <tr><td style="padding:24px 28px 4px;font-family:${FONT};font-size:15px;line-height:24px;color:${INK};">
    <p style="margin:0 0 10px;font-size:17px;color:${NAVY};"><b>Assalamu Alaikum,</b></p>
    <p style="margin:0;">${e(open)}</p>
  </td></tr>

  <tr><td align="center" style="padding:14px 18px 0;">
    <div style="text-align:center;font-size:0;">${figureTiles}</div>
  </td></tr>

  ${section("Attendance", attendanceBody, a.marked)}
  ${section("Lessons taught", taught.length ? noteRows(taught, (c) => c.record!.lessonCovered!) : empty(`No lessons were noted this ${word}.`), taught.length)}
  ${section("Homework", homeworkBody)}
  ${section("Hifz and lessons", hifzBody)}
  ${section("Targets", targetsBody, r.targets.length)}
  ${revision.length ? section("Points to go over at home", noteRows(revision, (c) => c.record!.revision!), revision.length) : ""}
  ${section("Teacher's comments", comments.length ? noteRows(comments, (c) => c.record!.comment!) : empty(`No comments were written this ${word}.`), comments.length)}

  <tr><td style="padding:24px 28px 0;font-family:${FONT};font-size:15px;line-height:24px;color:${INK};">
    <p style="margin:0 0 14px;">${e(close)}</p>
    <p style="margin:0;">JazakAllah Khair,<br><b style="color:${NAVY};">The ${e(siteConfig.name)} team</b></p>
  </td></tr>

  ${footer}
</table>
</td></tr></table>
</body></html>`;

  // Plain text, for clients that don't show HTML
  const line = (c: ClassRow, text: string) =>
    `- ${day(c.date, { weekday: "short", day: "numeric", month: "short" })} (${c.courseName}): ${text}`;
  const text = [
    `${title} — ${r.student.name}`,
    r.period.label,
    "",
    "Assalamu Alaikum,",
    open,
    "",
    figures.map((f) => `${f.label}: ${f.value}`).join(" | "),
    "",
    "ATTENDANCE",
    ...(classes.length
      ? classes.map((c) => line(c, (STATUS[c.status]?.[0] ?? "") + (c.auto ? " (auto-marked)" : "")))
      : [`No classes this ${word}.`]),
    "",
    "LESSONS TAUGHT",
    ...(taught.length ? taught.map((c) => line(c, c.record!.lessonCovered!)) : ["None noted."]),
    "",
    "HOMEWORK SET",
    ...(hwSet.length ? hwSet.map((c) => line(c, c.record!.homeworkSet!)) : ["None."]),
    "",
    "HIFZ",
    `Memorised: ${r.hifz.memorized.map((s) => s.name).join(", ") || "none"}. Started: ${r.hifz.started.map((s) => s.name).join(", ") || "none"}.`,
    "",
    "TARGETS",
    ...(r.targets.length ? r.targets.map((t) => `- ${t.title} (${t.status.replace("_", " ").toLowerCase()})`) : ["None."]),
    ...(revision.length ? ["", "POINTS TO GO OVER AT HOME", ...revision.map((c) => line(c, c.record!.revision!))] : []),
    "",
    "TEACHER'S COMMENTS",
    ...(comments.length ? comments.map((c) => line(c, c.record!.comment!)) : ["None."]),
    "",
    close,
    "",
    "JazakAllah Khair,",
    `The ${siteConfig.name} team`,
    "",
    `${siteConfig.name} · ${PHONE} · ${CONTACT_EMAIL} · ${site}`,
  ].join("\n");

  return { subject, html, text };
}

"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  FileText,
  StickyNote,
  Loader2,
  X,
  AlertCircle,
  Save,
  Calendar,
  BookOpen,
  Share2,
  Users,
  Check,
} from "lucide-react";
import { PdfUploader } from "@/components/pdf-uploader";
import { PdfViewer } from "@/components/pdf-viewer";
import { FilterSelect, type FilterOption } from "@/components/admin/filter-select";
import { FormSelect } from "@/components/admin/form-select";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import {
  AdminModal,
  MODAL_FIELD,
  MODAL_LABEL,
  ModalError,
  ModalSecondary,
  ModalSubmit,
} from "@/components/admin/modal-frame";

export type CourseRef = { id: string; name: string };

export type NoteItem = {
  id: string;
  title: string;
  content: string | null;
  fileUrl: string | null;
  fileName: string | null;
  courseId: string | null;
  courseName: string | null;
  createdAt: string;
  updatedAt: string;
  sharedWith: string[]; // ids of students who can see this note
};

// A student the teacher can share notes with
export type NoteStudent = { id: string; name: string; courseIds: string[]; courseNames: string[] };

// Day a note was written, in Pakistan time like the rest of the teacher pages
// (fixed zone, so the server and browser render the same text)
export function formatNoteDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    timeZone: "Asia/Karachi",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// "edited Oct 7, 2026" when the note was changed on a later day than it was written
export function noteEditedLabel(n: NoteItem) {
  const edited = formatNoteDate(n.updatedAt);
  return edited !== formatNoteDate(n.createdAt) ? `edited ${edited}` : null;
}

// Adds/removes students on a note's share list; resolves to the new list
export async function updateNoteShares(
  noteId: string,
  change: { add?: string[]; remove?: string[] }
): Promise<string[]> {
  const res = await fetch(`/api/teacher/notes/${noteId}/shares`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Sharing failed (${res.status})`);
  return data.sharedWith as string[];
}

export function NotesManager({
  initialNotes,
  courses,
  students,
}: {
  initialNotes: NoteItem[];
  courses: CourseRef[];
  students: NoteStudent[];
}) {
  const router = useRouter();
  const [notes, setNotes] = React.useState(initialNotes);
  const [query, setQuery] = React.useState("");
  const [courseFilter, setCourseFilter] = React.useState<string>("all");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<NoteItem | null>(null);
  const [viewing, setViewing] = React.useState<NoteItem | null>(null);
  const [sharing, setSharing] = React.useState<NoteItem | null>(null);
  const [pdfViewing, setPdfViewing] = React.useState<{
    url: string;
    title: string;
  } | null>(null);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  // The note waiting on the delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<NoteItem | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  const filtered = notes.filter((n) => {
    const q = query.toLowerCase();
    const matchesQ =
      n.title.toLowerCase().includes(q) ||
      (n.content?.toLowerCase().includes(q) ?? false) ||
      (n.courseName?.toLowerCase().includes(q) ?? false);
    const matchesCourse =
      courseFilter === "all" ||
      (courseFilter === "none" && !n.courseId) ||
      n.courseId === courseFilter;
    return matchesQ && matchesCourse;
  });

  const filterOptions: FilterOption<string>[] = [
    { value: "all", label: "All notes", count: notes.length },
    { value: "none", label: "No course", count: notes.filter((n) => !n.courseId).length },
    ...courses.map((c) => ({
      value: c.id,
      label: c.name,
      count: notes.filter((n) => n.courseId === c.id).length,
    })),
  ];

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteError(null);
    setDeleting(id);
    const res = await fetch(`/api/teacher/notes/${id}`, { method: "DELETE" });
    setDeleting(null);
    if (!res.ok) {
      setDeleteError("Couldn't delete this note. Try again in a moment.");
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setDeleteTarget(null);
    router.refresh();
  }

  function handleSaved(saved: NoteItem) {
    setNotes((prev) => {
      const exists = prev.find((n) => n.id === saved.id);
      if (exists) return prev.map((n) => (n.id === saved.id ? saved : n));
      return [saved, ...prev];
    });
    setModalOpen(false);
    setEditing(null);
    router.refresh();
  }

  const actionBtn =
    "grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-primary/10 hover:text-primary";

  // Admin look: a glass toolbar (course pill, search, New Note), then glass
  // note cards with their actions in one pill. Sizes written out: Bootstrap's
  // .text-sm/.text-xs have no line height.
  return (
    <div className="space-y-5">
      {/* relative z-[5]: the course menu opens over the cards below */}
      <div className="adm-glass relative z-[5] flex flex-wrap items-center gap-[10px] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[14px] sm:px-[20px]">
        <div className="mr-auto min-w-0">
          <h2 className="text-[15px] font-bold leading-[22px]">Notes</h2>
          <p className="text-[12px] leading-[18px] text-muted-foreground">
            <span className="font-bold text-foreground">{filtered.length}</span>{" "}
            {filtered.length === 1 ? "note" : "notes"}
            {filtered.length !== notes.length && ` of ${notes.length}`}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-[8px] sm:w-auto">
          <FilterSelect label="Course" value={courseFilter} onChange={setCourseFilter} options={filterOptions} />
          <div className="relative min-w-[140px] flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-[12px] top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes"
              aria-label="Search notes"
              className="w-full rounded-full border-[1px] border-border bg-background py-[8px] pl-[36px] pr-[16px] text-[13.5px] leading-[20px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[18px] py-[9px] text-[13.5px] font-semibold leading-[20px] text-primary-foreground shadow-md transition-shadow hover:shadow-lg"
          >
            <Plus className="h-4 w-4" /> New Note
          </button>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="adm-glass rounded-2xl border-[1px] border-dashed border-border bg-card/50 p-[48px] text-center">
          <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
            <StickyNote className="h-6 w-6" />
          </div>
          <p className="mt-[12px] text-[14px] font-semibold leading-[20px]">
            {notes.length === 0 ? "No notes yet" : "No notes match your filter"}
          </p>
          {notes.length === 0 && (
            <p className="mx-auto mt-[4px] max-w-md text-[12.5px] leading-[18px] text-muted-foreground">
              Create your first note: text content and an optional PDF attachment.
            </p>
          )}
        </div>
      ) : (
        <div className="grid gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <div
              key={n.id}
              className="adm-glass flex flex-col rounded-2xl border-[1px] border-border bg-card p-[18px] transition-all hover:-translate-y-0.5 hover:border-primary/40"
            >
              <div className="flex items-start gap-[12px]">
                <div className="adm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
                  <StickyNote className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold leading-[21px]">{n.title}</p>
                  <div className="mt-[4px] flex flex-wrap gap-[6px]">
                    {n.courseName && (
                      <span className="adm-chip inline-flex items-center gap-[4px] rounded-full bg-primary/10 px-[9px] py-[2px] text-[11px] font-semibold leading-[16px] text-primary">
                        <BookOpen className="h-3 w-3" /> {n.courseName}
                      </span>
                    )}
                    {n.sharedWith.length > 0 && (
                      <button
                        onClick={() => setSharing(n)}
                        className="inline-flex items-center gap-[4px] rounded-full bg-emerald-500/15 px-[9px] py-[2px] text-[11px] font-semibold leading-[16px] text-emerald-700 transition-colors hover:bg-emerald-500/25"
                        title="Students who can see this note"
                      >
                        <Users className="h-3 w-3" /> Shared with {n.sharedWith.length}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {n.content && (
                <p className="mt-[12px] line-clamp-4 whitespace-pre-wrap text-[12.5px] leading-[18px] text-muted-foreground">
                  {n.content}
                </p>
              )}

              {n.fileUrl && (
                <button
                  onClick={() =>
                    setPdfViewing({
                      url: n.fileUrl!,
                      title: n.fileName || n.title,
                    })
                  }
                  className="adm-tile mt-[12px] inline-flex max-w-full items-center gap-[6px] self-start rounded-full border-[1px] border-border bg-background px-[10px] py-[4px] text-[11.5px] font-semibold leading-[16px] transition-colors hover:border-primary/40 hover:text-primary"
                  title="View PDF"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{n.fileName || "View PDF"}</span>
                </button>
              )}

              {/* mt-auto: the footers line up along the bottom of a row of cards */}
              <div className="mt-auto pt-[14px]">
                <div className="flex items-center justify-between gap-[8px] border-t border-border pt-[12px]">
                  <p className="inline-flex items-center gap-[5px] text-[11.5px] leading-[16px] text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatNoteDate(n.createdAt)}
                  </p>
                  <div className="inline-flex items-center gap-[2px] rounded-full border-[1px] border-border bg-background/70 p-[3px] text-muted-foreground">
                    <button onClick={() => setViewing(n)} className={actionBtn} title="View" aria-label="View note">
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setSharing(n)}
                      className={actionBtn}
                      title="Share with students"
                      aria-label="Share note"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditing(n);
                        setModalOpen(true);
                      }}
                      className={actionBtn}
                      title="Edit"
                      aria-label="Edit note"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <span aria-hidden="true" className="mx-[3px] h-4 w-px bg-border" />
                    <button
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(n);
                      }}
                      disabled={deleting === n.id}
                      className="grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50"
                      title="Delete"
                      aria-label="Delete note"
                    >
                      {deleting === n.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <NoteEditorModal
          key={editing?.id ?? "new"}
          note={editing}
          courses={courses}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {viewing && (
        <NoteViewerModal
          note={viewing}
          onOpenPdf={(url, title) => setPdfViewing({ url, title })}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
            setModalOpen(true);
          }}
          onClose={() => setViewing(null)}
        />
      )}

      {sharing && (
        <ShareNoteModal
          note={sharing}
          students={students}
          onClose={() => setSharing(null)}
          onSaved={(sharedWith) => {
            setNotes((prev) =>
              prev.map((n) => (n.id === sharing.id ? { ...n, sharedWith } : n))
            );
            setSharing(null);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this note?"
          busy={deleting === deleteTarget.id}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        >
          <span className="font-semibold text-foreground">{deleteTarget.title}</span> will be deleted
          {deleteTarget.sharedWith.length > 0 ? ", and the students it is shared with will no longer see it" : ""}.
          This cannot be undone.
        </ConfirmDialog>
      )}

      {pdfViewing && (
        <PdfViewer
          url={pdfViewing.url}
          title={pdfViewing.title}
          onClose={() => setPdfViewing(null)}
        />
      )}
    </div>
  );
}

// The frame of the notes pop-ups that aren't a plain AdminModal form (the
// editor brings its own form; the viewer has none): portalled into the
// dashboard shell with the admin's adm-modal look, an icon square, title and
// sub, optional header actions, and a scrolling body.
function NotesModalFrame({
  icon: Icon,
  title,
  sub,
  actions,
  onClose,
  closeOnBackdrop = true,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  sub: React.ReactNode;
  actions?: React.ReactNode;
  onClose: () => void;
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
}) {
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-[16px] backdrop-blur-sm animate-fade-in"
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="adm-modal flex max-h-[min(90vh,760px)] w-full max-w-[640px] flex-col overflow-hidden rounded-3xl border-[1px] border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-[12px] border-b border-border px-[24px] py-[18px]">
          <span className="adm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-bold leading-[24px]">{title}</h2>
            <div className="text-[12.5px] leading-[18px] text-muted-foreground">{sub}</div>
          </div>
          {actions}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.querySelector(".admin-dashboard") ?? document.body
  );
}

function ShareNoteModal({
  note,
  students,
  onClose,
  onSaved,
}: {
  note: NoteItem;
  students: NoteStudent[];
  onClose: () => void;
  onSaved: (sharedWith: string[]) => void;
}) {
  const [selected, setSelected] = React.useState(() => new Set(note.sharedWith));
  const [query, setQuery] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Students in the note's course first
  const ordered = React.useMemo(() => {
    const inCourse = (s: NoteStudent) => (note.courseId && s.courseIds.includes(note.courseId) ? 0 : 1);
    return [...students].sort((a, b) => inCourse(a) - inCourse(b) || a.name.localeCompare(b.name));
  }, [students, note.courseId]);
  const q = query.trim().toLowerCase();
  const visible = q ? ordered.filter((s) => s.name.toLowerCase().includes(q)) : ordered;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (students.length === 0) return;
    setError(null);
    setSaving(true);
    try {
      const sharedWith = await updateNoteShares(note.id, {
        add: Array.from(selected).filter((id) => !note.sharedWith.includes(id)),
        remove: note.sharedWith.filter((id) => !selected.has(id)),
      });
      onSaved(sharedWith);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sharing failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminModal
      icon={Share2}
      title="Share note"
      sub={<span className="block truncate">{note.title}</span>}
      onClose={onClose}
      onSubmit={save}
      footer={
        <ModalSubmit busy={saving} icon={Check}>
          Save
        </ModalSubmit>
      }
    >
      <p className="text-[12.5px] leading-[18px] text-muted-foreground">
        Ticked students can see this note in their class and on their Notes page.
      </p>

      {error && <ModalError>{error}</ModalError>}

      {students.length === 0 ? (
        <p className="rounded-xl border-[1px] border-dashed border-border p-[16px] text-center text-[12.5px] leading-[18px] text-muted-foreground">
          You don&apos;t have any students yet.
        </p>
      ) : (
        <>
          {students.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-[12px] top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students..."
                aria-label="Search students"
                className={`${MODAL_FIELD} pl-[36px]`}
              />
            </div>
          )}
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border-[1px] border-border bg-background">
            {visible.map((s) => {
              const on = selected.has(s.id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-[12px] px-[12px] py-[10px] text-left transition-colors ${
                      on ? "bg-primary/[0.07]" : "hover:bg-muted/60"
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1px] ${
                        on
                          ? "border-transparent bg-gradient-to-br from-primary to-accent text-primary-foreground"
                          : "border-border bg-card"
                      }`}
                    >
                      {on && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold leading-[19px]">{s.name}</span>
                      <span className="block truncate text-[11.5px] leading-[16px] text-muted-foreground">
                        {s.courseNames.join(", ")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className="p-[16px] text-center text-[12.5px] text-muted-foreground">
                No students match &quot;{query}&quot;
              </li>
            )}
          </ul>
          <p className="text-[12px] leading-[17px] text-muted-foreground">
            {selected.size === 0 ? (
              "Not shared with anyone"
            ) : (
              <>
                Shared with <span className="font-bold text-foreground">{selected.size}</span>{" "}
                {selected.size === 1 ? "student" : "students"}
              </>
            )}
          </p>
        </>
      )}
    </AdminModal>
  );
}

function NoteEditorModal({
  note,
  courses,
  onClose,
  onSaved,
}: {
  note: NoteItem | null;
  courses: CourseRef[];
  onClose: () => void;
  onSaved: (n: NoteItem) => void;
}) {
  return (
    <NotesModalFrame
      icon={note ? Pencil : StickyNote}
      title={note ? "Edit Note" : "New Note"}
      sub="Text and an optional PDF, filed under a course if you like"
      onClose={onClose}
      closeOnBackdrop={false}
    >
      <NoteEditorForm note={note} courses={courses} onCancel={onClose} onSaved={onSaved} />
    </NotesModalFrame>
  );
}

// The note form. Also used inside the class room's notes panel (`compact`),
// so the teacher can write notes mid-class without covering the meeting.
// The pop-up version takes the admin form look (fields, course menu, a fixed
// footer); the compact one is unchanged.
export function NoteEditorForm({
  note,
  courses,
  defaultCourseId,
  onCancel,
  onSaved,
  compact,
}: {
  note: NoteItem | null;
  courses: CourseRef[];
  // Course preselected for a new note
  defaultCourseId?: string | null;
  onCancel: () => void;
  onSaved: (n: NoteItem) => void;
  // Narrow layout for the class room's side panel
  compact?: boolean;
}) {
  const [title, setTitle] = React.useState(note?.title ?? "");
  const [content, setContent] = React.useState(note?.content ?? "");
  const [courseId, setCourseId] = React.useState(
    note?.courseId ?? defaultCourseId ?? "",
  );
  const [fileUrl, setFileUrl] = React.useState(note?.fileUrl ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Re-hydrate form state if the parent swaps in a different note while the
  // form is still mounted (e.g. after `router.refresh()` returned a server
  // copy with the fresh updatedAt). Without this, the form would keep showing
  // the version it originally mounted with — which is what "save ke
  // baad fresh dikhata" was reporting.
  React.useEffect(() => {
    setTitle(note?.title ?? "");
    setContent(note?.content ?? "");
    setCourseId(note?.courseId ?? defaultCourseId ?? "");
    setFileUrl(note?.fileUrl ?? "");
    setError(null);
  }, [note?.id, note?.updatedAt, defaultCourseId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    const url = note ? `/api/teacher/notes/${note.id}` : "/api/teacher/notes";
    const method = note ? "PATCH" : "POST";
    const fileName = fileUrl
      ? (fileUrl.split("/").pop()?.replace(/^\d+-/, "") ?? null)
      : null;

    // Use the trimmed-or-null form values for both the request AND the
    // optimistic copy we hand back, so the on-screen card reflects what the
    // user actually typed even if the server response is delayed.
    const trimmedTitle = title.trim();
    const sentContent = content.trim() ? content : null;
    const sentCourseId = courseId || null;
    const sentFileUrl = fileUrl || null;

    if (!trimmedTitle) {
      setSaving(false);
      setError("Title is required");
      return;
    }

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          title: trimmedTitle,
          content: sentContent,
          courseId: sentCourseId,
          fileUrl: sentFileUrl,
          fileName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? `Save failed (${res.status})`);
        return;
      }
      const n = data.note ?? {};
      onSaved({
        id: n.id ?? note?.id ?? `tmp-${Date.now()}`,
        title: n.title ?? trimmedTitle,
        content: n.content ?? sentContent,
        fileUrl: n.fileUrl ?? sentFileUrl,
        fileName: n.fileName ?? fileName,
        courseId: n.courseId ?? sentCourseId,
        courseName:
          n.course?.name ??
          (sentCourseId
            ? (courses.find((c) => c.id === sentCourseId)?.name ?? null)
            : null),
        createdAt: n.createdAt ?? note?.createdAt ?? new Date().toISOString(),
        updatedAt: n.updatedAt ?? new Date().toISOString(),
        sharedWith: note?.sharedWith ?? [],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setSaving(false);
    }
  }

  if (!compact) {
    // The pop-up: fields scroll, the buttons stay at the bottom
    return (
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-[16px] overflow-y-auto px-[24px] py-[20px]">
          {error && <ModalError>{error}</ModalError>}

          <div>
            <label htmlFor="note-title" className={MODAL_LABEL}>
              Title *
            </label>
            <input
              id="note-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Tajweed — Madd rules reference"
              className={MODAL_FIELD}
            />
          </div>

          <div>
            <span className={MODAL_LABEL}>Course (optional)</span>
            <FormSelect
              label="Course"
              value={courseId}
              onChange={setCourseId}
              options={[{ value: "", label: "No specific course" }, ...courses.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </div>

          <div>
            <label htmlFor="note-content" className={MODAL_LABEL}>
              Notes (text)
            </label>
            <textarea
              id="note-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder="Write your notes here..."
              className={`${MODAL_FIELD} resize-y`}
            />
          </div>

          <div>
            <span className={MODAL_LABEL}>Attached PDF (optional)</span>
            <PdfUploader value={fileUrl} onChange={setFileUrl} folder="notes" />
          </div>
        </div>

        <div className="flex items-center justify-end gap-[8px] border-t border-border px-[24px] py-[16px]">
          <ModalSecondary onClick={onCancel}>Cancel</ModalSecondary>
          <ModalSubmit busy={saving} icon={Save}>
            {note ? "Update note" : "Create note"}
          </ModalSubmit>
        </div>
      </form>
    );
  }

  // Compact: the class room's narrow notes panel (unchanged)
  const labelClass = "block font-semibold text-muted-foreground text-[11px] mb-1";
  const fieldClass =
    "w-full rounded-xl border border-border bg-background focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 px-3 py-2 text-xs";
  const buttonSize = "px-3 py-1.5 text-xs";

  return (
    <form onSubmit={submit} className="p-3 space-y-2.5">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <div>
        <label className={labelClass}>Title *</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Tajweed — Madd rules reference"
          className={fieldClass}
        />
      </div>

      <div>
        <label className={labelClass}>Notes (text)</label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          placeholder="Write your notes here..."
          className={`${fieldClass} resize-y font-mono`}
        />
      </div>

      <div>
        <label className={labelClass}>Attached PDF (optional)</label>
        <PdfUploader value={fileUrl} onChange={setFileUrl} folder="notes" />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className={`rounded-full border border-border font-semibold hover:bg-muted ${buttonSize}`}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-accent font-semibold text-primary-foreground shadow-md disabled:opacity-60 ${buttonSize}`}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {note ? "Update note" : "Save note"}
        </button>
      </div>
    </form>
  );
}

function NoteViewerModal({
  note,
  onOpenPdf,
  onEdit,
  onClose,
}: {
  note: NoteItem;
  onOpenPdf: (url: string, title: string) => void;
  onEdit: () => void;
  onClose: () => void;
}) {
  const edited = noteEditedLabel(note);
  return (
    <NotesModalFrame
      icon={StickyNote}
      title={note.title}
      sub={
        <span className="flex flex-wrap items-center gap-x-[12px] gap-y-[2px]">
          <span className="inline-flex items-center gap-[5px]">
            <Calendar className="h-3.5 w-3.5" /> {formatNoteDate(note.createdAt)}
            {edited && ` · ${edited}`}
          </span>
          {note.courseName && (
            <span className="inline-flex items-center gap-[5px]">
              <BookOpen className="h-3.5 w-3.5" /> {note.courseName}
            </span>
          )}
        </span>
      }
      actions={
        <button
          type="button"
          onClick={onEdit}
          className="adm-badge inline-flex shrink-0 items-center gap-[6px] rounded-full px-[12px] py-[6px] text-[12.5px] font-semibold leading-[18px] text-primary transition-[filter,box-shadow]"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
      }
      onClose={onClose}
    >
      <div className="min-h-0 flex-1 space-y-[16px] overflow-y-auto px-[24px] py-[20px]">
        {note.content ? (
          <pre className="whitespace-pre-wrap font-sans text-[14px] leading-[22px]">{note.content}</pre>
        ) : (
          <p className="text-[13.5px] italic text-muted-foreground">(No text content)</p>
        )}

        {note.fileUrl && (
          <div className="adm-tile flex items-center gap-[10px] rounded-xl border-[1px] border-border bg-background p-[12px]">
            <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-4 w-4" />
            </span>
            <p className="min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-[19px]">
              {note.fileName || "Attached PDF"}
            </p>
            <button
              type="button"
              onClick={() => onOpenPdf(note.fileUrl!, note.fileName || note.title)}
              className="inline-flex shrink-0 items-center gap-[6px] rounded-full bg-gradient-to-r from-primary to-accent px-[14px] py-[7px] text-[12.5px] font-semibold leading-[18px] text-primary-foreground shadow-md"
            >
              <Eye className="h-3.5 w-3.5" /> View PDF
            </button>
          </div>
        )}
      </div>
    </NotesModalFrame>
  );
}

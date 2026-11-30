"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  FileText,
  Edit2,
  Trash2,
  Video,
  Music,
  Paperclip,
  Clock,
  Users,
  Loader2,
  BookOpen,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { PdfUploader } from "@/components/pdf-uploader";
import { PdfViewer } from "@/components/pdf-viewer";
import { AdminModal, MODAL_FIELD, MODAL_LABEL, ModalError, ModalSubmit } from "@/components/admin/modal-frame";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

type Course = {
  id: string;
  name: string;
  level: string;
  lessonCount: number;
};

type StudentRef = { id: string; name: string };

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  fileUrl: string | null;
  duration: number | null;
  order: number;
  isPublished: boolean;
  completionsCount: number;
  assignedTo: StudentRef[];
};

type EnrolledStudent = { id: string; name: string; email: string };

export function LessonsManager({
  courses,
  activeCourseId,
  initialLessons,
  enrolledStudents,
}: {
  courses: Course[];
  activeCourseId: string | null;
  initialLessons: Lesson[];
  enrolledStudents: EnrolledStudent[];
}) {
  const router = useRouter();
  const [lessons, setLessons] = React.useState(initialLessons);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Lesson | null>(null);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [viewingPdf, setViewingPdf] = React.useState<{ url: string; title: string } | null>(null);
  // The lesson waiting on the delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<Lesson | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLessons(initialLessons);
  }, [initialLessons]);

  if (courses.length === 0) {
    return (
      <div className="adm-glass rounded-2xl border-[1px] border-dashed border-border bg-card/50 p-[48px] text-center">
        <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
          <BookOpen className="h-6 w-6" />
        </div>
        <h3 className="mt-[12px] text-[15px] font-bold leading-[22px]">No courses assigned</h3>
        <p className="mt-[4px] text-[13px] leading-[19px] text-muted-foreground">
          Admin needs to assign you a course before you can create lessons
        </p>
      </div>
    );
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(deleteTarget.id);
    const res = await fetch(`/api/lessons/${deleteTarget.id}`, { method: "DELETE" });
    setDeleting(null);
    if (res.ok) {
      setLessons(lessons.filter((l) => l.id !== deleteTarget.id));
      setDeleteTarget(null);
      router.refresh();
    } else {
      setDeleteError("Couldn't delete this lesson. Try again in a moment.");
    }
  }

  async function togglePublish(lesson: Lesson) {
    const res = await fetch(`/api/lessons/${lesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !lesson.isPublished }),
    });
    if (res.ok) {
      setLessons(lessons.map((l) => (l.id === lesson.id ? { ...l, isPublished: !l.isPublished } : l)));
      router.refresh();
    }
  }

  function handleSaved(lesson: Lesson) {
    if (editing) {
      setLessons(lessons.map((l) => (l.id === lesson.id ? lesson : l)));
    } else {
      setLessons([...lessons, lesson]);
    }
    setModalOpen(false);
    setEditing(null);
    router.refresh();
  }

  const activeCourse = courses.find((c) => c.id === activeCourseId);
  const actionBtn =
    "grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-primary/10 hover:text-primary";

  // Admin look: the course tabs as a segmented bar beside Add Lesson, then
  // one glass card with a row per lesson and the row actions in one pill.
  // Sizes written out: Bootstrap's .text-sm/.text-xs have no line height.
  return (
    <div className="space-y-5">
      <div className="adm-glass flex flex-wrap items-center gap-[12px] rounded-2xl border-[1px] border-border bg-card p-[12px] sm:px-[16px]">
        <nav
          aria-label="Courses"
          className="adm-seg flex flex-wrap gap-[2px] rounded-[20px] border-[1px] border-border bg-muted/60 p-[3px]"
        >
          {courses.map((c) => {
            const isActive = c.id === activeCourseId;
            return (
              <Link
                key={c.id}
                href={`/app/teacher/lessons?courseId=${c.id}`}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-[8px] rounded-full px-[14px] py-[6px] text-[13px] font-semibold leading-[18px] transition-all ${
                  isActive
                    ? "adm-badge bg-gradient-to-r from-primary to-accent text-primary-foreground"
                    : "text-muted-foreground hover:bg-card hover:text-foreground"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {c.name}
                <span
                  className={`adm-count rounded-full px-[7px] py-[1px] text-[11px] font-bold leading-[16px] ${
                    isActive ? "bg-white/20" : "bg-foreground/[0.07]"
                  }`}
                >
                  {c.lessonCount}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="flex-1" />
        {activeCourseId && (
          <button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[18px] py-[9px] text-[13.5px] font-semibold leading-[20px] text-primary-foreground shadow-md transition-shadow hover:shadow-lg"
          >
            <Plus className="h-4 w-4" /> Add Lesson
          </button>
        )}
      </div>

      {lessons.length === 0 ? (
        <div className="adm-glass rounded-2xl border-[1px] border-dashed border-border bg-card/50 p-[48px] text-center">
          <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="mt-[12px] text-[15px] font-bold leading-[22px]">No lessons yet</h3>
          <p className="mt-[4px] text-[13px] leading-[19px] text-muted-foreground">
            Click &quot;Add Lesson&quot; to create the first lesson{activeCourse ? ` for ${activeCourse.name}` : ""}
          </p>
        </div>
      ) : (
        <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
          <div className="px-[20px] py-[14px]">
            <h2 className="text-[15px] font-bold leading-[20px]">{activeCourse?.name ?? "Lessons"}</h2>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"} ·{" "}
              {lessons.filter((l) => l.isPublished).length} published
            </p>
          </div>
          <ul className="adm-rows divide-y divide-border border-t border-border">
            {lessons.map((l, i) => (
              <li
                key={l.id}
                className="flex flex-wrap items-start gap-[14px] px-[16px] py-[16px] stagger-item sm:flex-nowrap sm:px-[20px]"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <div className="adm-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-[14px] font-bold leading-[20px] text-primary">
                  {l.order}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <h3 className="text-[15px] font-bold leading-[21px]">{l.title}</h3>
                    {!l.isPublished && (
                      <span className="inline-flex items-center gap-[4px] rounded-full bg-amber-500/15 px-[8px] py-[1px] text-[10.5px] font-bold leading-[16px] text-amber-700">
                        <EyeOff className="h-3 w-3" /> Draft
                      </span>
                    )}
                  </div>
                  {l.description && (
                    <p className="mt-[2px] line-clamp-2 text-[12.5px] leading-[18px] text-muted-foreground">
                      {l.description}
                    </p>
                  )}
                  <div className="mt-[8px] flex flex-wrap items-center gap-x-[14px] gap-y-[4px] text-[12px] leading-[17px] text-muted-foreground">
                    {l.videoUrl && (
                      <span className="inline-flex items-center gap-[5px] font-semibold text-primary">
                        <Video className="h-3.5 w-3.5" /> Video
                      </span>
                    )}
                    {l.audioUrl && (
                      <span className="inline-flex items-center gap-[5px] font-semibold text-primary">
                        <Music className="h-3.5 w-3.5" /> Audio
                      </span>
                    )}
                    {l.fileUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setViewingPdf({ url: l.fileUrl!, title: l.title });
                        }}
                        className="inline-flex items-center gap-[5px] font-semibold text-primary hover:underline"
                        title="View PDF in app"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> View PDF
                      </button>
                    )}
                    {l.duration && (
                      <span className="inline-flex items-center gap-[5px]">
                        <Clock className="h-3.5 w-3.5" /> {l.duration} min
                      </span>
                    )}
                    <span className="inline-flex items-center gap-[5px]">
                      <Users className="h-3.5 w-3.5" /> {l.completionsCount} completed
                    </span>
                  </div>
                  {l.assignedTo.length > 0 ? (
                    <div className="mt-[8px] flex flex-wrap items-center gap-[6px]">
                      <span className="text-[10.5px] font-bold uppercase leading-[16px] tracking-[0.08em] text-muted-foreground">
                        Assigned
                      </span>
                      {l.assignedTo.map((s) => (
                        <span
                          key={s.id}
                          className="adm-chip rounded-full bg-primary/10 px-[9px] py-[2px] text-[11.5px] font-semibold leading-[16px] text-primary"
                        >
                          {s.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-[8px] flex items-start gap-[5px] text-[11.5px] font-semibold leading-[16px] text-rose-600">
                      <AlertTriangle className="mt-[1px] h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Not assigned to any student, so no one sees this lesson
                    </p>
                  )}
                </div>
                {/* phones: the actions get their own line under the lesson, lined up with its text */}
                <div className="flex w-full pl-[54px] sm:w-auto sm:pl-0">
                <div className="inline-flex shrink-0 items-center gap-[2px] rounded-full border-[1px] border-border bg-background/70 p-[3px] text-muted-foreground">
                  <button
                    onClick={() => togglePublish(l)}
                    className={actionBtn}
                    title={l.isPublished ? "Published: click to hide from students" : "Draft: click to publish"}
                    aria-label={l.isPublished ? "Unpublish" : "Publish"}
                  >
                    {l.isPublished ? <Eye className="h-3.5 w-3.5 text-emerald-600" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => {
                      setEditing(l);
                      setModalOpen(true);
                    }}
                    className={actionBtn}
                    title="Edit"
                    aria-label="Edit lesson"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <span aria-hidden="true" className="mx-[3px] h-4 w-px bg-border" />
                  <button
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(l);
                    }}
                    disabled={deleting === l.id}
                    className="grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50"
                    title="Delete"
                    aria-label="Delete lesson"
                  >
                    {deleting === l.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this lesson?"
          busy={deleting === deleteTarget.id}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        >
          <span className="font-semibold text-foreground">{deleteTarget.title}</span> will be removed for every
          student it is assigned to, and their progress will be recalculated.
        </ConfirmDialog>
      )}

      {modalOpen && activeCourseId && (
        <LessonModal
          courseId={activeCourseId}
          lesson={editing}
          enrolledStudents={enrolledStudents}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {viewingPdf && (
        <PdfViewer
          url={viewingPdf.url}
          title={viewingPdf.title}
          onClose={() => setViewingPdf(null)}
        />
      )}
    </div>
  );
}

function LessonModal({
  courseId,
  lesson,
  enrolledStudents,
  onClose,
  onSaved,
}: {
  courseId: string;
  lesson: Lesson | null;
  enrolledStudents: EnrolledStudent[];
  onClose: () => void;
  onSaved: (lesson: Lesson) => void;
}) {
  const [title, setTitle] = React.useState(lesson?.title ?? "");
  const [description, setDescription] = React.useState(lesson?.description ?? "");
  const [content, setContent] = React.useState(lesson?.content ?? "");
  const [videoUrl, setVideoUrl] = React.useState(lesson?.videoUrl ?? "");
  const [audioUrl, setAudioUrl] = React.useState(lesson?.audioUrl ?? "");
  const [fileUrl, setFileUrl] = React.useState(lesson?.fileUrl ?? "");
  const [duration, setDuration] = React.useState<number | "">(lesson?.duration ?? "");
  const [studentIds, setStudentIds] = React.useState<Set<string>>(
    () => new Set(lesson?.assignedTo.map((s) => s.id) ?? [])
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function toggleStudent(id: string) {
    setStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setStudentIds((prev) =>
      prev.size === enrolledStudents.length
        ? new Set()
        : new Set(enrolledStudents.map((s) => s.id))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (studentIds.size === 0) {
      setError("Pick at least one student to assign this lesson to");
      return;
    }
    setLoading(true);

    const url = lesson ? `/api/lessons/${lesson.id}` : "/api/lessons";
    const method = lesson ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        title,
        description: description || null,
        content: content || null,
        videoUrl: videoUrl || null,
        audioUrl: audioUrl || null,
        fileUrl: fileUrl || null,
        duration: typeof duration === "number" ? duration : null,
        studentIds: Array.from(studentIds),
      }),
    });
    setLoading(false);
    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Save failed");
      return;
    }

    const assignedTo: StudentRef[] = Array.isArray(data.lesson.assignments)
      ? data.lesson.assignments.map((a: { student: StudentRef }) => a.student)
      : Array.from(studentIds).map((id) => ({
          id,
          name: enrolledStudents.find((s) => s.id === id)?.name ?? "Student",
        }));

    onSaved({
      id: data.lesson.id,
      title: data.lesson.title,
      description: data.lesson.description,
      content: data.lesson.content,
      videoUrl: data.lesson.videoUrl,
      audioUrl: data.lesson.audioUrl,
      fileUrl: data.lesson.fileUrl,
      duration: data.lesson.duration,
      order: data.lesson.order,
      isPublished: data.lesson.isPublished,
      completionsCount: lesson?.completionsCount ?? 0,
      assignedTo,
    });
  }

  const allPicked = enrolledStudents.length > 0 && studentIds.size === enrolledStudents.length;

  return (
    <AdminModal
      icon={lesson ? Edit2 : FileText}
      title={lesson ? "Edit Lesson" : "Create New Lesson"}
      sub="Only the students you pick will see it in their panel"
      onClose={onClose}
      onSubmit={handleSubmit}
      closeOnBackdrop={false}
      maxWidth="max-w-[640px]"
      footer={
        <ModalSubmit busy={loading} icon={CheckCircle2}>
          {lesson ? "Save Changes" : "Create Lesson"}
        </ModalSubmit>
      }
    >
      {error && <ModalError>{error}</ModalError>}

      <div>
        <label htmlFor="lesson-title" className={MODAL_LABEL}>
          Title *
        </label>
        <input
          id="lesson-title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Lesson 1 - Introduction to Tajweed"
          className={MODAL_FIELD}
        />
      </div>

      {/* Assign to students (required) */}
      <div>
        <div className="mb-[6px] flex items-center justify-between gap-[8px]">
          <span className="text-[12.5px] font-semibold leading-[18px] text-muted-foreground">
            Assign to students *{" "}
            <span className="font-bold text-foreground">
              ({studentIds.size}/{enrolledStudents.length})
            </span>
          </span>
          {enrolledStudents.length > 0 && (
            <button
              type="button"
              onClick={toggleAll}
              className="adm-badge rounded-full px-[10px] py-[3px] text-[11.5px] font-semibold leading-[16px] text-primary transition-[filter,box-shadow]"
            >
              {allPicked ? "Clear all" : "Select all"}
            </button>
          )}
        </div>
        {enrolledStudents.length === 0 ? (
          <p className="rounded-xl border-[1px] border-amber-500/30 bg-amber-500/10 p-[12px] text-[12.5px] leading-[18px] text-amber-700">
            No students enrolled in this course yet. Lessons need at least one student to assign to.
          </p>
        ) : (
          <div className="max-h-44 space-y-[4px] overflow-y-auto rounded-xl border-[1px] border-border bg-background p-[6px]">
            {enrolledStudents.map((s) => {
              const checked = studentIds.has(s.id);
              return (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-center gap-[10px] rounded-lg px-[10px] py-[8px] transition-colors ${
                    checked ? "bg-primary/10" : "hover:bg-muted/60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleStudent(s.id)}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-[hsl(var(--primary))]"
                  />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-[20px]">{s.name}</span>
                  <span className="hidden truncate text-[11.5px] leading-[16px] text-muted-foreground sm:block">
                    {s.email}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <label htmlFor="lesson-description" className={MODAL_LABEL}>
          Short description
        </label>
        <input
          id="lesson-description"
          value={description ?? ""}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="One-line summary for the lesson card"
          className={MODAL_FIELD}
        />
      </div>

      <div>
        <label htmlFor="lesson-content" className={MODAL_LABEL}>
          Lesson content (text)
        </label>
        <textarea
          id="lesson-content"
          value={content ?? ""}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          placeholder="Notes, instructions, references..."
          className={`${MODAL_FIELD} resize-none`}
        />
      </div>

      <div className="grid gap-[16px] sm:grid-cols-2">
        <div>
          <label htmlFor="lesson-video" className={`${MODAL_LABEL} inline-flex items-center gap-[6px]`}>
            <Video className="h-3.5 w-3.5" /> Video URL (YouTube/Vimeo)
          </label>
          <input
            id="lesson-video"
            type="url"
            value={videoUrl ?? ""}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className={MODAL_FIELD}
          />
        </div>
        <div>
          <label htmlFor="lesson-audio" className={`${MODAL_LABEL} inline-flex items-center gap-[6px]`}>
            <Music className="h-3.5 w-3.5" /> Audio URL
          </label>
          <input
            id="lesson-audio"
            type="url"
            value={audioUrl ?? ""}
            onChange={(e) => setAudioUrl(e.target.value)}
            placeholder="https://..."
            className={MODAL_FIELD}
          />
        </div>
      </div>

      <div>
        <span className={`${MODAL_LABEL} inline-flex items-center gap-[6px]`}>
          <Paperclip className="h-3.5 w-3.5" /> Attached PDF
        </span>
        <PdfUploader value={fileUrl ?? ""} onChange={setFileUrl} folder="lessons" />
      </div>

      <div className="grid gap-[16px] sm:grid-cols-2">
        <div>
          <label htmlFor="lesson-duration" className={`${MODAL_LABEL} inline-flex items-center gap-[6px]`}>
            <Clock className="h-3.5 w-3.5" /> Estimated duration (min)
          </label>
          <input
            id="lesson-duration"
            type="number"
            min={1}
            value={duration}
            onChange={(e) => setDuration(e.target.value ? Number(e.target.value) : "")}
            placeholder="15"
            className={MODAL_FIELD}
          />
        </div>
      </div>
    </AdminModal>
  );
}

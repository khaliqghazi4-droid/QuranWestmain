import type { Prisma } from "@prisma/client";
import { isYmd } from "@/lib/report-period";

// Student targets (StudentTarget): the shape the API returns and checks its
// input against. Shared by /api/students/[id]/targets and /api/targets/[id].

export type TargetStatusValue = "PENDING" | "COMPLETED" | "NOT_COMPLETED";

export type TargetJson = {
  id: string;
  title: string;
  detail: string | null;
  dueDate: string | null; // "YYYY-MM-DD"
  status: TargetStatusValue;
  closedAt: string | null;
  createdAt: string;
  setByName: string | null;
  canEdit: boolean;
};

export const TARGET_SELECT = {
  id: true,
  title: true,
  detail: true,
  dueDate: true,
  status: true,
  closedAt: true,
  createdAt: true,
  setById: true,
  setBy: { select: { name: true } },
} satisfies Prisma.StudentTargetSelect;

type TargetRow = Prisma.StudentTargetGetPayload<{ select: typeof TARGET_SELECT }>;

export function toTargetJson(t: TargetRow, viewer: { id: string; role: string }): TargetJson {
  return {
    id: t.id,
    title: t.title,
    detail: t.detail,
    dueDate: t.dueDate?.toISOString().slice(0, 10) ?? null,
    status: t.status,
    closedAt: t.closedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    setByName: t.setBy?.name ?? null,
    canEdit: viewer.role === "ADMIN" || t.setById === viewer.id,
  };
}

const STATUSES: TargetStatusValue[] = ["PENDING", "COMPLETED", "NOT_COMPLETED"];

// The fields a request sets; `requireTitle` when creating
export function parseTargetInput(
  body: unknown,
  requireTitle: boolean
):
  | { error: string }
  | { title?: string; detail?: string | null; dueDate?: Date | null; status?: TargetStatusValue } {
  if (!body || typeof body !== "object") return { error: "Invalid request" };
  const b = body as Record<string, unknown>;
  const out: { title?: string; detail?: string | null; dueDate?: Date | null; status?: TargetStatusValue } = {};

  if (b.title !== undefined || requireTitle) {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    if (!title) return { error: "Give the target a title" };
    if (title.length > 160) return { error: "Keep the title under 160 characters" };
    out.title = title;
  }
  if (b.detail !== undefined) {
    if (b.detail !== null && typeof b.detail !== "string") return { error: "Invalid detail" };
    const detail = (b.detail ?? "").trim();
    if (detail.length > 1000) return { error: "Keep the detail under 1000 characters" };
    out.detail = detail || null;
  }
  if (b.dueDate !== undefined) {
    if (b.dueDate === null || b.dueDate === "") out.dueDate = null;
    else if (typeof b.dueDate === "string" && isYmd(b.dueDate)) out.dueDate = new Date(`${b.dueDate}T00:00:00.000Z`);
    else return { error: "Invalid due date" };
  }
  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status as TargetStatusValue)) return { error: "Invalid status" };
    out.status = b.status as TargetStatusValue;
  }
  return out;
}

"use client";

import { usePathname } from "next/navigation";

// Shows its children everywhere except the dashboards (/app…). Used for the
// floating WhatsApp button, which is for website visitors: the admin didn't
// want it over their dashboard, and on the student and teacher dashboards it
// lives in the sidebar instead (dashboard/sidebar.tsx).
export default function HideOnAdmin({ children }) {
  const pathname = usePathname();
  if (pathname === "/app" || pathname?.startsWith("/app/")) return null;
  return children;
}

import { notFound } from "next/navigation";
import { SidebarNav } from "../../../components/site-sidebar";
import type { NavSlice } from "../../../components/nav-slice";
import { buildNav, type NavInput } from "../../../lib/nav-groups";

// Test-only route (not in nav or docs-data): the library has no pieces you made yet, so this renders the sidebar from
// made-up composites and sections, grouped by the same `buildNav` the docs-data generator uses.
const PIECES: NavInput[] = [
  { name: "utils", title: "Utils", status: "stock", layer: "system" },
  { name: "button", title: "Button", status: "stock", layer: "ui" },
  { name: "signup-form", title: "Signup Form", status: "experimental", layer: "composite", categories: ["forms"] },
  { name: "login-form", title: "Login Form", status: "experimental", layer: "composite", categories: ["forms"] },
  { name: "app-header", title: "App Header", status: "experimental", layer: "composite" },
];

const SECTIONS = [
  { id: "forms", label: "Forms" },
  { id: "empty-section", label: "Empty section" },
];

export default function SectionsFixture() {
  // Production builds must not ship a made-up sidebar.
  if (process.env.NODE_ENV === "production") notFound();
  const groups: NavSlice = buildNav(PIECES, SECTIONS);
  return (
    <main data-testid="sections-fixture" className="p-6">
      <SidebarNav groups={groups} />
    </main>
  );
}

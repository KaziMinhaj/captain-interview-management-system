/**
 * The permission catalog. Every action the app can check is listed here once, so the
 * Roles screen, the default roles and the authorization check cannot drift apart.
 * Safe to import from client components (no server-only code).
 */
export type PermissionDef = {
  key: string;
  label: string;
  hint: string;
  group: string;
  /** Can be limited to "own" records (jobs the user manages) instead of all. */
  scoped?: boolean;
};

export const PERMISSIONS = [
  { key: "candidate.view", label: "View candidates", hint: "Open the candidate list, profiles and CV files.", group: "Candidates", scoped: true },
  { key: "candidate.create", label: "Add candidates", hint: "Add a candidate and upload their CV.", group: "Candidates" },
  { key: "candidate.edit", label: "Edit candidates", hint: "Edit details, tags, remarks and documents on a profile.", group: "Candidates" },
  { key: "candidate.export", label: "Export candidates", hint: "Download the candidate list as CSV.", group: "Candidates" },
  { key: "application.move", label: "Change status", hint: "Move a candidate to another status (Waiting list, Rejected, ...).", group: "Candidates", scoped: true },
  { key: "remark.hide", label: "Hide remarks", hint: "Hide a remark from a profile.", group: "Candidates" },
  { key: "waiting.view", label: "View waiting list", hint: "Open the waiting list and follow-up reminders.", group: "Waiting list" },
  { key: "job.view", label: "View positions", hint: "Open the Positions page.", group: "Positions" },
  { key: "job.create", label: "Add positions", hint: "Create a new position.", group: "Positions" },
  { key: "job.edit", label: "Edit positions", hint: "Change a position's status.", group: "Positions", scoped: true },
  { key: "users.manage", label: "Manage users", hint: "Invite users, change their role, deactivate them.", group: "Administration" },
  { key: "roles.manage", label: "Manage roles", hint: "Add, edit and remove roles and their permissions.", group: "Administration" },
  { key: "lists.manage", label: "Manage lists", hint: "Edit sources, rejection reasons and tags.", group: "Administration" },
  { key: "audit.view", label: "View audit log", hint: "Open the audit log.", group: "Administration" },
] as const satisfies readonly PermissionDef[];

export type Action = (typeof PERMISSIONS)[number]["key"];
export type Scope = "ALL" | "OWN";
export type PermissionMap = Partial<Record<Action, Scope>>;

export const ACTIONS = PERMISSIONS.map((p) => p.key) as Action[];
export const isAction = (s: string): s is Action => (ACTIONS as string[]).includes(s);
export const isScoped = (a: Action) => PERMISSIONS.some((p) => p.key === a && "scoped" in p && p.scoped);

const all = (): PermissionMap => Object.fromEntries(ACTIONS.map((a) => [a, "ALL" as Scope]));

/** Roles created by the migration and seed. ADMIN is locked: it always holds every permission. */
export const DEFAULT_ROLES: { id: string; key: string; name: string; description: string; permissions: PermissionMap }[] = [
  { id: "role_admin", key: "ADMIN", name: "Admin", description: "Full access, including users, roles and lists.", permissions: all() },
  {
    id: "role_recruiter",
    key: "RECRUITER",
    name: "Recruiter",
    description: "Adds and manages candidates and positions.",
    permissions: {
      "candidate.view": "ALL", "candidate.create": "ALL", "candidate.edit": "ALL", "candidate.export": "ALL",
      "application.move": "ALL", "waiting.view": "ALL", "job.view": "ALL", "job.create": "ALL", "job.edit": "ALL",
    },
  },
  {
    id: "role_hiring_manager",
    key: "HIRING_MANAGER",
    name: "Hiring manager",
    description: "Sees candidates for the positions they manage.",
    permissions: { "candidate.view": "OWN", "application.move": "OWN", "job.edit": "OWN" },
  },
  {
    id: "role_interviewer",
    key: "INTERVIEWER",
    name: "Interviewer",
    description: "Sees only candidates assigned to them.",
    permissions: { "candidate.view": "OWN" },
  },
];

export const ADMIN_ROLE_KEY = "ADMIN";

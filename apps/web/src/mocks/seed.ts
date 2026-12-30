import type { ProjectStatus } from "@/types/project";
import type { TaskPriority, TaskStatus } from "@/types/task";
import type { SampleUser } from "@/types/user";

/** Sample data for the UI prototype. Dates are day offsets from today, so the demo never looks stale. */

export const ADMIN_ID = "u-ava";
export const EMPLOYEE_ID = "u-diego";

export const SEED_USERS: SampleUser[] = [
  { id: "u-ava", name: "Ava Lindqvist", jobTitle: "Head of Delivery", email: "ava.lindqvist@northbeam.example", department: "Operations", role: "ADMIN", skills: ["Delivery", "Planning", "Budgeting"], location: "Stockholm", joinedAt: "2021-03-15", bio: "Keeps client work moving and teams unblocked." },
  { id: "u-rohan", name: "Rohan Mehta", jobTitle: "Project Manager", email: "rohan.mehta@northbeam.example", department: "Operations", role: "PROJECT_MANAGER", skills: ["Scrum", "Roadmaps", "Jira"], location: "Pune", joinedAt: "2021-09-01", bio: "Runs the finance and logistics accounts." },
  { id: "u-grace", name: "Grace Okafor", jobTitle: "Project Manager", email: "grace.okafor@northbeam.example", department: "Operations", role: "PROJECT_MANAGER", skills: ["Discovery", "Stakeholders", "Risk"], location: "Lagos", joinedAt: "2022-02-14", bio: "Leads healthcare and education projects." },
  { id: "u-diego", name: "Diego Ramos", jobTitle: "Senior Frontend Developer", email: "diego.ramos@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["React", "TypeScript", "Accessibility"], location: "Lisbon", joinedAt: "2022-05-02", bio: "Cares about fast, accessible interfaces." },
  { id: "u-mei", name: "Mei Tanaka", jobTitle: "Backend Developer", email: "mei.tanaka@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["Node.js", "PostgreSQL", "Redis"], location: "Osaka", joinedAt: "2022-08-22", bio: "Database design and API performance." },
  { id: "u-lukas", name: "Lukas Weber", jobTitle: "Full-Stack Developer", email: "lukas.weber@northbeam.example", department: "Engineering", role: "TEAM_LEAD", skills: ["Next.js", "Express", "Prisma"], location: "Berlin", joinedAt: "2023-01-09", bio: "Moves between the browser and the database." },
  { id: "u-priya", name: "Priya Nair", jobTitle: "QA Engineer", email: "priya.nair@northbeam.example", department: "Quality", role: "TESTER", skills: ["Playwright", "Test plans", "API testing"], location: "Kochi", joinedAt: "2022-11-07", bio: "Finds the bug before the client does." },
  { id: "u-samuel", name: "Samuel Adeyemi", jobTitle: "QA Engineer", email: "samuel.adeyemi@northbeam.example", department: "Quality", role: "TESTER", skills: ["Regression", "Performance", "k6"], location: "Manchester", joinedAt: "2023-06-19", bio: "Load tests and release sign-off." },
  { id: "u-elena", name: "Elena Petrova", jobTitle: "Product Designer", email: "elena.petrova@northbeam.example", department: "Design", role: "DEVELOPER", skills: ["Figma", "Design systems", "Research"], location: "Sofia", joinedAt: "2022-04-11", bio: "Owns the shared design system." },
  { id: "u-noah", name: "Noah Bennett", jobTitle: "DevOps Engineer", email: "noah.bennett@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["AWS", "Terraform", "CI/CD"], location: "Toronto", joinedAt: "2021-12-06", bio: "Pipelines, infrastructure and monitoring." },
  { id: "u-fatima", name: "Fatima Zahra", jobTitle: "Mobile Developer", email: "fatima.zahra@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["React Native", "Swift", "Kotlin"], location: "Casablanca", joinedAt: "2023-03-27", bio: "Builds the apps people use on the move." },
  { id: "u-oliver", name: "Oliver Grant", jobTitle: "Data Engineer", email: "oliver.grant@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["Python", "SQL", "Airflow"], location: "Dublin", joinedAt: "2023-10-16", bio: "Turns raw events into useful reports." },
  { id: "u-hannah", name: "Hannah Cole", jobTitle: "Client Partner", email: "hannah.cole@northbeam.example", department: "Operations", role: "VIEWER", skills: ["Account management"], location: "Bristol", joinedAt: "2024-02-05", bio: "Keeps clients informed about progress." },
];

export interface SeedProject {
  id: string;
  key: string;
  name: string;
  client: string;
  description: string;
  status: ProjectStatus;
  managerId: string;
  memberIds: string[];
  startOffset: number;
  endOffset: number;
}

export const SEED_PROJECTS: SeedProject[] = [
  { id: "p-atlas", key: "ATL", name: "Atlas Banking Portal", client: "Meridian Bank", description: "Customer portal for accounts, payments and statements, replacing a legacy system.", status: "ACTIVE", managerId: "u-rohan", memberIds: ["u-diego", "u-mei", "u-priya", "u-elena", "u-hannah"], startOffset: -75, endOffset: 34 },
  { id: "p-carepath", key: "CRP", name: "CarePath Scheduling", client: "Fernhill Clinics", description: "Appointment booking and reminders for a network of 14 clinics.", status: "ACTIVE", managerId: "u-grace", memberIds: ["u-lukas", "u-diego", "u-samuel", "u-elena"], startOffset: -48, endOffset: 12 },
  { id: "p-freight", key: "FRT", name: "FreightLine Tracking", client: "Halden Logistics", description: "Live shipment tracking for dispatchers, drivers and customers.", status: "ACTIVE", managerId: "u-rohan", memberIds: ["u-fatima", "u-mei", "u-noah", "u-priya"], startOffset: -60, endOffset: 58 },
  { id: "p-lumen", key: "LUM", name: "Lumen Learning App", client: "Lumen Academy", description: "Mobile lessons and progress tracking for adult learners.", status: "ACTIVE", managerId: "u-grace", memberIds: ["u-fatima", "u-elena", "u-samuel", "u-diego"], startOffset: -20, endOffset: 96 },
  { id: "p-insight", key: "INS", name: "Insight Reporting", client: "Verdant Retail", description: "Sales and stock reporting across 60 stores.", status: "ON_HOLD", managerId: "u-rohan", memberIds: ["u-oliver", "u-mei"], startOffset: -90, endOffset: 45 },
  { id: "p-relay", key: "RLY", name: "Relay Support Desk", client: "Northbeam (internal)", description: "Shared inbox and ticket routing for client support.", status: "PLANNING", managerId: "u-grace", memberIds: ["u-lukas", "u-oliver", "u-noah"], startOffset: 6, endOffset: 120 },
  { id: "p-harbor", key: "HBR", name: "Harbor Website Refresh", client: "Harbor & Co", description: "Marketing site redesign with a new content system.", status: "COMPLETED", managerId: "u-grace", memberIds: ["u-elena", "u-lukas", "u-samuel"], startOffset: -140, endOffset: -18 },
];

/** Project, title, description, status, priority, assignees, created offset, due offset. */
export type SeedTask = [string, string, string, TaskStatus, TaskPriority, string[], number, number | null];

export const SEED_TASKS: SeedTask[] = [
  ["p-atlas", "Build account overview page", "Show balances, recent transactions and quick actions. Balances must update after a transfer without a page reload.", "IN_PROGRESS", "HIGH", ["u-diego"], -14, 0],
  ["p-atlas", "Fix duplicate transfer on double click", "Two quick clicks on Confirm create two transfers. Make the endpoint idempotent and disable the button while the request is pending.", "IN_PROGRESS", "URGENT", ["u-mei", "u-diego"], -4, 1],
  ["p-atlas", "Export statements as PDF", "Customers download monthly statements for the last seven years.", "ASSIGNED", "MEDIUM", ["u-mei"], -9, 9],
  ["p-atlas", "Audit keyboard navigation", "Check every form and dialog in the portal without a mouse, then log the gaps as subtasks.", "IN_REVIEW", "HIGH", ["u-diego", "u-elena"], -11, 3],
  ["p-atlas", "Write regression suite for payments", "Cover domestic, international and scheduled payments, including failure cases.", "TESTING", "HIGH", ["u-priya"], -16, 2],
  ["p-atlas", "Add session timeout warning", "Warn at 4 minutes of inactivity and sign out at 5, as the bank's policy requires.", "BACKLOG", "MEDIUM", [], -6, 18],
  ["p-atlas", "Design empty states for new customers", "First-time customers see blank tables today. Give each one a next step.", "COMPLETED", "LOW", ["u-elena"], -30, -8],
  ["p-atlas", "Set up role-based API permissions", "Separate customer, support and administrator access.", "COMPLETED", "URGENT", ["u-mei"], -42, -20],
  ["p-carepath", "Send SMS appointment reminders", "Send at 48 hours and 2 hours before the appointment. Respect opt-outs.", "IN_PROGRESS", "HIGH", ["u-lukas"], -12, -2],
  ["p-carepath", "Handle clinic time zones", "Two clinics are in a different zone, and bookings there are off by an hour.", "TESTING", "URGENT", ["u-lukas", "u-samuel"], -8, 0],
  ["p-carepath", "Booking calendar for mobile", "The week view does not fit small screens. Use a day view below 640 pixels.", "IN_REVIEW", "MEDIUM", ["u-diego"], -13, 4],
  ["p-carepath", "Cancel and reschedule flow", "Patients can move an appointment up to 24 hours before it starts.", "IN_PROGRESS", "MEDIUM", ["u-diego"], -7, 6],
  ["p-carepath", "Load test the booking endpoint", "Target 200 bookings per minute, the peak the clinics expect on Monday mornings.", "ASSIGNED", "HIGH", ["u-samuel"], -5, 7],
  ["p-carepath", "Patient intake form", "Collect medical history before the first visit.", "COMPLETED", "HIGH", ["u-diego", "u-lukas"], -36, -11],
  ["p-carepath", "Clinic branding settings", "Each clinic sets its own logo and accent color.", "COMPLETED", "LOW", ["u-elena", "u-diego"], -28, -9],
  ["p-carepath", "Staff availability editor", "Managers set working hours and time off for each clinician.", "COMPLETED", "MEDIUM", ["u-lukas"], -33, -14],
  ["p-freight", "Offline mode for driver app", "Store status updates on the phone and send them when the connection returns.", "IN_PROGRESS", "HIGH", ["u-fatima"], -18, 11],
  ["p-freight", "Map loads slowly with many shipments", "The map freezes with more than 2,000 markers. Group nearby markers.", "ASSIGNED", "URGENT", ["u-fatima", "u-mei"], -3, -1],
  ["p-freight", "Alert dispatchers about late shipments", "Notify when the estimated arrival passes the promised time by 30 minutes.", "IN_REVIEW", "MEDIUM", ["u-mei"], -10, 5],
  ["p-freight", "Move staging to autoscaling", "Staging runs out of memory during demos.", "IN_PROGRESS", "MEDIUM", ["u-noah"], -9, 8],
  ["p-freight", "Public tracking link", "Customers follow a shipment without an account.", "BACKLOG", "MEDIUM", [], -15, 27],
  ["p-freight", "Test signature capture on tablets", "Drivers report blank signatures on older tablets.", "TESTING", "LOW", ["u-priya"], -6, 6],
  ["p-freight", "Import historical shipments", "Two years of records from the old system.", "COMPLETED", "HIGH", ["u-mei"], -40, -17],
  ["p-lumen", "Lesson player prototype", "Video with synced notes and playback speed.", "IN_PROGRESS", "HIGH", ["u-fatima", "u-elena"], -10, 10],
  ["p-lumen", "Progress streaks", "Show the number of consecutive days with at least one lesson.", "BACKLOG", "LOW", [], -5, null],
  ["p-lumen", "Interview five adult learners", "Find out when and where they study.", "COMPLETED", "MEDIUM", ["u-elena"], -19, -6],
  ["p-lumen", "Component library setup", "Buttons, inputs and typography shared by both mobile platforms.", "IN_REVIEW", "MEDIUM", ["u-diego", "u-elena"], -9, 1],
  ["p-lumen", "Define test plan for beta", "Devices, network conditions and acceptance criteria.", "ASSIGNED", "MEDIUM", ["u-samuel"], -4, 14],
  ["p-insight", "Nightly stock import", "Loads store files at 02:00 and reports missing stores.", "ASSIGNED", "MEDIUM", ["u-oliver"], -22, -5],
  ["p-insight", "Sales dashboard by region", "Waiting for the client to confirm the region list.", "BACKLOG", "MEDIUM", ["u-oliver"], -25, 30],
  ["p-insight", "Data warehouse schema", "Fact and dimension tables for sales, stock and stores.", "COMPLETED", "HIGH", ["u-oliver"], -60, -28],
  ["p-relay", "Map the current support process", "Shadow the support team for a day and write down each step.", "ASSIGNED", "MEDIUM", ["u-lukas"], -2, 9],
  ["p-relay", "Compare email parsing services", "Cost, attachment limits and reliability for three options.", "BACKLOG", "LOW", ["u-oliver"], -2, 16],
  ["p-harbor", "Launch checklist", "Redirects, analytics, metadata and accessibility checks.", "COMPLETED", "HIGH", ["u-lukas", "u-samuel"], -34, -18],
  ["p-harbor", "Migrate blog posts", "240 posts with images and authors.", "COMPLETED", "MEDIUM", ["u-lukas"], -50, -25],
  ["p-harbor", "Homepage design", "Three directions, then one refined design.", "COMPLETED", "HIGH", ["u-elena"], -80, -45],
  ["p-atlas", "Old statement layout experiment", "Replaced by the PDF export task.", "BACKLOG", "LOW", [], -40, null],
  ["p-freight", "Driver leaderboard", "The client dropped this idea after the planning workshop.", "BACKLOG", "LOW", ["u-fatima"], -30, null],
  ["p-carepath", "Duplicate: reminder emails", "Already covered by the SMS reminders task.", "ASSIGNED", "MEDIUM", ["u-lukas"], -20, 5],
];

/** Task title, who deleted it, and how many days ago. */
export const SEED_DELETED: [string, string, number][] = [
  ["Old statement layout experiment", "u-rohan", 27],
  ["Driver leaderboard", "u-ava", 11],
  ["Duplicate: reminder emails", "u-grace", 2],
];

/** Task title, subtasks with completion state. */
export const SEED_SUBTASKS: Record<string, [string, boolean][]> = {
  "Build account overview page": [["Balance summary", true], ["Recent transactions list", true], ["Quick actions", false], ["Loading and error states", false]],
  "Fix duplicate transfer on double click": [["Reproduce in staging", true], ["Add idempotency key to the endpoint", true], ["Disable button while pending", false]],
  "Audit keyboard navigation": [["Sign-in and recovery", true], ["Transfers", true], ["Settings dialogs", true]],
  "Write regression suite for payments": [["Domestic", true], ["International", false], ["Scheduled", false]],
  "Send SMS appointment reminders": [["Provider account", true], ["Message templates", true], ["Opt-out handling", false]],
  "Handle clinic time zones": [["Store times in UTC", true], ["Convert on display", true], ["Test the clock change", false]],
  "Cancel and reschedule flow": [["Cancel", true], ["Reschedule", false]],
  "Offline mode for driver app": [["Local queue", true], ["Retry with backoff", false], ["Conflict message", false]],
  "Lesson player prototype": [["Playback controls", true], ["Synced notes", false]],
};

/** Task title, author, text, hours ago. */
export const SEED_COMMENTS: [string, string, string, number][] = [
  ["Build account overview page", "u-elena", "The spacing on the balance cards looks right now. Can we use the same card on the savings page?", 26],
  ["Build account overview page", "u-rohan", "The client demo is this afternoon. Quick actions can wait if the balances are solid.", 3],
  ["Build account overview page", "u-diego", "Balances and transactions are ready. I will finish the loading states before the demo.", 2],
  ["Fix duplicate transfer on double click", "u-mei", "Reproduced it. The endpoint accepts both requests because nothing links them. I am adding an idempotency key.", 20],
  ["Fix duplicate transfer on double click", "u-diego", "I will disable the button on my side as well, but the server fix is the one that matters.", 18],
  ["Audit keyboard navigation", "u-priya", "Focus is lost after closing the payee dialog in Safari.", 7],
  ["Handle clinic time zones", "u-samuel", "Booking at 09:00 now shows correctly in both zones. The clock change test is still open.", 5],
  ["Map loads slowly with many shipments", "u-rohan", "Dispatch raised this again today. Please treat it as the top priority.", 9],
  ["Booking calendar for mobile", "u-grace", "Works well on my phone. One question: can we keep the selected day when switching views?", 30],
];

/** Task title, file name, size in bytes, uploader, hours ago. */
export const SEED_ATTACHMENTS: [string, string, number, string, number][] = [
  ["Build account overview page", "account-overview-v3.fig", 4_820_000, "u-elena", 74],
  ["Build account overview page", "balance-api-response.json", 6_400, "u-mei", 50],
  ["Audit keyboard navigation", "keyboard-audit.xlsx", 48_200, "u-diego", 28],
  ["Fix duplicate transfer on double click", "double-transfer-recording.mp4", 12_600_000, "u-priya", 70],
  ["Handle clinic time zones", "clinic-time-zones.csv", 1_900, "u-grace", 90],
];

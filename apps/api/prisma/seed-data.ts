import type { RoleKey } from "@workly/shared";

import type { DeliveryStatus, NotificationType, ProjectStatus, TaskPriority, TaskStatus, TaskType } from "../src/generated/prisma/enums.js";

/**
 * A fictional agency, Northbeam. People are referred to by a short ref, projects by key and tasks by title.
 * Fields ending in `Day` are offsets from today, so the data never looks stale.
 */

export interface SeedUser {
  ref: string;
  name: string;
  jobTitle: string;
  email: string;
  department: string;
  role: RoleKey;
  skills: string[];
  location: string;
  joinedAt: string;
  bio: string;
}

export const USERS: SeedUser[] = [
  { ref: "ava", name: "Ava Lindqvist", jobTitle: "Head of Delivery", email: "ava.lindqvist@northbeam.example", department: "Operations", role: "ADMIN", skills: ["Delivery", "Planning", "Budgeting"], location: "Stockholm", joinedAt: "2021-03-15", bio: "Keeps client work moving and teams unblocked." },
  { ref: "rohan", name: "Rohan Mehta", jobTitle: "Project Manager", email: "rohan.mehta@northbeam.example", department: "Operations", role: "PROJECT_MANAGER", skills: ["Scrum", "Roadmaps", "Jira"], location: "Pune", joinedAt: "2021-09-01", bio: "Runs the finance and logistics accounts." },
  { ref: "grace", name: "Grace Okafor", jobTitle: "Project Manager", email: "grace.okafor@northbeam.example", department: "Operations", role: "PROJECT_MANAGER", skills: ["Discovery", "Stakeholders", "Risk"], location: "Lagos", joinedAt: "2022-02-14", bio: "Leads healthcare and education projects." },
  { ref: "diego", name: "Diego Ramos", jobTitle: "Senior Frontend Developer", email: "diego.ramos@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["React", "TypeScript", "Accessibility"], location: "Lisbon", joinedAt: "2022-05-02", bio: "Cares about fast, accessible interfaces." },
  { ref: "mei", name: "Mei Tanaka", jobTitle: "Backend Developer", email: "mei.tanaka@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["Node.js", "PostgreSQL", "Redis"], location: "Osaka", joinedAt: "2022-08-22", bio: "Database design and API performance." },
  { ref: "lukas", name: "Lukas Weber", jobTitle: "Full-Stack Developer", email: "lukas.weber@northbeam.example", department: "Engineering", role: "TEAM_LEAD", skills: ["Next.js", "Express", "Prisma"], location: "Berlin", joinedAt: "2023-01-09", bio: "Moves between the browser and the database." },
  { ref: "priya", name: "Priya Nair", jobTitle: "QA Engineer", email: "priya.nair@northbeam.example", department: "Quality", role: "TESTER", skills: ["Playwright", "Test plans", "API testing"], location: "Kochi", joinedAt: "2022-11-07", bio: "Finds the bug before the client does." },
  { ref: "samuel", name: "Samuel Adeyemi", jobTitle: "QA Engineer", email: "samuel.adeyemi@northbeam.example", department: "Quality", role: "TESTER", skills: ["Regression", "Performance", "k6"], location: "Manchester", joinedAt: "2023-06-19", bio: "Load tests and release sign-off." },
  { ref: "elena", name: "Elena Petrova", jobTitle: "Product Designer", email: "elena.petrova@northbeam.example", department: "Design", role: "DEVELOPER", skills: ["Figma", "Design systems", "Research"], location: "Sofia", joinedAt: "2022-04-11", bio: "Owns the shared design system." },
  { ref: "noah", name: "Noah Bennett", jobTitle: "DevOps Engineer", email: "noah.bennett@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["AWS", "Terraform", "CI/CD"], location: "Toronto", joinedAt: "2021-12-06", bio: "Pipelines, infrastructure and monitoring." },
  { ref: "fatima", name: "Fatima Zahra", jobTitle: "Mobile Developer", email: "fatima.zahra@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["React Native", "Swift", "Kotlin"], location: "Casablanca", joinedAt: "2023-03-27", bio: "Builds the apps people use on the move." },
  { ref: "oliver", name: "Oliver Grant", jobTitle: "Data Engineer", email: "oliver.grant@northbeam.example", department: "Engineering", role: "DEVELOPER", skills: ["Python", "SQL", "Airflow"], location: "Dublin", joinedAt: "2023-10-16", bio: "Turns raw events into useful reports." },
  { ref: "hannah", name: "Hannah Cole", jobTitle: "Client Partner", email: "hannah.cole@northbeam.example", department: "Operations", role: "VIEWER", skills: ["Account management"], location: "Bristol", joinedAt: "2024-02-05", bio: "Keeps clients informed about progress." },
];

export interface SeedProject {
  key: string;
  name: string;
  client: string;
  description: string;
  status: ProjectStatus;
  manager: string;
  members: string[];
  /** Planned percentage of working time, for those who have one. */
  allocation?: Record<string, number>;
  startDay: number;
  endDay: number;
  priority: TaskPriority;
  /** Expected delivery, when it differs from the agreed one. */
  forecast?: { day: number; reason: string };
}

export const PROJECTS: SeedProject[] = [
  { key: "ATL", name: "Atlas Banking Portal", client: "Meridian Bank", description: "Customer portal for accounts, payments and statements, replacing a legacy system.", status: "ACTIVE", manager: "rohan", members: ["diego", "mei", "priya", "elena", "hannah"], allocation: { rohan: 40, diego: 50, mei: 60, priya: 50 }, startDay: -75, endDay: 34, priority: "CRITICAL" },
  { key: "CRP", name: "CarePath Scheduling", client: "Fernhill Clinics", description: "Appointment booking and reminders for a network of 14 clinics.", status: "AT_RISK", manager: "grace", members: ["lukas", "diego", "samuel", "elena"], allocation: { grace: 30, lukas: 70, diego: 30 }, startDay: -48, endDay: 12, priority: "HIGH", forecast: { day: 19, reason: "Text message approval is taking longer than planned." } },
  { key: "FRT", name: "FreightLine Tracking", client: "Halden Logistics", description: "Live shipment tracking for dispatchers, drivers and customers.", status: "ACTIVE", manager: "rohan", members: ["fatima", "mei", "noah", "priya"], allocation: { rohan: 40, fatima: 60, mei: 40, noah: 50 }, startDay: -60, endDay: 58, priority: "HIGH" },
  { key: "LUM", name: "Lumen Learning App", client: "Lumen Academy", description: "Mobile lessons and progress tracking for adult learners.", status: "ACTIVE", manager: "grace", members: ["fatima", "elena", "samuel", "diego"], allocation: { grace: 30, fatima: 40, elena: 50, diego: 20 }, startDay: -20, endDay: 96, priority: "MEDIUM" },
  { key: "INS", name: "Insight Reporting", client: "Verdant Retail", description: "Sales and stock reporting across 60 stores.", status: "ON_HOLD", manager: "rohan", members: ["oliver", "mei"], startDay: -90, endDay: 45, priority: "MEDIUM" },
  { key: "RLY", name: "Relay Support Desk", client: "Northbeam (internal)", description: "Shared inbox and ticket routing for client support.", status: "PLANNING", manager: "grace", members: ["lukas", "oliver", "noah"], startDay: 6, endDay: 120, priority: "LOW" },
  { key: "HBR", name: "Harbor Website Refresh", client: "Harbor & Co", description: "Marketing site redesign with a new content system.", status: "COMPLETED", manager: "grace", members: ["elena", "lukas", "samuel"], startDay: -140, endDay: -18, priority: "MEDIUM" },
];

export interface SeedMilestone {
  project: string;
  name: string;
  status: DeliveryStatus;
  owner: string;
  startDay: number;
  dueDay: number;
}

export const MILESTONES: SeedMilestone[] = [
  { project: "ATL", name: "Secure foundations", status: "COMPLETED", owner: "mei", startDay: -75, dueDay: -18 },
  { project: "ATL", name: "Payments release", status: "IN_PROGRESS", owner: "diego", startDay: -17, dueDay: 12 },
  { project: "ATL", name: "Public launch", status: "PLANNED", owner: "rohan", startDay: 13, dueDay: 34 },
  { project: "CRP", name: "Clinic pilot", status: "COMPLETED", owner: "lukas", startDay: -48, dueDay: -9 },
  { project: "CRP", name: "Rollout to all clinics", status: "IN_PROGRESS", owner: "grace", startDay: -8, dueDay: 12 },
  { project: "FRT", name: "Data migration", status: "COMPLETED", owner: "mei", startDay: -60, dueDay: -15 },
  { project: "FRT", name: "Driver app beta", status: "IN_PROGRESS", owner: "fatima", startDay: -14, dueDay: 20 },
  { project: "FRT", name: "Customer tracking", status: "PLANNED", owner: "rohan", startDay: 21, dueDay: 58 },
  { project: "LUM", name: "Learner research", status: "COMPLETED", owner: "elena", startDay: -20, dueDay: -5 },
  { project: "LUM", name: "Beta release", status: "IN_PROGRESS", owner: "fatima", startDay: -4, dueDay: 40 },
  { project: "INS", name: "Reporting foundation", status: "IN_PROGRESS", owner: "oliver", startDay: -90, dueDay: 30 },
  { project: "RLY", name: "Discovery", status: "PLANNED", owner: "lukas", startDay: 6, dueDay: 20 },
  { project: "HBR", name: "Site launch", status: "COMPLETED", owner: "grace", startDay: -140, dueDay: -18 },
];

export interface SeedFeature {
  project: string;
  milestone: string;
  name: string;
  status: DeliveryStatus;
}

export const FEATURES: SeedFeature[] = [
  { project: "ATL", milestone: "Payments release", name: "Account overview", status: "IN_PROGRESS" },
  { project: "ATL", milestone: "Payments release", name: "Transfers and payments", status: "IN_PROGRESS" },
  { project: "ATL", milestone: "Public launch", name: "Statements", status: "PLANNED" },
  { project: "CRP", milestone: "Rollout to all clinics", name: "Online booking", status: "IN_PROGRESS" },
  { project: "CRP", milestone: "Rollout to all clinics", name: "Appointment reminders", status: "IN_PROGRESS" },
  { project: "FRT", milestone: "Driver app beta", name: "Driver app", status: "IN_PROGRESS" },
  { project: "FRT", milestone: "Driver app beta", name: "Dispatcher map", status: "IN_PROGRESS" },
  { project: "FRT", milestone: "Customer tracking", name: "Customer tracking page", status: "PLANNED" },
  { project: "LUM", milestone: "Beta release", name: "Lesson player", status: "IN_PROGRESS" },
  { project: "LUM", milestone: "Beta release", name: "Progress tracking", status: "PLANNED" },
  { project: "INS", milestone: "Reporting foundation", name: "Regional sales dashboard", status: "PLANNED" },
  { project: "HBR", milestone: "Site launch", name: "Blog", status: "COMPLETED" },
];

export interface SeedTask {
  project: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** The first person is the primary assignee; the others are collaborators. */
  people: string[];
  createdDay: number;
  dueDay: number | null;
  milestone?: string;
  feature?: string;
  deleted?: { by: string; daysAgo: number };
  /** A normal task unless given. */
  type?: TaskType;
  reviewer?: string;
  estimateHours?: number;
}

export const TASKS: SeedTask[] = [
  { project: "ATL", title: "Build account overview page", description: "Show balances, recent transactions and quick actions. Balances must update after a transfer without a page reload.", status: "IN_PROGRESS", priority: "HIGH", people: ["diego"], createdDay: -14, dueDay: 0, feature: "Account overview", estimateHours: 4 },
  { project: "ATL", title: "Fix duplicate transfer on double click", description: "Two quick clicks on Confirm create two transfers. Make the endpoint idempotent and disable the button while the request is pending.", status: "IN_PROGRESS", priority: "CRITICAL", people: ["mei", "diego"], createdDay: -4, dueDay: 1, feature: "Transfers and payments", type: "BUG", estimateHours: 8 },
  { project: "ATL", title: "Export statements as PDF", description: "Customers download monthly statements for the last seven years.", status: "ASSIGNED", priority: "MEDIUM", people: ["mei"], createdDay: -9, dueDay: 9, feature: "Statements", estimateHours: 12 },
  { project: "ATL", title: "Audit keyboard navigation", description: "Check every form and dialog in the portal without a mouse, then log the gaps as subtasks.", status: "IN_REVIEW", priority: "HIGH", people: ["diego", "elena"], createdDay: -11, dueDay: 3, milestone: "Public launch", type: "TEST", reviewer: "priya", estimateHours: 16 },
  { project: "ATL", title: "Write regression suite for payments", description: "Cover domestic, international and scheduled payments, including failure cases.", status: "TESTING", priority: "HIGH", people: ["priya"], createdDay: -16, dueDay: 2, feature: "Transfers and payments", type: "TEST", estimateHours: 6 },
  { project: "ATL", title: "Add session timeout warning", description: "Warn at 4 minutes of inactivity and sign out at 5, as the bank's policy requires.", status: "BACKLOG", priority: "MEDIUM", people: [], createdDay: -6, dueDay: 18, milestone: "Public launch" },
  { project: "ATL", title: "Design empty states for new customers", description: "First-time customers see blank tables today. Give each one a next step.", status: "COMPLETED", priority: "LOW", people: ["elena"], createdDay: -30, dueDay: -8, feature: "Account overview", type: "DESIGN", reviewer: "priya", estimateHours: 4 },
  { project: "ATL", title: "Set up role-based API permissions", description: "Separate customer, support and administrator access.", status: "COMPLETED", priority: "CRITICAL", people: ["mei"], createdDay: -42, dueDay: -20, milestone: "Secure foundations", reviewer: "priya", estimateHours: 8 },
  { project: "CRP", title: "Send SMS appointment reminders", description: "Send at 48 hours and 2 hours before the appointment. Respect opt-outs.", status: "IN_PROGRESS", priority: "HIGH", people: ["lukas"], createdDay: -12, dueDay: -2, feature: "Appointment reminders", estimateHours: 12 },
  { project: "CRP", title: "Handle clinic time zones", description: "Two clinics are in a different zone, and bookings there are off by an hour.", status: "TESTING", priority: "CRITICAL", people: ["lukas", "samuel"], createdDay: -8, dueDay: 0, milestone: "Rollout to all clinics", type: "BUG", estimateHours: 16 },
  { project: "CRP", title: "Booking calendar for mobile", description: "The week view does not fit small screens. Use a day view below 640 pixels.", status: "IN_REVIEW", priority: "MEDIUM", people: ["diego"], createdDay: -13, dueDay: 4, feature: "Online booking", reviewer: "samuel", estimateHours: 6 },
  { project: "CRP", title: "Cancel and reschedule flow", description: "Patients can move an appointment up to 24 hours before it starts.", status: "IN_PROGRESS", priority: "MEDIUM", people: ["diego"], createdDay: -7, dueDay: 6, feature: "Online booking", estimateHours: 4 },
  { project: "CRP", title: "Load test the booking endpoint", description: "Target 200 bookings per minute, the peak the clinics expect on Monday mornings.", status: "ASSIGNED", priority: "HIGH", people: ["samuel"], createdDay: -5, dueDay: 7, milestone: "Rollout to all clinics", type: "TEST", estimateHours: 8 },
  { project: "CRP", title: "Patient intake form", description: "Collect medical history before the first visit.", status: "COMPLETED", priority: "HIGH", people: ["diego", "lukas"], createdDay: -36, dueDay: -11, milestone: "Clinic pilot", reviewer: "samuel", estimateHours: 12 },
  { project: "CRP", title: "Clinic branding settings", description: "Each clinic sets its own logo and accent color.", status: "COMPLETED", priority: "LOW", people: ["elena", "diego"], createdDay: -28, dueDay: -9, milestone: "Clinic pilot", reviewer: "samuel", estimateHours: 16 },
  { project: "CRP", title: "Staff availability editor", description: "Managers set working hours and time off for each clinician.", status: "COMPLETED", priority: "MEDIUM", people: ["lukas"], createdDay: -33, dueDay: -14, milestone: "Clinic pilot", reviewer: "samuel", estimateHours: 6 },
  { project: "FRT", title: "Offline mode for driver app", description: "Store status updates on the phone and send them when the connection returns.", status: "IN_PROGRESS", priority: "HIGH", people: ["fatima"], createdDay: -18, dueDay: 11, feature: "Driver app", estimateHours: 4 },
  { project: "FRT", title: "Map loads slowly with many shipments", description: "The map freezes with more than 2,000 markers. Group nearby markers.", status: "ASSIGNED", priority: "CRITICAL", people: ["fatima", "mei"], createdDay: -3, dueDay: -1, feature: "Dispatcher map", type: "BUG", estimateHours: 8 },
  { project: "FRT", title: "Alert dispatchers about late shipments", description: "Notify when the estimated arrival passes the promised time by 30 minutes.", status: "IN_REVIEW", priority: "MEDIUM", people: ["mei"], createdDay: -10, dueDay: 5, feature: "Dispatcher map", reviewer: "priya", estimateHours: 12 },
  { project: "FRT", title: "Move staging to autoscaling", description: "Staging runs out of memory during demos.", status: "IN_PROGRESS", priority: "MEDIUM", people: ["noah"], createdDay: -9, dueDay: 8, estimateHours: 16 },
  { project: "FRT", title: "Public tracking link", description: "Customers follow a shipment without an account.", status: "BACKLOG", priority: "MEDIUM", people: [], createdDay: -15, dueDay: 27, feature: "Customer tracking page" },
  { project: "FRT", title: "Test signature capture on tablets", description: "Drivers report blank signatures on older tablets.", status: "TESTING", priority: "LOW", people: ["priya"], createdDay: -6, dueDay: 6, feature: "Driver app", type: "TEST", estimateHours: 6 },
  { project: "FRT", title: "Import historical shipments", description: "Two years of records from the old system.", status: "COMPLETED", priority: "HIGH", people: ["mei"], createdDay: -40, dueDay: -17, milestone: "Data migration", reviewer: "priya", estimateHours: 4 },
  { project: "LUM", title: "Lesson player prototype", description: "Video with synced notes and playback speed.", status: "IN_PROGRESS", priority: "HIGH", people: ["fatima", "elena"], createdDay: -10, dueDay: 10, feature: "Lesson player", estimateHours: 8 },
  { project: "LUM", title: "Progress streaks", description: "Show the number of consecutive days with at least one lesson.", status: "BACKLOG", priority: "LOW", people: [], createdDay: -5, dueDay: null, feature: "Progress tracking" },
  { project: "LUM", title: "Interview five adult learners", description: "Find out when and where they study.", status: "COMPLETED", priority: "MEDIUM", people: ["elena"], createdDay: -19, dueDay: -6, milestone: "Learner research", reviewer: "samuel", estimateHours: 12 },
  { project: "LUM", title: "Component library setup", description: "Buttons, inputs and typography shared by both mobile platforms.", status: "IN_REVIEW", priority: "MEDIUM", people: ["diego", "elena"], createdDay: -9, dueDay: 1, milestone: "Beta release", reviewer: "samuel", estimateHours: 16 },
  { project: "LUM", title: "Define test plan for beta", description: "Devices, network conditions and acceptance criteria.", status: "ASSIGNED", priority: "MEDIUM", people: ["samuel"], createdDay: -4, dueDay: 14, milestone: "Beta release", estimateHours: 6 },
  { project: "INS", title: "Nightly stock import", description: "Loads store files at 02:00 and reports missing stores.", status: "ASSIGNED", priority: "MEDIUM", people: ["oliver"], createdDay: -22, dueDay: -5, milestone: "Reporting foundation", estimateHours: 4 },
  { project: "INS", title: "Sales dashboard by region", description: "Waiting for the client to confirm the region list.", status: "BACKLOG", priority: "MEDIUM", people: ["oliver"], createdDay: -25, dueDay: 30, feature: "Regional sales dashboard" },
  { project: "INS", title: "Data warehouse schema", description: "Fact and dimension tables for sales, stock and stores.", status: "COMPLETED", priority: "HIGH", people: ["oliver"], createdDay: -60, dueDay: -28, milestone: "Reporting foundation", estimateHours: 8 },
  { project: "RLY", title: "Map the current support process", description: "Shadow the support team for a day and write down each step.", status: "ASSIGNED", priority: "MEDIUM", people: ["lukas"], createdDay: -2, dueDay: 9, milestone: "Discovery", estimateHours: 12 },
  { project: "RLY", title: "Compare email parsing services", description: "Cost, attachment limits and reliability for three options.", status: "BACKLOG", priority: "LOW", people: ["oliver"], createdDay: -2, dueDay: 16, milestone: "Discovery" },
  { project: "HBR", title: "Launch checklist", description: "Redirects, analytics, metadata and accessibility checks.", status: "COMPLETED", priority: "HIGH", people: ["lukas", "samuel"], createdDay: -34, dueDay: -18, milestone: "Site launch", estimateHours: 16 },
  { project: "HBR", title: "Migrate blog posts", description: "240 posts with images and authors.", status: "COMPLETED", priority: "MEDIUM", people: ["lukas"], createdDay: -50, dueDay: -25, feature: "Blog", reviewer: "samuel", estimateHours: 6 },
  { project: "HBR", title: "Homepage design", description: "Three directions, then one refined design.", status: "COMPLETED", priority: "HIGH", people: ["elena"], createdDay: -80, dueDay: -45, milestone: "Site launch", reviewer: "samuel", estimateHours: 4 },
  { project: "ATL", title: "Old statement layout experiment", description: "Replaced by the PDF export task.", status: "BACKLOG", priority: "LOW", people: [], createdDay: -40, dueDay: null, feature: "Statements", deleted: { by: "rohan", daysAgo: 27} },
  { project: "FRT", title: "Driver leaderboard", description: "The client dropped this idea after the planning workshop.", status: "BACKLOG", priority: "LOW", people: ["fatima"], createdDay: -30, dueDay: null, deleted: { by: "ava", daysAgo: 11} },
  { project: "CRP", title: "Duplicate: reminder emails", description: "Already covered by the SMS reminders task.", status: "ASSIGNED", priority: "MEDIUM", people: ["lukas"], createdDay: -20, dueDay: 5, feature: "Appointment reminders", deleted: { by: "grace", daysAgo: 2}, estimateHours: 8 },
];

export interface SeedDeadlineRevision {
  target: { task: string } | { milestone: string } | { project: string };
  originalDay: number;
  changedDaysAgo: number;
  reason: string;
}

/** The new deadline is the current one on the task, milestone or project. */
export const DEADLINE_REVISIONS: SeedDeadlineRevision[] = [
  { target: { task: "Build account overview page"}, originalDay: -3, changedDaysAgo: 4, reason: "The client added quick actions to the scope." },
  { target: { task: "Offline mode for driver app"}, originalDay: 4, changedDaysAgo: 3, reason: "Conflict handling needs another week." },
  { target: { task: "Nightly stock import"}, originalDay: -12, changedDaysAgo: 10, reason: "Three stores send files in an older format." },
  { target: { milestone: "Rollout to all clinics"}, originalDay: 5, changedDaysAgo: 6, reason: "Two clinics joined the rollout late." },
  { target: { project: "CRP"}, originalDay: 5, changedDaysAgo: 6, reason: "Moved with the rollout milestone." },
];

/** Subtasks by task title, in display order. */
export const SUBTASKS: Record<string, { title: string; isCompleted: boolean }[]> = {
  "Build account overview page": [
    { title: "Balance summary", isCompleted: true },
    { title: "Recent transactions list", isCompleted: true },
    { title: "Quick actions", isCompleted: false },
    { title: "Loading and error states", isCompleted: false },
  ],
  "Fix duplicate transfer on double click": [
    { title: "Reproduce in staging", isCompleted: true },
    { title: "Add idempotency key to the endpoint", isCompleted: true },
    { title: "Disable button while pending", isCompleted: false },
  ],
  "Audit keyboard navigation": [
    { title: "Sign-in and recovery", isCompleted: true },
    { title: "Transfers", isCompleted: true },
    { title: "Settings dialogs", isCompleted: true },
  ],
  "Write regression suite for payments": [
    { title: "Domestic", isCompleted: true },
    { title: "International", isCompleted: false },
    { title: "Scheduled", isCompleted: false },
  ],
  "Send SMS appointment reminders": [
    { title: "Provider account", isCompleted: true },
    { title: "Message templates", isCompleted: true },
    { title: "Opt-out handling", isCompleted: false },
  ],
  "Handle clinic time zones": [
    { title: "Store times in UTC", isCompleted: true },
    { title: "Convert on display", isCompleted: true },
    { title: "Test the clock change", isCompleted: false },
  ],
  "Cancel and reschedule flow": [
    { title: "Cancel", isCompleted: true },
    { title: "Reschedule", isCompleted: false },
  ],
  "Offline mode for driver app": [
    { title: "Local queue", isCompleted: true },
    { title: "Retry with backoff", isCompleted: false },
    { title: "Conflict message", isCompleted: false },
  ],
  "Lesson player prototype": [
    { title: "Playback controls", isCompleted: true },
    { title: "Synced notes", isCompleted: false },
  ],
};

export const COMMENTS: { task: string; author: string; body: string; hoursAgo: number }[] = [
  { task: "Build account overview page", author: "elena", body: "The spacing on the balance cards looks right now. Can we use the same card on the savings page?", hoursAgo: 26 },
  { task: "Build account overview page", author: "rohan", body: "The client demo is this afternoon. Quick actions can wait if the balances are solid.", hoursAgo: 3 },
  { task: "Build account overview page", author: "diego", body: "Balances and transactions are ready. I will finish the loading states before the demo.", hoursAgo: 2 },
  { task: "Fix duplicate transfer on double click", author: "mei", body: "Reproduced it. The endpoint accepts both requests because nothing links them. I am adding an idempotency key.", hoursAgo: 20 },
  { task: "Fix duplicate transfer on double click", author: "diego", body: "I will disable the button on my side as well, but the server fix is the one that matters.", hoursAgo: 18 },
  { task: "Audit keyboard navigation", author: "priya", body: "Focus is lost after closing the payee dialog in Safari.", hoursAgo: 7 },
  { task: "Handle clinic time zones", author: "samuel", body: "Booking at 09:00 now shows correctly in both zones. The clock change test is still open.", hoursAgo: 5 },
  { task: "Map loads slowly with many shipments", author: "rohan", body: "Dispatch raised this again today. Please treat it as the top priority.", hoursAgo: 9 },
  { task: "Booking calendar for mobile", author: "grace", body: "Works well on my phone. One question: can we keep the selected day when switching views?", hoursAgo: 30 },
];

/** Small text files, which the seed really uploads. */
export const ATTACHMENTS: { task: string; fileName: string; content: string; by: string; hoursAgo: number }[] = [
  {
    task: "Build account overview page",
    fileName: "account-overview-notes.md",
    content: "# Account overview\n\n- Balance cards first, then the latest five transactions\n- Use the same card on the savings page\n- Quick actions can wait until after the demo\n",
    by: "elena",
    hoursAgo: 74,
  },
  {
    task: "Build account overview page",
    fileName: "balance-api-response.json",
    content: '{\n  "accountId": "sample",\n  "currency": "EUR",\n  "available": 2450.75,\n  "pending": 120\n}\n',
    by: "mei",
    hoursAgo: 50,
  },
  {
    task: "Audit keyboard navigation",
    fileName: "keyboard-audit.csv",
    content: "Screen,Problem,Severity\nPayees,Focus is lost after closing the dialog,High\nTransfers,Amount field has no visible focus,Medium\n",
    by: "diego",
    hoursAgo: 28,
  },
  {
    task: "Fix duplicate transfer on double click",
    fileName: "double-transfer.log",
    content: "10:42:07.118 POST /transfers 201\n10:42:07.204 POST /transfers 201\n",
    by: "priya",
    hoursAgo: 70,
  },
  {
    task: "Handle clinic time zones",
    fileName: "clinic-time-zones.csv",
    content: "Clinic,Time zone\nLisbon,Europe/Lisbon\nMadeira,Atlantic/Madeira\nAzores,Atlantic/Azores\n",
    by: "grace",
    hoursAgo: 90,
  },
];

export const NOTIFICATIONS: {
  to: string;
  type: NotificationType;
  message: string;
  from: string | null;
  task: string;
  hoursAgo: number;
  isRead: boolean;
}[] = [
  { to: "diego", type: "DUE_SOON", message: "is due today", from: null, task: "Build account overview page", hoursAgo: 1, isRead: false },
  { to: "diego", type: "COMMENTED", message: "commented on", from: "rohan", task: "Build account overview page", hoursAgo: 3, isRead: false },
  { to: "diego", type: "MENTIONED", message: "mentioned you in", from: "priya", task: "Audit keyboard navigation", hoursAgo: 7, isRead: false },
  { to: "diego", type: "ASSIGNED", message: "assigned you to", from: "rohan", task: "Fix duplicate transfer on double click", hoursAgo: 28, isRead: true },
  { to: "diego", type: "COMMENTED", message: "commented on", from: "grace", task: "Booking calendar for mobile", hoursAgo: 30, isRead: true },
  { to: "diego", type: "ASSIGNED", message: "assigned you to", from: "grace", task: "Cancel and reschedule flow", hoursAgo: 160, isRead: true },
  { to: "ava", type: "OVERDUE", message: "is overdue", from: null, task: "Map loads slowly with many shipments", hoursAgo: 2, isRead: false },
  { to: "ava", type: "MENTIONED", message: "mentioned you in", from: "rohan", task: "Map loads slowly with many shipments", hoursAgo: 9, isRead: false },
  { to: "ava", type: "STATUS_CHANGED", message: "moved to testing", from: "lukas", task: "Handle clinic time zones", hoursAgo: 12, isRead: false },
  { to: "ava", type: "OVERDUE", message: "is overdue", from: null, task: "Send SMS appointment reminders", hoursAgo: 26, isRead: false },
  { to: "ava", type: "STATUS_CHANGED", message: "moved to review", from: "diego", task: "Audit keyboard navigation", hoursAgo: 33, isRead: true },
  { to: "ava", type: "COMMENTED", message: "commented on", from: "grace", task: "Booking calendar for mobile", hoursAgo: 52, isRead: true },
];

export const DEPARTMENTS = ["Design", "Engineering", "Operations", "Quality"];

/** A second company, to check that companies cannot see each other. It reuses the project key ATL on purpose. */
export const SECOND_COMPANY = {
  name: "Southgate Labs",
  admin: { name: "Iris Novak", email: "iris.novak@southgate.example", jobTitle: "Operations Director" },
  project: { key: "ATL", name: "Atrium Lab System", client: "Southgate Labs (internal)", task: "List the lab equipment" },
};
export const FIRST_COMPANY_NAME = "Northbeam Studio";

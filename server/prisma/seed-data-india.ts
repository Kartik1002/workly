// Kaveri Techworks, the Indian sample company: a software company in Bengaluru with Indian clients. seed.ts saves it.
// People, clients and projects are made up. UPI, GST and the other systems they mention are real.

import type { SampleCompany } from "./seed-data.js";

export const KAVERI: SampleCompany = {
  name: "Kaveri Techworks",
  timeZone: "Asia/Kolkata",
  departments: ["Design", "Engineering", "Operations", "Quality"],
  users: [
    { ref: "ananya", name: "Ananya Krishnan", jobTitle: "Delivery Head", email: "ananya.krishnan@kaveritechworks.com", department: "Operations", role: "ADMIN", skills: ["Delivery", "Planning", "Budgeting"], location: "Bengaluru", joinedAt: "2020-07-01", bio: "Started the Bengaluru office and looks after delivery." },
    { ref: "vikram", name: "Vikram Deshpande", jobTitle: "Project Manager", email: "vikram.deshpande@kaveritechworks.com", department: "Operations", role: "PROJECT_MANAGER", skills: ["Scrum", "Roadmaps", "Payments"], location: "Pune", joinedAt: "2021-04-12", bio: "Runs the banking and tax projects." },
    { ref: "meera", name: "Meera Iyer", jobTitle: "Project Manager", email: "meera.iyer@kaveritechworks.com", department: "Operations", role: "PROJECT_MANAGER", skills: ["Discovery", "Stakeholders", "Risk"], location: "Chennai", joinedAt: "2022-01-17", bio: "Leads the healthcare and agriculture projects." },
    { ref: "arjun", name: "Arjun Reddy", jobTitle: "Lead Backend Developer", email: "arjun.reddy@kaveritechworks.com", department: "Engineering", role: "TEAM_LEAD", skills: ["Node.js", "PostgreSQL", "Kafka"], location: "Hyderabad", joinedAt: "2021-08-02", bio: "Payments, queues and everything that must not run twice." },
    { ref: "sneha", name: "Sneha Patil", jobTitle: "Frontend Developer", email: "sneha.patil@kaveritechworks.com", department: "Engineering", role: "DEVELOPER", skills: ["React", "TypeScript", "Accessibility"], location: "Pune", joinedAt: "2022-06-20", bio: "Builds screens that also work on slow phones." },
    { ref: "karthik", name: "Karthik Subramanian", jobTitle: "Android Developer", email: "karthik.subramanian@kaveritechworks.com", department: "Engineering", role: "DEVELOPER", skills: ["Kotlin", "React Native", "Offline sync"], location: "Coimbatore", joinedAt: "2022-09-05", bio: "Apps for places without a good network." },
    { ref: "farhan", name: "Farhan Qureshi", jobTitle: "DevOps Engineer", email: "farhan.qureshi@kaveritechworks.com", department: "Engineering", role: "DEVELOPER", skills: ["AWS", "Terraform", "CI/CD"], location: "Lucknow", joinedAt: "2023-02-13", bio: "Releases, monitoring and backups." },
    { ref: "divya", name: "Divya Menon", jobTitle: "QA Engineer", email: "divya.menon@kaveritechworks.com", department: "Quality", role: "TESTER", skills: ["Playwright", "API testing", "Test plans"], location: "Kochi", joinedAt: "2022-11-21", bio: "Tests in four languages." },
    { ref: "harpreet", name: "Harpreet Singh", jobTitle: "Product Designer", email: "harpreet.singh@kaveritechworks.com", department: "Design", role: "DEVELOPER", skills: ["Figma", "Research", "Design systems"], location: "Chandigarh", joinedAt: "2023-05-08", bio: "Designs with farmers, nurses and shopkeepers." },
    { ref: "ritika", name: "Ritika Banerjee", jobTitle: "Client Partner", email: "ritika.banerjee@kaveritechworks.com", department: "Operations", role: "VIEWER", skills: ["Account management"], location: "Kolkata", joinedAt: "2024-01-08", bio: "Keeps clients informed about progress." },
  ],
  projects: [
    { key: "UPI", name: "UPI Merchant App", client: "Navprerna Sahakari Bank", description: "QR payments, instant sound alerts and daily settlement for 12,000 shopkeepers.", status: "ACTIVE", manager: "vikram", members: ["arjun", "sneha", "karthik", "divya", "ritika"], allocation: { vikram: 50, arjun: 60, sneha: 50, karthik: 40, divya: 50 }, startDay: -65, endDay: 40, priority: "CRITICAL" },
    { key: "GST", name: "GST Billing Suite", client: "Marusthali Textile Mills", description: "E-invoices, e-way bills and monthly return data for six mills in Rajasthan and Gujarat.", status: "AT_RISK", manager: "vikram", members: ["arjun", "sneha", "divya"], allocation: { vikram: 40, arjun: 30, sneha: 40, divya: 30 }, startDay: -50, endDay: 18, priority: "HIGH", forecast: { day: 27, reason: "The e-way bill test access arrived two weeks late." } },
    { key: "KSN", name: "Kisan Mandi Prices", client: "Annapurna Farmers Collective", description: "Daily market prices by voice and text in Hindi, Marathi, Kannada and Tamil.", status: "ACTIVE", manager: "meera", members: ["karthik", "harpreet", "farhan", "divya"], allocation: { meera: 40, karthik: 50, harpreet: 50, farhan: 30 }, startDay: -30, endDay: 75, priority: "MEDIUM" },
    { key: "OPD", name: "Hospital OPD Queue", client: "Aarogyam Vihar Hospitals", description: "Online tokens and waiting-room screens for the outpatient departments of four hospitals.", status: "PLANNING", manager: "meera", members: ["sneha", "harpreet", "farhan"], startDay: 10, endDay: 110, priority: "MEDIUM" },
  ],
  milestones: [
    { project: "UPI", name: "Merchant onboarding", status: "COMPLETED", owner: "arjun", startDay: -65, dueDay: -22 },
    { project: "UPI", name: "Settlement release", status: "IN_PROGRESS", owner: "arjun", startDay: -21, dueDay: 10 },
    { project: "UPI", name: "Launch in all branches", status: "PLANNED", owner: "vikram", startDay: 11, dueDay: 40 },
    { project: "GST", name: "E-invoicing", status: "COMPLETED", owner: "arjun", startDay: -50, dueDay: -12 },
    { project: "GST", name: "E-way bills and returns", status: "IN_PROGRESS", owner: "vikram", startDay: -11, dueDay: 18 },
    { project: "KSN", name: "Pilot in 20 villages", status: "IN_PROGRESS", owner: "karthik", startDay: -30, dueDay: 24 },
    { project: "OPD", name: "Hospital visits", status: "PLANNED", owner: "harpreet", startDay: 10, dueDay: 28 },
  ],
  features: [
    { project: "UPI", milestone: "Settlement release", name: "Daily settlement", status: "IN_PROGRESS" },
    { project: "UPI", milestone: "Settlement release", name: "Payment alerts", status: "IN_PROGRESS" },
    { project: "GST", milestone: "E-way bills and returns", name: "E-way bills", status: "IN_PROGRESS" },
    { project: "GST", milestone: "E-way bills and returns", name: "Return export", status: "PLANNED" },
    { project: "KSN", milestone: "Pilot in 20 villages", name: "Voice prices", status: "IN_PROGRESS" },
  ],
  tasks: [
    { project: "UPI", title: "Play a sound when a payment arrives", description: "Shopkeepers cannot look at the phone while serving. Say the amount aloud in the chosen language within three seconds.", status: "IN_PROGRESS", priority: "HIGH", people: ["karthik", "sneha"], createdDay: -12, dueDay: 2, feature: "Payment alerts", estimateHours: 12 },
    { project: "UPI", title: "Fix settlement counted twice after a retry", description: "When the bank's callback arrives twice, the settlement total is doubled. Use the UTR as a unique key.", status: "TESTING", priority: "CRITICAL", people: ["arjun", "divya"], createdDay: -5, dueDay: 1, feature: "Daily settlement", type: "BUG", estimateHours: 8 },
    { project: "UPI", title: "Settlement report as Excel", description: "One row per day with gross amount, refunds and net amount in rupees, grouped in lakhs.", status: "ASSIGNED", priority: "MEDIUM", people: ["sneha"], createdDay: -6, dueDay: 8, feature: "Daily settlement", estimateHours: 6 },
    { project: "UPI", title: "Load test for festival evenings", description: "Target 400 payments per second, three times a normal evening.", status: "BACKLOG", priority: "HIGH", people: [], createdDay: -4, dueDay: 30, milestone: "Launch in all branches", type: "TEST" },
    { project: "UPI", title: "Merchant KYC form", description: "PAN, shop licence and bank account, with a photo of each document.", status: "COMPLETED", priority: "HIGH", people: ["sneha", "arjun"], createdDay: -55, dueDay: -28, milestone: "Merchant onboarding", reviewer: "divya", estimateHours: 16 },
    { project: "UPI", title: "Print QR stickers in bulk", description: "A4 sheets with 12 stickers, shop name below each code.", status: "COMPLETED", priority: "LOW", people: ["sneha"], createdDay: -40, dueDay: -24, milestone: "Merchant onboarding", reviewer: "divya", estimateHours: 4 },
    { project: "GST", title: "Create e-way bills for transport over Rs 50,000", description: "Fill vehicle number and distance from the dispatch entry, and show the number on the invoice.", status: "IN_PROGRESS", priority: "CRITICAL", people: ["arjun"], createdDay: -10, dueDay: -1, feature: "E-way bills", estimateHours: 16 },
    { project: "GST", title: "Split CGST, SGST and IGST by state", description: "Same state: CGST and SGST. Another state: IGST. The mill in Surat is the first case with both.", status: "IN_REVIEW", priority: "HIGH", people: ["sneha"], createdDay: -9, dueDay: 3, milestone: "E-way bills and returns", reviewer: "divya", estimateHours: 8 },
    { project: "GST", title: "Export data for GSTR-1", description: "JSON in the layout of the portal, one file for each GSTIN.", status: "ASSIGNED", priority: "HIGH", people: ["arjun"], createdDay: -7, dueDay: 12, feature: "Return export", estimateHours: 12 },
    { project: "GST", title: "HSN code search", description: "Find a code by number or by the name of the cloth, also with spelling mistakes.", status: "COMPLETED", priority: "MEDIUM", people: ["sneha"], createdDay: -38, dueDay: -15, milestone: "E-invoicing", reviewer: "divya", estimateHours: 6 },
    { project: "KSN", title: "Read prices aloud in Kannada and Tamil", description: "Hindi and Marathi are ready. Numbers must be spoken the way traders say them.", status: "IN_PROGRESS", priority: "HIGH", people: ["karthik", "harpreet"], createdDay: -11, dueDay: 9, feature: "Voice prices", estimateHours: 12 },
    { project: "KSN", title: "Keep the last prices without network", description: "Show yesterday's prices with their date when the phone is offline.", status: "IN_REVIEW", priority: "MEDIUM", people: ["karthik"], createdDay: -14, dueDay: 4, milestone: "Pilot in 20 villages", reviewer: "divya", estimateHours: 8 },
    { project: "KSN", title: "Import mandi prices every morning", description: "Load 340 markets before 07:00 IST and report the missing ones.", status: "ASSIGNED", priority: "HIGH", people: ["farhan"], createdDay: -8, dueDay: 0, milestone: "Pilot in 20 villages", estimateHours: 8 },
    { project: "KSN", title: "Talk to 15 farmers near Nashik", description: "Onion and grape growers. How do they decide where to sell?", status: "COMPLETED", priority: "MEDIUM", people: ["harpreet"], createdDay: -28, dueDay: -12, milestone: "Pilot in 20 villages", type: "DESIGN", reviewer: "divya", estimateHours: 16 },
    { project: "OPD", title: "Follow one patient from gate to doctor", description: "Write down every counter, form and wait in the Jaipur hospital.", status: "ASSIGNED", priority: "MEDIUM", people: ["harpreet"], createdDay: -2, dueDay: 20, milestone: "Hospital visits", type: "DESIGN", estimateHours: 8 },
    { project: "UPI", title: "Cashback wheel", description: "The bank decided against games in the app.", status: "BACKLOG", priority: "LOW", people: [], createdDay: -25, dueDay: null, feature: "Payment alerts", deleted: { by: "vikram", daysAgo: 6 } },
  ],
  deadlineRevisions: [
    { target: { task: "Create e-way bills for transport over Rs 50,000" }, originalDay: -4, changedDaysAgo: 5, reason: "We waited for test access to the portal." },
    { target: { milestone: "E-way bills and returns" }, originalDay: 9, changedDaysAgo: 5, reason: "Moved with the e-way bill task." },
    { target: { project: "GST" }, originalDay: 9, changedDaysAgo: 5, reason: "Moved with the last milestone." },
  ],
  subtasks: {
    "Play a sound when a payment arrives": [
      { title: "Hindi and English voice", isCompleted: true },
      { title: "Kannada and Tamil voice", isCompleted: false },
      { title: "Works with the screen off", isCompleted: false },
    ],
    "Create e-way bills for transport over Rs 50,000": [
      { title: "Sign in to the portal", isCompleted: true },
      { title: "Create a bill", isCompleted: true },
      { title: "Cancel a bill within 24 hours", isCompleted: false },
    ],
    "Read prices aloud in Kannada and Tamil": [
      { title: "Record the numbers", isCompleted: true },
      { title: "Check with two traders", isCompleted: false },
    ],
  },
  comments: [
    { task: "Fix settlement counted twice after a retry", author: "arjun", body: "The bank sends the callback again after 30 seconds without an answer. The UTR is the same, so it can be our unique key.", hoursAgo: 27 },
    { task: "Fix settlement counted twice after a retry", author: "divya", body: "Sent the same callback five times, counted once. I still have to test a refund in between.", hoursAgo: 4 },
    { task: "Play a sound when a payment arrives", author: "karthik", body: "Some phones stop the app when the screen is off. I am trying a foreground service.", hoursAgo: 8 },
    { task: "Create e-way bills for transport over Rs 50,000", author: "vikram", body: "The Bhilwara mill sends trucks on Monday. Creating bills must work by then, cancelling can follow.", hoursAgo: 6 },
    { task: "Import mandi prices every morning", author: "meera", body: "Lasalgaon publishes late on market days. Can we load it a second time at 11:00?", hoursAgo: 20 },
  ],
  attachments: [
    { task: "Split CGST, SGST and IGST by state", fileName: "gst-examples.csv", content: "From,To,Taxable value,CGST,SGST,IGST\nRajasthan,Rajasthan,100000,2500,2500,0\nRajasthan,Gujarat,100000,0,0,5000\n", by: "vikram", hoursAgo: 60 },
    { task: "Talk to 15 farmers near Nashik", fileName: "nashik-notes.md", content: "# Farmers near Nashik\n\n- Most compare two or three markets by phone\n- Transport cost matters as much as the price\n- Many share one smartphone in the family\n", by: "harpreet", hoursAgo: 300 },
  ],
  notifications: [
    { to: "arjun", from: "vikram", type: "ASSIGNED", title: "assigned you a task", task: "Export data for GSTR-1", hoursAgo: 30, isRead: false },
    { to: "karthik", from: "meera", type: "ASSIGNED", title: "assigned you a task", task: "Read prices aloud in Kannada and Tamil", hoursAgo: 90, isRead: true },
  ],
};

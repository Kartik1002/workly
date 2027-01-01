// Tests accepted files, rules for comments and files, and the sentences of the activity feed.

import { ATTACHMENT_ACCEPT, commentInputSchema, uploadQuerySchema } from "@workly/shared";
import { describe, expect, it } from "vitest";

import { canDeleteAttachment, canDeleteComment, canEditComment } from "../src/policies/collaboration-policy.js";
import { contentDisposition } from "../src/services/storage.service.js";
import { describeActivity, readChange } from "../src/utils/activity-text.js";
import { detectAttachmentType } from "../src/utils/file-type.js";

describe("accepted files", () => {
  const png = Buffer.from("\x89PNG\r\n\x1a\nrest", "latin1");
  const zip = Buffer.from("PK\x03\x04 some entry", "latin1");
  const word = Buffer.from("PK\x03\x04 [Content_Types].xml", "latin1");

  it("takes the type from the name and checks it against the contents", () => {
    expect(detectAttachmentType("Photo.PNG", png)).toBe("image/png");
    expect(detectAttachmentType("notes.md", Buffer.from("# Größe"))).toBe("text/markdown");
    expect(detectAttachmentType("plan.docx", word)).toContain("wordprocessingml");
    expect(detectAttachmentType("files.zip", zip)).toBe("application/zip");
  });

  it("refuses disguised, scriptable and unknown files", () => {
    const program = Buffer.from("MZ\x90\x00\x03", "latin1");
    for (const [name, data] of [
      ["photo.png", program],
      ["notes.txt", program],
      ["plan.docx", zip],
      ["setup.exe", program],
      ["invoice.pdf.exe", program],
      ["picture.svg", Buffer.from("<svg/>")],
      ["page.html", Buffer.from("<p>")],
      ["macro.docm", word],
      ["no-ending", png],
      ["constructor", png],
      ["x.constructor", png],
    ] as const) {
      expect(detectAttachmentType(name, data), name).toBeNull();
    }
    expect(ATTACHMENT_ACCEPT).not.toMatch(/svg|html/);
  });

  it("refuses names that could mislead or break a header", () => {
    for (const fileName of ["", "a/b.txt", "a\\b.txt", "a\r\nb.txt", "gnp.\u202etxt", "a".repeat(201)]) {
      expect(uploadQuerySchema.safeParse({ fileName }).success, JSON.stringify(fileName)).toBe(false);
    }
    expect(uploadQuerySchema.parse({ fileName: " Résumé (v2).pdf " }).fileName).toBe("Résumé (v2).pdf");
  });

  it("keeps any name in the download header without letting it add to the header", () => {
    expect(contentDisposition('a"b é.pdf')).toBe(`attachment; filename="a_b _.pdf"; filename*=UTF-8''a%22b%20%C3%A9.pdf`);
  });
});

describe("comment and attachment rules", () => {
  it("lets authors change their own, and moderators only delete", () => {
    const member = new Set(["comment:create", "attachment:create"] as const);
    const moderator = new Set(["comment:create", "comment:moderate", "task:manage"] as const);
    const viewer = new Set<never>();
    expect([canEditComment(member, true), canEditComment(member, false), canEditComment(moderator, false)]).toEqual([true, false, false]);
    expect([canDeleteComment(member, true), canDeleteComment(member, false), canDeleteComment(moderator, false)]).toEqual([true, false, true]);
    expect([canDeleteAttachment(member, true), canDeleteAttachment(member, false), canDeleteAttachment(moderator, false)]).toEqual([true, false, true]);
    // Someone who became a viewer keeps their old comments, but cannot change them.
    expect([canEditComment(viewer, true), canDeleteComment(viewer, true), canDeleteAttachment(viewer, true)]).toEqual([false, false, false]);
  });

  it("refuses empty comments and unknown fields", () => {
    expect(commentInputSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(commentInputSchema.safeParse({ body: "Hi", authorId: "someone" }).success).toBe(false);
    expect(commentInputSchema.parse({ body: " Hi " })).toEqual({ body: "Hi", mentionIds: [] });
  });
});

describe("activity texts", () => {
  const event = { action: "STATUS_CHANGED", detail: "IN_REVIEW", previous: "IN_PROGRESS" } as const;

  it("words the same action differently for a project and a task", () => {
    expect(describeActivity({ ...event, isTask: true })).toBe("changed the status to In Review");
    expect(describeActivity({ action: "CREATED", detail: null, isTask: true })).toBe("created the task");
    expect(describeActivity({ action: "CREATED", detail: null, isTask: false })).toBe("created the project");
    expect(describeActivity({ action: "DUE_DATE_CHANGED", detail: "2026-08-10", isTask: true })).toBe("moved the due date to Aug 10, 2026");
    expect(describeActivity({ action: "ASSIGNEE_CHANGED", detail: null, isTask: true })).toBe("removed the assignee");
  });

  it("gives readable values before and after, and none that were not recorded", () => {
    expect(readChange(event)).toEqual({ from: "In Progress", to: "In Review" });
    expect(readChange({ action: "DUE_DATE_CHANGED", detail: null, previous: "2026-08-10" })).toEqual({ from: "Aug 10, 2026", to: null });
    expect(readChange({ ...event, previous: null })).toBeNull();
    expect(readChange({ action: "COMMENTED", detail: null, previous: null })).toBeNull();
  });
});

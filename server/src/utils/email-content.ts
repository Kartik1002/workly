// Turns the parts of a message into plain text and simple HTML, which look the same in every mail program.

export interface EmailParts {
  heading: string;
  paragraphs: string[];
  /** The one thing to do. */
  action?: { label: string; url: string };
  /** Why the person gets this message. */
  footer: string;
}

const MAX_SUBJECT = 200;

/** One line of limited length. A line break typed into a name could otherwise add headers to the message. */
export function cleanHeader(text: string): string {
  // eslint-disable-next-line no-control-regex
  const line = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim();
  return line.length > MAX_SUBJECT ? `${line.slice(0, MAX_SUBJECT - 1)}…` : line;
}

/** Names, titles and company names are typed by people, so they must never become markup. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function renderEmail({ heading, paragraphs, action, footer }: EmailParts): { text: string; html: string } {
  const text = [heading, ...paragraphs, ...(action ? [`${action.label}: ${action.url}`] : []), `-- \n${footer}`].join("\n\n");
  const paragraph = (content: string, style = "") => `<p style="margin:0 0 16px;${style}">${escapeHtml(content).replace(/\n/g, "<br>")}</p>`;
  const html = [
    '<!doctype html><html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2024">',
    '<div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #e1e4e8;border-radius:12px">',
    `<h1 style="margin:0 0 16px;font-size:19px">${escapeHtml(heading)}</h1>`,
    ...paragraphs.map((content) => paragraph(content)),
    ...(action
      ? [
          `<p style="margin:0 0 20px"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:10px 18px;background:#3b5bdb;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(action.label)}</a></p>`,
          paragraph(`If the button does not work, open this address: ${action.url}`, "font-size:12px;color:#60646c;word-break:break-all;"),
        ]
      : []),
    paragraph(footer, "margin-top:20px;padding-top:16px;border-top:1px solid #e1e4e8;font-size:12px;color:#60646c;"),
    "</div></body></html>",
  ].join("");
  return { text, html };
}

// Text field for comments, with suggestions after typing "@".

"use client";

import { COMMENT_MAX_LENGTH } from "@workly/shared";
import { type FormEvent, type KeyboardEvent, useId, useRef, useState } from "react";

import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { findMentionQuery, matchPeople, type Mentionable } from "@/lib/mentions";
import { cn } from "@/lib/utils";
import type { CommentValues } from "@/services/tasks.service";
import type { UserSummary } from "@/types/user";

const SUGGESTIONS_SHOWN = 6;

interface CommentFormProps {
  label: string;
  submitLabel: string;
  initial?: { body: string; mentions: Mentionable[] };
  team: UserSummary[];
  isPending: boolean;
  /** Call `reset` once the comment is saved. */
  onSubmit: (values: CommentValues, reset: () => void) => void;
  onCancel?: () => void;
}

export function CommentForm({ label, submitLabel, initial, team, isPending, onSubmit, onCancel }: CommentFormProps) {
  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState(initial?.body ?? "");
  const [mentionIds, setMentionIds] = useState(() => (initial?.mentions ?? []).map((person) => person.id));
  const [cursor, setCursor] = useState(0);
  const [isListOpen, setIsListOpen] = useState(false);
  const [active, setActive] = useState(0);

  const mention = isListOpen ? findMentionQuery(body, cursor) : null;
  const suggestions = mention ? matchPeople(team, mention.query).slice(0, SUGGESTIONS_SHOWN) : [];
  const isOpen = suggestions.length > 0;

  const choose = (person: UserSummary) => {
    if (!mention) return;
    const before = `${body.slice(0, mention.start)}@${person.name} `;
    setBody(before + body.slice(cursor));
    setMentionIds((ids) => [...new Set([...ids, person.id])]);
    setIsListOpen(false);
    // After React has written the new text.
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(before.length, before.length);
    });
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!body.trim() || isPending) return;
    onSubmit({ body, mentionIds }, () => {
      setBody("");
      setMentionIds([]);
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
      return;
    }
    if (!isOpen) return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const person = suggestions[active];
    if (move) setActive((index) => (index + move + suggestions.length) % suggestions.length);
    else if ((event.key === "Enter" || event.key === "Tab") && person) choose(person);
    else if (event.key === "Escape") setIsListOpen(false);
    else return;
    event.preventDefault();
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="relative">
        <Textarea
          ref={field}
          role="combobox"
          aria-label={label}
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen ? `${listId}-${active}` : undefined}
          placeholder="Write a comment. Type @ to mention a teammate."
          value={body}
          maxLength={COMMENT_MAX_LENGTH}
          autoFocus={initial !== undefined}
          onChange={(event) => {
            setBody(event.target.value);
            setCursor(event.target.selectionStart);
            setIsListOpen(true);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setIsListOpen(false)}
        />
        {isOpen && (
          <ul id={listId} role="listbox" aria-label="Teammates" className="absolute top-full z-20 mt-1 w-72 max-w-full overflow-hidden rounded-lg border bg-popover p-1 shadow-md">
            {suggestions.map((person, index) => (
              <li
                key={person.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm", index === active && "bg-accent")}
                // mousedown, because a click would first take the focus from the text and close the list.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(person);
                }}
              >
                <UserAvatar user={person} size="sm" />
                <span className="truncate">{person.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" size="sm" disabled={!body.trim() || isPending}>{isPending ? "Saving…" : submitLabel}</Button>
      </div>
    </form>
  );
}

// Shared list of skills: add, rename and delete.

"use client";

import type { Skill } from "@workly/shared";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SearchInput } from "@/components/shared/fields";
import { Panel } from "@/components/shared/page";
import { EmptyState, ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDeleteSkill, useSaveSkill, useSkills } from "@/hooks/use-employees";
import { useCurrentUser } from "@/providers/session-provider";

/** Adds a skill, or renames one. */
function SkillForm({ skill, onDone }: { skill?: Skill; onDone?: () => void }) {
  const saveSkill = useSaveSkill(skill?.id);
  const [name, setName] = useState(skill?.name ?? "");

  return (
    <form
      className="flex flex-1 flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        saveSkill.mutate(name, {
          onSuccess: () => {
            if (!skill) setName("");
            onDone?.();
          },
        });
      }}
    >
      <Input
        autoFocus={skill !== undefined}
        aria-label={skill ? `New name for ${skill.name}` : "New skill"}
        placeholder="New skill"
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="w-48 bg-card"
      />
      <Button type="submit" disabled={!name.trim() || name.trim() === skill?.name || saveSkill.isPending}>
        {skill ? "Save" : <><Plus aria-hidden />Add skill</>}
      </Button>
      {onDone && <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>}
    </form>
  );
}

export function SkillsTab({ onShowPeople }: { onShowPeople: (skillId: string) => void }) {
  const { data: skills, error, refetch } = useSkills();
  const deleteSkill = useDeleteSkill();
  const canDelete = !useCurrentUser().organization.isDemo;
  const [search, setSearch] = useState("");
  const [editedId, setEditedId] = useState<string>();
  const [skillToDelete, setSkillToDelete] = useState<Skill>();
  // The whole list is already here, because the pickers need it, so this only narrows what is shown.
  const shown = skills?.filter((skill) => skill.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput label="Find a skill" value={search} onChange={setSearch} />
        <SkillForm />
      </div>
      <Panel>
        {!shown ? (
          error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={8} />
        ) : shown.length === 0 ? (
          <EmptyState icon={Tags} title="No skills found" description="Add a skill to assign it to people." />
        ) : (
          <ul className="divide-y">
            {shown.map((skill) => (
              <li key={skill.id} className="flex min-h-12 items-center gap-2 px-4 py-2 text-sm">
                {editedId === skill.id ? (
                  <SkillForm skill={skill} onDone={() => setEditedId(undefined)} />
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate font-medium">{skill.name}</span>
                    {skill.userCount > 0 ? (
                      <Button variant="link" size="sm" onClick={() => onShowPeople(skill.id)} aria-label={`Show people with ${skill.name}`}>
                        {skill.userCount} {skill.userCount === 1 ? "person" : "people"}
                      </Button>
                    ) : (
                      <span className="px-2.5 text-xs text-muted-foreground">Unused</span>
                    )}
                    <Button variant="ghost" size="icon-sm" aria-label={`Rename ${skill.name}`} onClick={() => setEditedId(skill.id)}>
                      <Pencil aria-hidden />
                    </Button>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${skill.name}`}
                        title={skill.userCount > 0 ? "Only unused skills can be deleted" : undefined}
                        disabled={skill.userCount > 0}
                        onClick={() => setSkillToDelete(skill)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {skillToDelete && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setSkillToDelete(undefined)}
          title={`Delete ${skillToDelete.name}?`}
          description="Nobody has this skill. This cannot be undone."
          confirmLabel="Delete"
          isPending={deleteSkill.isPending}
          onConfirm={() => deleteSkill.mutate(skillToDelete.id, { onSettled: () => setSkillToDelete(undefined) })}
        />
      )}
    </div>
  );
}

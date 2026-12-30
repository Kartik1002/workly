"use client";

import { Users } from "lucide-react";
import type { ReactNode } from "react";

import { AvatarStack, UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSamplePeople } from "@/hooks/use-sample-people";
import type { UserSummary } from "@/types/user";

interface PeoplePickerProps {
  label: string;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  id?: string;
  emptyLabel?: ReactNode;
}

export function PeoplePicker({ label, selectedIds, onChange, id, emptyLabel = "Choose people" }: PeoplePickerProps) {
  const { data: members = [] } = useSamplePeople();
  const selected = selectedIds.flatMap<UserSummary>((selectedId) => members.find((member) => member.id === selectedId) ?? []);

  const toggle = (memberId: string) => {
    onChange(
      selectedIds.includes(memberId)
        ? selectedIds.filter((selectedId) => selectedId !== memberId)
        : [...selectedIds, memberId],
    );
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button id={id} variant="outline" aria-label={label} className="w-full justify-start bg-card font-normal" />
        }
      >
        {selected.length > 0 ? (
          <>
            <AvatarStack users={selected} max={4} />
            <span className="truncate text-muted-foreground">
              {selected.length === 1 ? selected[0]?.name : `${selected.length} people`}
            </span>
          </>
        ) : (
          <>
            <Users aria-hidden />
            <span className="text-muted-foreground">{emptyLabel}</span>
          </>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandInput placeholder="Find a person" />
          <CommandList>
            <CommandEmpty>No one matches.</CommandEmpty>
            {members.map((member) => (
              <CommandItem
                key={member.id}
                value={`${member.name} ${member.jobTitle}`}
                data-checked={selectedIds.includes(member.id)}
                aria-label={`${member.name}${selectedIds.includes(member.id) ? ", selected" : ""}`}
                onSelect={() => toggle(member.id)}
              >
                <UserAvatar user={member} size="sm" />
                <span className="truncate">{member.name}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

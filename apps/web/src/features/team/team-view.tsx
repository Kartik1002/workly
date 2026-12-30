"use client";

import { BriefcaseBusiness, Tags, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermission } from "@/providers/session-provider";

import { AllocationTab } from "./allocation-tab";
import { EmployeeDialog } from "./employee-dialog";
import { PeopleTab } from "./people-tab";
import { SkillsTab } from "./skills-tab";

type Tab = "people" | "allocation" | "skills";

export function TeamView() {
  const router = useRouter();
  const canManage = usePermission("user:manage");
  const [tab, setTab] = useState<Tab>("people");
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Team Members"
        description="People, skills and the projects they work on."
        actions={
          canManage && (
            <Button onClick={() => setIsDialogOpen(true)}>
              <UserPlus aria-hidden />
              Add employee
            </Button>
          )
        }
      />
      <Tabs value={tab} onValueChange={(next: Tab) => setTab(next)} className="gap-4">
        <TabsList aria-label="Team sections">
          <TabsTrigger value="people"><Users aria-hidden />People</TabsTrigger>
          <TabsTrigger value="allocation"><BriefcaseBusiness aria-hidden />Allocation</TabsTrigger>
          {canManage && <TabsTrigger value="skills"><Tags aria-hidden />Skills</TabsTrigger>}
        </TabsList>
        <TabsContent value="people"><PeopleTab skillIds={skillIds} onSkillIdsChange={setSkillIds} /></TabsContent>
        <TabsContent value="allocation"><AllocationTab /></TabsContent>
        {canManage && (
          <TabsContent value="skills">
            <SkillsTab
              onShowPeople={(skillId) => {
                setSkillIds([skillId]);
                setTab("people");
              }}
            />
          </TabsContent>
        )}
      </Tabs>
      {/* Removed when closed: Next.js keeps this page in memory after leaving it, and the form holds a password. */}
      {isDialogOpen && (
        <EmployeeDialog open onOpenChange={setIsDialogOpen} onCreated={({ id }) => router.push(`/team/${id}`)} />
      )}
    </>
  );
}

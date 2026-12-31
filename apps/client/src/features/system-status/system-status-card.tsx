// Shows whether the API and the database answer.

"use client";

import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { type SystemStatus, useSystemStatus } from "./use-system-status";

const STATUS_CONTENT: Record<SystemStatus, { api: boolean; database: boolean; hint: string }> = {
  connected: { api: true, database: true, hint: "Everything is connected." },
  "database-unavailable": {
    api: true,
    database: false,
    hint: "The API is running but cannot reach the database. Check DATABASE_URL in apps/server/.env.",
  },
  "api-unreachable": {
    api: false,
    database: false,
    hint: "The API did not respond. Check that it is running and that CORS_ORIGINS includes this site.",
  },
};

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <dt>{label}</dt>
      <dd>
        <Badge variant={ok ? "secondary" : "destructive"}>{value}</Badge>
      </dd>
    </div>
  );
}

export function SystemStatusCard() {
  const { data, isPending, isError, isFetching, refetch } = useSystemStatus();
  const content = data ? STATUS_CONTENT[data] : undefined;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>System status</CardTitle>
        <CardDescription aria-live="polite">
          {isPending && "Checking the connection…"}
          {isError && "The status check failed unexpectedly."}
          {!isError && content?.hint}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isError && content && (
          <dl className="space-y-2">
            <StatusRow label="API" value={content.api ? "Online" : "Unreachable"} ok={content.api} />
            <StatusRow
              label="Database"
              value={content.database ? "Connected" : content.api ? "Unavailable" : "Unknown"}
              ok={content.database}
            />
          </dl>
        )}
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : undefined} aria-hidden />
          Check again
        </Button>
      </CardContent>
    </Card>
  );
}

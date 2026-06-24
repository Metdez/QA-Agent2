"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";

/** All mockable actions supported by the backend route. */
type MockAction =
  | "importFailed"
  | "importCompleted"
  | "issuesBatch"
  | "approvalRequired"
  | "automationFailed"
  | "platformTip"
  | "broadcastProject"
  | "broadcastOrg";

/** Payload accepted by the mock API (client-side shape). */
type MockPayload = {
  action: MockAction;
  organizationId: string; // Must be a valid UUID
  projectId: string; // Must be a valid UUID
  count?: number;
  urgent?: boolean;
  title?: string;
  linkUrl?: string;
  reportId?: string;
  automationName?: string;
  reason?: string;
};

/**
 * Developer-only panel with buttons to mock all notification producers.
 * Each button explains what it triggers and sends a request to `/api/notifications/mock`.
 */
export function MockNotificationsPanel(props: {
  organizationId: string;
  projectId: string;
}) {
  const [organizationId, setOrganizationId] = useState<string>(
    props.organizationId,
  );
  const [projectId, setProjectId] = useState<string>(props.projectId);
  const [count, setCount] = useState<number>(6);
  const [urgent, setUrgent] = useState<boolean>(false);
  const [title, setTitle] = useState<string>(
    "New: Cross-Project Compare got faster 🚀",
  );
  const [linkUrl, setLinkUrl] = useState<string>("");
  const [reportId, setReportId] = useState<string>("forecast-2025");
  const [automationName, setAutomationName] = useState<string>("No-Go Matrix");
  const [reason, setReason] = useState<string>("Network timeout after 120s");

  /**
   * Send a mock action to backend.
   * @param payload - Client payload (merged with current organizationId/projectId when not provided).
   */
  const send = async (
    payload: Omit<MockPayload, "organizationId" | "projectId"> & {
      organizationId?: string;
      projectId?: string;
    },
  ) => {
    const body: MockPayload = {
      action: payload.action,
      organizationId: payload.organizationId ?? organizationId,
      projectId: payload.projectId ?? projectId,
      count,
      urgent,
      title,
      linkUrl: linkUrl || undefined,
      reportId,
      automationName,
      reason,
    };

    const res = await fetch("/api/notifications/mock", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const msg = await res.text();

      alert(`Mock failed: ${res.status} ${msg}`);
      return;
    }

    alert("Mock notification created. Refresh page to update.");
  };

  return (
    <Card className="rounded-2xl border p-4 shadow-sm md:p-6">
      <h2 className="mb-2 text-lg font-semibold">DEV / Mock</h2>
      <p className="text-muted-foreground mb-6 text-sm">
        Temporary buttons to manually generate different types of notifications
        (per-user and broadcast). Developement only.
      </p>

      {/* Inputs */}
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="organizationId">Organization ID (UUID)</Label>
          <Input
            id="organizationId"
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="projectId">Project ID (UUID)</Label>
          <Input
            id="projectId"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="link">Link URL (optional)</Label>
          <Input
            id="link"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="/organization/project/..."
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="count">Issues count</Label>
          <Input
            id="count"
            type="number"
            min={1}
            value={count}
            onChange={(e) => setCount(Number(e.target.value || 0))}
          />
        </div>
        <div className="flex items-center gap-3">
          <Switch id="urgent" checked={urgent} onCheckedChange={setUrgent} />
          <Label htmlFor="urgent">Urgent</Label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="reportId">Report ID</Label>
          <Input
            id="reportId"
            value={reportId}
            onChange={(e) => setReportId(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="automationName">Automation name</Label>
          <Input
            id="automationName"
            value={automationName}
            onChange={(e) => setAutomationName(e.target.value)}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="reason">Reason / message</Label>
          <Input
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </div>

      {/* Buttons */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Button
          onClick={() => send({ action: "importFailed" })}
          variant="secondary"
          className="justify-start"
        >
          Import failed
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Creates new issue about failed import (WARNING).
        </p>

        <Button
          onClick={() => send({ action: "importCompleted" })}
          variant="secondary"
          className="justify-start"
        >
          Import completed
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Import completed information (INFO).
        </p>

        <Button
          onClick={() => send({ action: "issuesBatch" })}
          variant="secondary"
          className="justify-start"
        >
          Issues batch created
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Status update: X new issues (INFO).
        </p>

        <Button
          onClick={() => send({ action: "approvalRequired" })}
          variant="secondary"
          className="justify-start"
        >
          Approval required
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Approval action required (URGENT).
        </p>

        <Button
          onClick={() => send({ action: "automationFailed" })}
          variant="secondary"
          className="justify-start"
        >
          Automation failed
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Automation error (WARNING/URGENT depending on switch).
        </p>

        <Button
          onClick={() => send({ action: "platformTip" })}
          variant="secondary"
          className="justify-start"
        >
          Platform tip / update
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Platform info or tip.
        </p>

        <Button
          onClick={() => send({ action: "broadcastProject" })}
          className="justify-start"
        >
          Broadcast: Project members
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Broadcast to project memebers specified by clerk metadata.
        </p>

        <Button
          onClick={() => send({ action: "broadcastOrg" })}
          className="justify-start"
        >
          Broadcast: Organization
        </Button>
        <p className="text-muted-foreground text-xs md:col-span-2">
          Broadcast to organization.
        </p>
      </div>
    </Card>
  );
}

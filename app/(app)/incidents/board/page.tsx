import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { listUpcomingIncidents } from "@/lib/actions/incidents";
import { IncidentBoard } from "./incident-board";

async function IncidentBoardContent() {
  await connection();
  const incidents = await listUpcomingIncidents();
  return <IncidentBoard incidents={incidents} />;
}

export default function IncidentBoardPage() {
  return (
    <Suspense
      fallback={<PageSkeleton label="Loading incident board" variant="block" />}
    >
      <IncidentBoardContent />
    </Suspense>
  );
}

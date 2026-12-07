import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { listIncidents } from "@/lib/actions/incidents";
import { IncidentsManager } from "./incidents-manager";

async function IncidentsContent() {
  await connection();
  const incidents = await listIncidents();
  return <IncidentsManager incidents={incidents} />;
}

export default function IncidentsPage() {
  return (
    <Suspense
      fallback={<PageSkeleton label="Loading incidents" variant="list" />}
    >
      <IncidentsContent />
    </Suspense>
  );
}

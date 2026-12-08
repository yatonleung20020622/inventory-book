import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { PageSkeleton } from "@/components/page-skeleton";
import { hasRiotApiKeyConfigured } from "@/lib/actions/riot-api-config";
import { listRiotIds } from "@/lib/actions/riot-ids";
import { RiotApiKeyCard } from "./riot-api-key-card";
import { RiotIdsManager } from "./riot-ids-manager";

async function LolContent() {
  await connection();
  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";
  const [records, hasKey] = await Promise.all([
    listRiotIds(),
    hasRiotApiKeyConfigured(),
  ]);

  return (
    <>
      <h1 style={{ marginTop: 0, fontSize: 24, fontWeight: 600 }}>LoL</h1>
      <p style={{ color: "var(--muted)" }}>
        Shared Riot IDs. Open one to fetch live data with the shared API key.
      </p>
      {isAdmin ? <RiotApiKeyCard /> : null}
      {!hasKey ? (
        <p style={{ color: "var(--muted)", marginBottom: 16 }}>
          Riot API key is not configured yet
          {isAdmin ? "." : " — ask an admin to set it."}
        </p>
      ) : null}
      <RiotIdsManager records={records} />
    </>
  );
}

export default function LolPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading LoL" variant="list" />}>
      <LolContent />
    </Suspense>
  );
}

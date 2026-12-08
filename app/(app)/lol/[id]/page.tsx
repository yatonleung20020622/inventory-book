import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { getRiotId } from "@/lib/actions/riot-ids";
import { RiotStatsPanel } from "./riot-stats-panel";

async function LolDetailContent({ id }: { id: string }) {
  await connection();
  const record = await getRiotId(id);
  if (!record) {
    notFound();
  }

  return (
    <>
      <p style={{ marginTop: 0 }}>
        <Link href="/lol">← LoL</Link>
      </p>
      <h1 style={{ marginTop: 0, fontSize: 24, fontWeight: 600 }}>
        {record.riotId}
      </h1>
      {record.note ? (
        <p style={{ color: "var(--muted)" }}>{record.note}</p>
      ) : null}
      <RiotStatsPanel
        riotIdRecordId={record.id}
        riotIdLabel={record.riotId}
      />
    </>
  );
}

export default async function LolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={<PageSkeleton label="Loading Riot stats" variant="block" />}
    >
      <LolDetailContent id={id} />
    </Suspense>
  );
}

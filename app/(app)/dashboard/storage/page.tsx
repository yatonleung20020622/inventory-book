import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { getE2StorageDashboardStatus } from "@/lib/actions/e2-storage";

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div
      style={{
        padding: 20,
        borderRadius: 8,
        background: "var(--page-bg)",
        border: "1px solid var(--border-color)",
        minWidth: 200,
        flex: "1 1 200px",
        maxWidth: 320,
      }}
    >
      <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 8 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
        {value}
      </div>
      {hint ? (
        <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 8 }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

async function E2StorageContent() {
  await connection();
  const status = await getE2StorageDashboardStatus();

  return (
    <section
      style={{
        padding: 20,
        borderRadius: 8,
        border: "1px solid var(--border-color)",
        background: "var(--card-bg)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
            Bucket status
          </h2>
          <p style={{ margin: "6px 0 0", color: "var(--muted)", fontSize: 13 }}>
            Plan quota from env · used size from bucket listing · free egress ≈
            3× stored
          </p>
        </div>
        {status.usage ? (
          <span style={{ color: "var(--muted)", fontSize: 13 }}>
            {status.usage.bucket}/{status.usage.rootPrefix}
          </span>
        ) : null}
      </div>

      {status.error && !status.usage ? (
        <p style={{ margin: 0, color: "var(--muted)" }}>{status.error}</p>
      ) : null}

      {status.usage ? (
        <>
          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: "var(--border-color)",
              overflow: "hidden",
              marginBottom: 16,
            }}
            aria-hidden
          >
            <div
              style={{
                width: `${status.usage.usedPercent}%`,
                height: "100%",
                background:
                  status.usage.usedPercent >= 90
                    ? "#cf1322"
                    : status.usage.usedPercent >= 70
                      ? "#d48806"
                      : "#1677ff",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 16,
              alignItems: "stretch",
            }}
          >
            <StatCard
              label="Used"
              value={status.usage.usedLabel}
              hint={`${status.usage.objectCount} objects · ${status.usage.usedPercent}% of plan`}
            />
            <StatCard
              label="Remaining"
              value={status.usage.remainingLabel}
              hint={`of ${status.usage.quotaLabel} plan quota`}
            />
            <StatCard
              label="Free egress allowance"
              value={status.usage.freeEgressLabel}
              hint="iDrive policy: about 3× stored volume / month"
            />
            <StatCard
              label="App travel photos"
              value={String(status.appTracked.imageCount)}
              hint={`${status.appTracked.imageBytesLabel} tracked in DB`}
            />
          </div>
          {status.error ? (
            <p style={{ margin: "12px 0 0", color: "#d48806", fontSize: 13 }}>
              {status.error}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

export default function DashboardStoragePage() {
  return (
    <>
      <h1 style={{ marginTop: 0, fontSize: 24, fontWeight: 600 }}>
        iDrive e2
      </h1>
      <p style={{ color: "var(--muted)", marginBottom: 24 }}>
        Monitor object storage usage for travel-plan photos.
      </p>
      <Suspense
        fallback={<PageSkeleton label="Loading storage" variant="block" />}
      >
        <E2StorageContent />
      </Suspense>
    </>
  );
}

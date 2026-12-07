import { connection } from "next/server";
import { Suspense } from "react";
import {
  StorageSection,
  StorageStatCard,
  StorageUsageBar,
} from "@/components/dashboard-storage-ui";
import { PageSkeleton } from "@/components/page-skeleton";
import { getE2StorageDashboardStatus } from "@/lib/actions/e2-storage";

async function E2StorageContent() {
  await connection();
  const status = await getE2StorageDashboardStatus();

  return (
    <StorageSection
      title="Bucket status"
      description="Plan quota from env · used size from bucket listing · free egress ≈ 3× stored"
      meta={
        status.usage
          ? `${status.usage.bucket}/${status.usage.rootPrefix}`
          : undefined
      }
    >
      {status.error && !status.usage ? (
        <p style={{ margin: 0, color: "var(--muted)" }}>{status.error}</p>
      ) : null}

      {status.usage ? (
        <>
          <StorageUsageBar usedPercent={status.usage.usedPercent} />
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 16,
              alignItems: "stretch",
            }}
          >
            <StorageStatCard
              label="Used"
              value={status.usage.usedLabel}
              hint={`${status.usage.objectCount} objects · ${status.usage.usedPercent}% of plan`}
            />
            <StorageStatCard
              label="Remaining"
              value={status.usage.remainingLabel}
              hint={`of ${status.usage.quotaLabel} plan quota`}
            />
            <StorageStatCard
              label="Free egress allowance"
              value={status.usage.freeEgressLabel}
              hint="iDrive policy: about 3× stored volume / month"
            />
            <StorageStatCard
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
    </StorageSection>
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
        fallback={<PageSkeleton label="Loading e2 storage" variant="block" />}
      >
        <E2StorageContent />
      </Suspense>
    </>
  );
}

import { connection } from "next/server";
import { Suspense } from "react";
import {
  StorageSection,
  StorageStatCard,
  StorageUsageBar,
} from "@/components/dashboard-storage-ui";
import { PageSkeleton } from "@/components/page-skeleton";
import { getDatabaseStorageStatus } from "@/lib/actions/db-storage";

async function DatabaseStorageContent() {
  await connection();
  const status = await getDatabaseStorageStatus();

  return (
    <StorageSection
      title="Status"
      description="MariaDB schema size from information_schema · free space from plan quota or host disk"
      meta={
        status.databaseName
          ? `${status.databaseName}${status.version ? ` · ${status.version}` : ""}`
          : undefined
      }
    >
      {status.error && status.usedBytes == null ? (
        <p style={{ margin: 0, color: "var(--muted)" }}>{status.error}</p>
      ) : null}

      {status.usedBytes != null ? (
        <>
          {status.usedPercent != null ? (
            <StorageUsageBar usedPercent={status.usedPercent} />
          ) : null}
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
              value={status.usedLabel}
              hint={`${status.tableCount ?? 0} tables · ~${status.approxRows ?? 0} rows`}
            />
            <StorageStatCard
              label="Free space left"
              value={status.freeLabel ?? "—"}
              hint={
                status.freeSource === "quota"
                  ? `of ${status.quotaLabel} plan quota`
                  : status.freeSource === "disk"
                    ? `disk available${status.usedPercent != null ? ` · volume ${status.usedPercent}% full` : ""}${status.diskPath ? ` · ${status.diskPath}` : ""}`
                    : "Set DATABASE_STORAGE_QUOTA_GB or DATABASE_DISK_PATH"
              }
            />
            {status.quotaLabel ? (
              <StorageStatCard
                label="Plan quota"
                value={status.quotaLabel}
                hint={
                  status.usedPercent != null
                    ? `${status.usedPercent}% used`
                    : undefined
                }
              />
            ) : null}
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

export default function DashboardDatabasePage() {
  return (
    <>
      <h1 style={{ marginTop: 0, fontSize: 24, fontWeight: 600 }}>Database</h1>
      <p style={{ color: "var(--muted)", marginBottom: 24 }}>
        Monitor MariaDB schema size and free capacity.
      </p>
      <Suspense
        fallback={<PageSkeleton label="Loading database" variant="block" />}
      >
        <DatabaseStorageContent />
      </Suspense>
    </>
  );
}

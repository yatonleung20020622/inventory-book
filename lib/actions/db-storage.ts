"use server";

import { statfs } from "node:fs/promises";
import { auth } from "@/auth";
import { formatByteSize } from "@/lib/e2-s3";
import { prisma } from "@/lib/prisma";

export type DatabaseStorageStatus = {
  error?: string;
  databaseName?: string;
  version?: string;
  usedBytes?: number;
  usedLabel?: string;
  tableCount?: number;
  approxRows?: number;
  /** Free space left (quota remaining or disk available). */
  freeBytes?: number;
  freeLabel?: string;
  freeSource?: "quota" | "disk";
  quotaBytes?: number;
  quotaLabel?: string;
  usedPercent?: number;
  diskPath?: string;
};

type SchemaSizeRow = {
  tableCount: bigint | number | null;
  usedBytes: bigint | number | null;
  approxRows: bigint | number | null;
};

type MetaRow = {
  databaseName: string | null;
  version: string | null;
  datadir: string | null;
};

function toNumber(value: bigint | number | null | undefined) {
  if (value == null) return 0;
  if (typeof value === "bigint") return Number(value);
  return Number(value);
}

function resolveQuotaBytes() {
  const raw = (process.env.DATABASE_STORAGE_QUOTA_GB ?? "").trim();
  if (!raw) return null;
  const gb = Number.parseFloat(raw);
  if (!Number.isFinite(gb) || gb <= 0) return null;
  return Math.round(gb * 1024 * 1024 * 1024);
}

async function readDiskFreeBytes(path: string) {
  try {
    const stats = await statfs(path);
    const freeBytes = stats.bsize * stats.bavail;
    const totalBytes = stats.bsize * stats.blocks;
    if (!Number.isFinite(freeBytes) || freeBytes < 0) return null;
    if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
      return { freeBytes, totalBytes: null, path };
    }
    return { freeBytes, totalBytes, path };
  } catch {
    return null;
  }
}

export async function getDatabaseStorageStatus(): Promise<DatabaseStorageStatus> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { error: "Sign in to view database storage status." };
    }

    const [sizeRows, metaRows] = await Promise.all([
      prisma.$queryRaw<SchemaSizeRow[]>`
        SELECT
          COUNT(*) AS tableCount,
          COALESCE(SUM(data_length + index_length), 0) AS usedBytes,
          COALESCE(SUM(table_rows), 0) AS approxRows
        FROM information_schema.tables
        WHERE table_schema = DATABASE()
      `,
      prisma.$queryRaw<MetaRow[]>`
        SELECT
          DATABASE() AS databaseName,
          VERSION() AS version,
          @@datadir AS datadir
      `,
    ]);

    const size = sizeRows[0];
    const meta = metaRows[0];
    const usedBytes = toNumber(size?.usedBytes);
    const tableCount = toNumber(size?.tableCount);
    const approxRows = toNumber(size?.approxRows);
    const databaseName =
      meta?.databaseName ?? process.env.DATABASE_NAME ?? "inventory_book";
    const version = meta?.version ?? undefined;

    const quotaBytes = resolveQuotaBytes();
    const diskPathEnv = (process.env.DATABASE_DISK_PATH ?? "").trim();
    const diskProbePath = diskPathEnv || meta?.datadir || undefined;
    const disk = diskProbePath
      ? await readDiskFreeBytes(diskProbePath)
      : null;

    if (quotaBytes != null) {
      const freeBytes = Math.max(0, quotaBytes - usedBytes);
      const usedPercent =
        quotaBytes > 0
          ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100))
          : 0;
      return {
        databaseName,
        version,
        usedBytes,
        usedLabel: formatByteSize(usedBytes),
        tableCount,
        approxRows,
        freeBytes,
        freeLabel: formatByteSize(freeBytes),
        freeSource: "quota",
        quotaBytes,
        quotaLabel: formatByteSize(quotaBytes),
        usedPercent,
        diskPath: disk?.path,
      };
    }

    if (disk) {
      const usedPercent =
        disk.totalBytes != null
          ? Math.min(
              100,
              Math.round(
                ((disk.totalBytes - disk.freeBytes) / disk.totalBytes) * 100,
              ),
            )
          : undefined;
      return {
        databaseName,
        version,
        usedBytes,
        usedLabel: formatByteSize(usedBytes),
        tableCount,
        approxRows,
        freeBytes: disk.freeBytes,
        freeLabel: formatByteSize(disk.freeBytes),
        freeSource: "disk",
        usedPercent,
        diskPath: disk.path,
      };
    }

    return {
      databaseName,
      version,
      usedBytes,
      usedLabel: formatByteSize(usedBytes),
      tableCount,
      approxRows,
      error:
        "Free space unavailable. Set DATABASE_STORAGE_QUOTA_GB or DATABASE_DISK_PATH so the app can measure remaining capacity.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Failed to load database storage status.",
    };
  }
}

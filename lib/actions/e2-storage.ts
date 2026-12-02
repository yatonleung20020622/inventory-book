"use server";

import { auth } from "@/auth";
import {
  formatByteSize,
  getBucketUsageForRootPrefix,
  isE2Configured,
  type E2BucketUsage,
} from "@/lib/e2-s3";
import { prisma } from "@/lib/prisma";

export type E2StorageDashboardStatus = {
  configured: boolean;
  error?: string;
  usage?: E2BucketUsage & {
    usedLabel: string;
    remainingLabel: string;
    quotaLabel: string;
    freeEgressLabel: string;
    usedPercent: number;
  };
  appTracked: {
    imageCount: number;
    imageBytes: number;
    imageBytesLabel: string;
  };
};

const emptyTracked = {
  imageCount: 0,
  imageBytes: 0,
  imageBytesLabel: formatByteSize(0),
};

export async function getE2StorageDashboardStatus(): Promise<E2StorageDashboardStatus> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      // Prefetch / instant validation may run without a session — never throw.
      return {
        configured: isE2Configured(),
        error: "Sign in to view storage status.",
        appTracked: emptyTracked,
      };
    }

    const imageAgg = await prisma.travelPlanImage.aggregate({
      _count: { _all: true },
      _sum: { sizeBytes: true },
    });
    const appTracked = {
      imageCount: imageAgg._count._all,
      imageBytes: imageAgg._sum.sizeBytes ?? 0,
      imageBytesLabel: formatByteSize(imageAgg._sum.sizeBytes ?? 0),
    };

    if (!isE2Configured()) {
      return {
        configured: false,
        error: "iDrive e2 is not configured.",
        appTracked,
      };
    }

    try {
      const usage = await getBucketUsageForRootPrefix();
      const usedPercent =
        usage.quotaBytes > 0
          ? Math.min(
              100,
              Math.round((usage.usedBytes / usage.quotaBytes) * 100),
            )
          : 0;
      return {
        configured: true,
        usage: {
          ...usage,
          usedLabel: formatByteSize(usage.usedBytes),
          remainingLabel: formatByteSize(usage.remainingBytes),
          quotaLabel: formatByteSize(usage.quotaBytes),
          freeEgressLabel: formatByteSize(usage.freeEgressAllowanceBytes),
          usedPercent,
        },
        appTracked,
      };
    } catch (error) {
      return {
        configured: true,
        error:
          error instanceof Error
            ? error.message
            : "Failed to read e2 storage usage.",
        appTracked,
      };
    }
  } catch (error) {
    return {
      configured: isE2Configured(),
      error:
        error instanceof Error
          ? error.message
          : "Failed to load storage status.",
      appTracked: emptyTracked,
    };
  }
}

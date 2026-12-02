"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  buildObjectKey,
  deletePrivateObject,
  getPrivateObjectSignedUrl,
  uploadPrivateObject,
} from "@/lib/e2-s3";
import { prisma } from "@/lib/prisma";

export type TravelPlanImageActionResult = {
  ok: boolean;
  message: string;
  image?: TravelPlanImageRecord;
};

export type TravelPlanImageRecord = {
  id: string;
  planId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sortOrder: number;
  createdAt: string;
  url: string;
};

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_BYTES = 8 * 1024 * 1024;

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function revalidatePlan(planId: string) {
  revalidatePath("/travel/plans");
  revalidatePath(`/travel/plans/${planId}`);
}

function safeFileName(name: string) {
  const base = name.trim().replace(/[/\\?%*:|"<>]/g, "_").slice(0, 80);
  return base || "image";
}

function toRecord(
  row: {
    id: string;
    planId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    sortOrder: number;
    createdAt: Date;
  },
  url: string,
): TravelPlanImageRecord {
  return {
    id: row.id,
    planId: row.planId,
    fileName: row.fileName,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    url,
  };
}

export async function listTravelPlanImages(
  planId: string,
): Promise<TravelPlanImageRecord[]> {
  await requireLogin();
  const trimmed = planId.trim();
  if (!trimmed) return [];

  const rows = await prisma.travelPlanImage.findMany({
    where: { planId: trimmed },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return Promise.all(
    rows.map(async (row) =>
      toRecord(row, await getPrivateObjectSignedUrl(row.objectKey)),
    ),
  );
}

export async function getTravelPlanImageUrl(
  imageId: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  try {
    await requireLogin();
    const row = await prisma.travelPlanImage.findFirst({
      where: { id: imageId.trim() },
      select: { objectKey: true },
    });
    if (!row) {
      return { ok: false, message: "Image not found." };
    }
    const url = await getPrivateObjectSignedUrl(row.objectKey);
    return { ok: true, url };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to sign image URL.",
    };
  }
}

export async function uploadTravelPlanImage(
  planId: string,
  formData: FormData,
): Promise<TravelPlanImageActionResult> {
  try {
    await requireLogin();
    const trimmedPlanId = planId.trim();
    if (!trimmedPlanId) {
      return { ok: false, message: "Plan not found." };
    }

    const plan = await prisma.travelPlan.findFirst({
      where: { id: trimmedPlanId },
      select: { id: true },
    });
    if (!plan) {
      return { ok: false, message: "Plan not found." };
    }

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Choose an image file." };
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return {
        ok: false,
        message: "Only JPEG, PNG, WebP, and GIF images are allowed.",
      };
    }
    if (file.size > MAX_BYTES) {
      return { ok: false, message: "Image must be 8 MB or smaller." };
    }

    const imageId = randomUUID().replace(/-/g, "");
    const fileName = safeFileName(file.name || "image");
    const objectKey = buildObjectKey(
      `travel-plans/${trimmedPlanId}/${imageId}-${fileName}`,
    );
    const body = Buffer.from(await file.arrayBuffer());

    await uploadPrivateObject({
      key: objectKey,
      body,
      contentType: file.type,
    });

    const maxSort = await prisma.travelPlanImage.aggregate({
      where: { planId: trimmedPlanId },
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

    const created = await prisma.travelPlanImage.create({
      data: {
        id: imageId,
        planId: trimmedPlanId,
        objectKey,
        fileName,
        contentType: file.type,
        sizeBytes: file.size,
        sortOrder,
      },
    });

    const url = await getPrivateObjectSignedUrl(objectKey);
    revalidatePlan(trimmedPlanId);
    return {
      ok: true,
      message: "Photo uploaded.",
      image: toRecord(created, url),
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to upload photo.",
    };
  }
}

export async function deleteTravelPlanImage(
  imageId: string,
): Promise<TravelPlanImageActionResult> {
  try {
    await requireLogin();
    const row = await prisma.travelPlanImage.findFirst({
      where: { id: imageId.trim() },
    });
    if (!row) {
      return { ok: false, message: "Image not found." };
    }

    try {
      await deletePrivateObject(row.objectKey);
    } catch {
      // Still remove DB row if object is already gone.
    }

    await prisma.travelPlanImage.delete({ where: { id: row.id } });
    revalidatePlan(row.planId);
    return { ok: true, message: "Photo deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to delete photo.",
    };
  }
}

/** Best-effort remove all plan objects from e2 before the plan row is deleted. */
export async function deleteAllTravelPlanImagesFromStorage(planId: string) {
  const rows = await prisma.travelPlanImage.findMany({
    where: { planId },
    select: { objectKey: true },
  });
  await Promise.all(
    rows.map(async (row) => {
      try {
        await deletePrivateObject(row.objectKey);
      } catch {
        // ignore missing objects
      }
    }),
  );
}

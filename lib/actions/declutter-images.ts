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

export type DeclutterImageRecord = {
  id: string;
  listingId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sortOrder: number;
  createdAt: string;
  url: string;
};

export type DeclutterImageActionResult = {
  ok: boolean;
  message: string;
  image?: DeclutterImageRecord;
};

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_BYTES = 8 * 1024 * 1024;
const PUBLIC_STATUSES = ["AVAILABLE", "RESERVED", "GONE"] as const;

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  if (session.user.role !== "ADMIN") {
    throw new Error("Forbidden");
  }
}

function revalidateListing(listingId: string) {
  revalidatePath("/admin/declutter");
  revalidatePath("/public/declutter");
  revalidatePath(`/public/declutter/${listingId}`);
}

function safeFileName(name: string) {
  const base = name.trim().replace(/[/\\?%*:|"<>]/g, "_").slice(0, 80);
  return base || "image";
}

function toRecord(
  row: {
    id: string;
    listingId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    sortOrder: number;
    createdAt: Date;
  },
  url: string,
): DeclutterImageRecord {
  return {
    id: row.id,
    listingId: row.listingId,
    fileName: row.fileName,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    url,
  };
}

export async function signDeclutterImageRows(
  rows: Array<{
    id: string;
    listingId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    sortOrder: number;
    createdAt: Date;
    objectKey: string;
  }>,
): Promise<DeclutterImageRecord[]> {
  return Promise.all(
    rows.map(async (row) =>
      toRecord(row, await getPrivateObjectSignedUrl(row.objectKey)),
    ),
  );
}

export async function listDeclutterListingImages(
  listingId: string,
): Promise<DeclutterImageRecord[]> {
  await requireAdmin();
  const trimmed = listingId.trim();
  if (!trimmed) return [];

  const listing = await prisma.declutterListing.findFirst({
    where: { id: trimmed },
    select: { id: true },
  });
  if (!listing) return [];

  const rows = await prisma.declutterListingImage.findMany({
    where: { listingId: trimmed },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return signDeclutterImageRows(rows);
}

/** Public gallery for a visible listing (never HIDDEN). */
export async function listPublicDeclutterListingImages(
  listingId: string,
): Promise<DeclutterImageRecord[]> {
  const trimmed = listingId.trim();
  if (!trimmed) return [];

  const listing = await prisma.declutterListing.findFirst({
    where: { id: trimmed, status: { in: [...PUBLIC_STATUSES] } },
    select: { id: true },
  });
  if (!listing) return [];

  const rows = await prisma.declutterListingImage.findMany({
    where: { listingId: trimmed },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return signDeclutterImageRows(rows);
}

export async function uploadDeclutterListingImage(
  listingId: string,
  formData: FormData,
): Promise<DeclutterImageActionResult> {
  try {
    await requireAdmin();
    const trimmedListingId = listingId.trim();
    if (!trimmedListingId) {
      return { ok: false, message: "Listing not found." };
    }

    const listing = await prisma.declutterListing.findFirst({
      where: { id: trimmedListingId },
      select: { id: true },
    });
    if (!listing) {
      return { ok: false, message: "Listing not found." };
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
      return {
        ok: false,
        message: "Image must be 8 MB or smaller after compression.",
      };
    }

    const imageId = randomUUID().replace(/-/g, "");
    const fileName = safeFileName(file.name || "image");
    const objectKey = buildObjectKey(
      `declutter/${trimmedListingId}/${imageId}-${fileName}`,
    );
    const body = Buffer.from(await file.arrayBuffer());

    await uploadPrivateObject({
      key: objectKey,
      body,
      contentType: file.type,
    });

    const maxSort = await prisma.declutterListingImage.aggregate({
      where: { listingId: trimmedListingId },
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

    const created = await prisma.declutterListingImage.create({
      data: {
        id: imageId,
        listingId: trimmedListingId,
        objectKey,
        fileName,
        contentType: file.type,
        sizeBytes: file.size,
        sortOrder,
      },
    });

    const url = await getPrivateObjectSignedUrl(objectKey);
    revalidateListing(trimmedListingId);
    return {
      ok: true,
      message: "Image uploaded.",
      image: toRecord(created, url),
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to upload image.",
    };
  }
}

export async function deleteDeclutterListingImage(
  imageId: string,
): Promise<DeclutterImageActionResult> {
  try {
    await requireAdmin();
    const row = await prisma.declutterListingImage.findFirst({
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

    await prisma.declutterListingImage.delete({ where: { id: row.id } });
    revalidateListing(row.listingId);
    return { ok: true, message: "Image deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to delete image.",
    };
  }
}

export async function deleteAllDeclutterListingImagesFromStorage(
  listingId: string,
) {
  const rows = await prisma.declutterListingImage.findMany({
    where: { listingId },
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

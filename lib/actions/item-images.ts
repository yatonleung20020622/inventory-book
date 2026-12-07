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

export type ItemImageActionResult = {
  ok: boolean;
  message: string;
  image?: ItemImageRecord;
};

export type ItemImageRecord = {
  id: string;
  itemId: string;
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

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session.user.id;
}

function revalidateItem(itemId: string) {
  revalidatePath("/items");
  revalidatePath(`/items/${itemId}`);
}

function safeFileName(name: string) {
  const base = name.trim().replace(/[/\\?%*:|"<>]/g, "_").slice(0, 80);
  return base || "image";
}

function toRecord(
  row: {
    id: string;
    itemId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    sortOrder: number;
    createdAt: Date;
  },
  url: string,
): ItemImageRecord {
  return {
    id: row.id,
    itemId: row.itemId,
    fileName: row.fileName,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    url,
  };
}

async function requireOwnedItem(itemId: string, userId: string) {
  return prisma.item.findFirst({
    where: { id: itemId, userId },
    select: { id: true },
  });
}

export async function listItemImages(itemId: string): Promise<ItemImageRecord[]> {
  const userId = await requireUserId();
  const trimmed = itemId.trim();
  if (!trimmed) return [];

  const item = await requireOwnedItem(trimmed, userId);
  if (!item) return [];

  const rows = await prisma.itemImage.findMany({
    where: { itemId: trimmed },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return Promise.all(
    rows.map(async (row) =>
      toRecord(row, await getPrivateObjectSignedUrl(row.objectKey)),
    ),
  );
}

export async function uploadItemImage(
  itemId: string,
  formData: FormData,
): Promise<ItemImageActionResult> {
  try {
    const userId = await requireUserId();
    const trimmedItemId = itemId.trim();
    if (!trimmedItemId) {
      return { ok: false, message: "Item not found." };
    }

    const item = await requireOwnedItem(trimmedItemId, userId);
    if (!item) {
      return { ok: false, message: "Item not found." };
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
      return { ok: false, message: "Image must be 8 MB or smaller after compression." };
    }

    const imageId = randomUUID().replace(/-/g, "");
    const fileName = safeFileName(file.name || "image");
    const objectKey = buildObjectKey(
      `items/${trimmedItemId}/${imageId}-${fileName}`,
    );
    const body = Buffer.from(await file.arrayBuffer());

    await uploadPrivateObject({
      key: objectKey,
      body,
      contentType: file.type,
    });

    const maxSort = await prisma.itemImage.aggregate({
      where: { itemId: trimmedItemId },
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

    const created = await prisma.itemImage.create({
      data: {
        id: imageId,
        itemId: trimmedItemId,
        objectKey,
        fileName,
        contentType: file.type,
        sizeBytes: file.size,
        sortOrder,
      },
    });

    const url = await getPrivateObjectSignedUrl(objectKey);
    revalidateItem(trimmedItemId);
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

export async function deleteItemImage(
  imageId: string,
): Promise<ItemImageActionResult> {
  try {
    const userId = await requireUserId();
    const row = await prisma.itemImage.findFirst({
      where: { id: imageId.trim(), item: { userId } },
    });
    if (!row) {
      return { ok: false, message: "Image not found." };
    }

    try {
      await deletePrivateObject(row.objectKey);
    } catch {
      // Still remove DB row if object is already gone.
    }

    await prisma.itemImage.delete({ where: { id: row.id } });
    revalidateItem(row.itemId);
    return { ok: true, message: "Image deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to delete image.",
    };
  }
}

/** Best-effort remove all item objects from e2 before/with item delete. */
export async function deleteAllItemImagesFromStorage(itemId: string) {
  const rows = await prisma.itemImage.findMany({
    where: { itemId },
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

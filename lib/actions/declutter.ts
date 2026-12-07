"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  deleteAllDeclutterListingImagesFromStorage,
  signDeclutterImageRows,
  type DeclutterImageRecord,
} from "@/lib/actions/declutter-images";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { DeclutterStatus } from "@/lib/generated/prisma/enums";

export type DeclutterCategorySummary = {
  id: string;
  name: string;
  color: string;
};

export type DeclutterListingRecord = {
  id: string;
  title: string;
  description: string;
  condition: string;
  price: string;
  locationNote: string;
  contactNote: string;
  forWhom: string;
  status: DeclutterStatus;
  sortOrder: number;
  categoryId: string | null;
  category: DeclutterCategorySummary | null;
  images: DeclutterImageRecord[];
  imageCount: number;
  coverUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DeclutterActionResult = {
  ok: boolean;
  message: string;
  id?: string;
};

const PUBLIC_STATUSES: DeclutterStatus[] = ["AVAILABLE", "RESERVED", "GONE"];

const listingInclude = {
  category: {
    select: { id: true, name: true, color: true },
  },
  images: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      listingId: true,
      objectKey: true,
      fileName: true,
      contentType: true,
      sizeBytes: true,
      sortOrder: true,
      createdAt: true,
    },
  },
} satisfies Prisma.DeclutterListingInclude;

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  if (session.user.role !== "ADMIN") {
    throw new Error("Forbidden");
  }
  return session.user;
}

function revalidateDeclutter(id?: string) {
  revalidatePath("/public/declutter");
  revalidatePath("/admin/declutter");
  if (id) {
    revalidatePath(`/public/declutter/${id}`);
  }
}

async function toListingRecord(row: {
  id: string;
  title: string;
  description: string;
  condition: string;
  price: string;
  locationNote: string;
  contactNote: string;
  forWhom: string;
  status: DeclutterStatus;
  sortOrder: number;
  categoryId: string | null;
  createdAt: Date;
  updatedAt: Date;
  category: DeclutterCategorySummary | null;
  images: Array<{
    id: string;
    listingId: string;
    objectKey: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    sortOrder: number;
    createdAt: Date;
  }>;
}): Promise<DeclutterListingRecord> {
  const images = await signDeclutterImageRows(row.images);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    condition: row.condition,
    price: row.price,
    locationNote: row.locationNote,
    contactNote: row.contactNote,
    forWhom: row.forWhom,
    status: row.status,
    sortOrder: row.sortOrder,
    categoryId: row.categoryId,
    category: row.category,
    images,
    imageCount: images.length,
    coverUrl: images[0]?.url ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function resolveOwnedCategoryId(
  userId: string,
  categoryId: string | null | undefined,
): Promise<string | null> {
  const trimmed = (categoryId ?? "").trim();
  if (!trimmed) return null;
  const category = await prisma.category.findFirst({
    where: { id: trimmed, userId },
    select: { id: true },
  });
  if (!category) {
    throw new Error("Invalid category.");
  }
  return category.id;
}

function parseStatus(value: string | undefined): DeclutterStatus | null {
  if (
    value === "AVAILABLE" ||
    value === "RESERVED" ||
    value === "GONE" ||
    value === "HIDDEN"
  ) {
    return value;
  }
  return null;
}

/** Public: visible listings only (never HIDDEN). */
export async function listPublicDeclutterListings(): Promise<
  DeclutterListingRecord[]
> {
  const rows = await prisma.declutterListing.findMany({
    where: { status: { in: PUBLIC_STATUSES } },
    include: listingInclude,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });
  const listings = await Promise.all(rows.map(toListingRecord));
  return listings.map((listing) => ({ ...listing, forWhom: "" }));
}

/** Public: single listing; null if missing or HIDDEN. */
export async function getPublicDeclutterListing(
  id: string,
): Promise<DeclutterListingRecord | null> {
  const trimmed = id.trim();
  if (!trimmed) return null;
  const row = await prisma.declutterListing.findFirst({
    where: { id: trimmed, status: { in: PUBLIC_STATUSES } },
    include: listingInclude,
  });
  if (!row) return null;
  const listing = await toListingRecord(row);
  return { ...listing, forWhom: "" };
}

/** Admin: all listings including HIDDEN. */
export async function listDeclutterListings(): Promise<DeclutterListingRecord[]> {
  await requireAdmin();
  const rows = await prisma.declutterListing.findMany({
    include: listingInclude,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });
  return Promise.all(rows.map(toListingRecord));
}

export async function upsertDeclutterListing(input: {
  id?: string;
  title: string;
  description: string;
  condition: string;
  price: string;
  locationNote: string;
  contactNote: string;
  forWhom?: string;
  status: string;
  sortOrder: number;
  categoryId?: string | null;
}): Promise<DeclutterActionResult> {
  try {
    const admin = await requireAdmin();
    const title = input.title.trim();
    if (!title) {
      return { ok: false, message: "Title is required." };
    }
    const status = parseStatus(input.status);
    if (!status) {
      return { ok: false, message: "Invalid status." };
    }

    let categoryId: string | null;
    try {
      categoryId = await resolveOwnedCategoryId(admin.id, input.categoryId);
    } catch {
      return { ok: false, message: "Invalid category." };
    }

    const data = {
      title,
      description: input.description.trim(),
      condition: input.condition.trim(),
      price: input.price.trim(),
      locationNote: input.locationNote.trim(),
      contactNote: input.contactNote.trim(),
      forWhom:
        status === "RESERVED" || status === "GONE"
          ? (input.forWhom ?? "").trim()
          : "",
      status,
      sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
      categoryId,
    };

    if (input.id) {
      const existing = await prisma.declutterListing.findFirst({
        where: { id: input.id },
        select: { id: true },
      });
      if (!existing) {
        return { ok: false, message: "Listing not found." };
      }
      await prisma.declutterListing.update({
        where: { id: input.id },
        data,
      });
      revalidateDeclutter(input.id);
      return { ok: true, message: "Listing updated.", id: input.id };
    }

    const created = await prisma.declutterListing.create({ data });
    revalidateDeclutter(created.id);
    return { ok: true, message: "Listing added.", id: created.id };
  } catch {
    return { ok: false, message: "Failed to save listing." };
  }
}

export async function deleteDeclutterListing(
  id: string,
): Promise<DeclutterActionResult> {
  try {
    await requireAdmin();
    const existing = await prisma.declutterListing.findFirst({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, message: "Listing not found." };
    }
    await deleteAllDeclutterListingImagesFromStorage(id);
    await prisma.declutterListing.delete({ where: { id } });
    revalidateDeclutter(id);
    return { ok: true, message: "Listing deleted." };
  } catch {
    return { ok: false, message: "Failed to delete listing." };
  }
}

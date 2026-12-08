"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type CategoryRecord = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
};

export type CategoryActionResult = {
  ok: boolean;
  message: string;
};

type CategoryRow = {
  id: string;
  name: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
};

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function normalizeColor(value: string | undefined) {
  const color = (value ?? "").trim();
  if (!color) {
    return "";
  }
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) {
    return null;
  }
  return color.toUpperCase();
}

function toCategoryRecord(category: CategoryRow): CategoryRecord {
  return {
    id: category.id,
    name: category.name,
    color: category.color,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export async function listCategories(): Promise<CategoryRecord[]> {
  await requireLogin();
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
  });
  return categories.map(toCategoryRecord);
}

export async function createCategory(input: {
  name: string;
  color?: string;
}): Promise<CategoryActionResult> {
  try {
    await requireLogin();
    const name = input.name.trim();
    const color = normalizeColor(input.color);

    if (!name) {
      return { ok: false, message: "Category name is required." };
    }
    if (color === null) {
      return { ok: false, message: "Color must be a hex value like #1677FF." };
    }

    await prisma.category.create({
      data: {
        name,
        color,
      },
    });

    revalidatePath("/categories");
    revalidatePath("/items");
    return { ok: true, message: "Category created." };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { ok: false, message: "A category with that name already exists." };
    }
    return { ok: false, message: "Failed to create category." };
  }
}

export async function updateCategory(input: {
  id: string;
  name: string;
  color: string;
}): Promise<CategoryActionResult> {
  try {
    await requireLogin();
    const name = input.name.trim();
    const color = normalizeColor(input.color);

    if (!name) {
      return { ok: false, message: "Category name is required." };
    }
    if (color === null) {
      return { ok: false, message: "Color must be a hex value like #1677FF." };
    }

    const existing = await prisma.category.findUnique({
      where: { id: input.id },
      select: { id: true },
    });

    if (!existing) {
      return { ok: false, message: "Category not found." };
    }

    await prisma.category.update({
      where: { id: input.id },
      data: { name, color },
    });

    revalidatePath("/categories");
    revalidatePath("/items");
    return { ok: true, message: "Category updated." };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { ok: false, message: "A category with that name already exists." };
    }
    return { ok: false, message: "Failed to update category." };
  }
}

export async function deleteCategory(id: string): Promise<CategoryActionResult> {
  try {
    await requireLogin();
    const existing = await prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return { ok: false, message: "Category not found." };
    }

    await prisma.category.delete({ where: { id } });

    revalidatePath("/categories");
    revalidatePath("/items");
    return { ok: true, message: "Category deleted." };
  } catch {
    return { ok: false, message: "Failed to delete category." };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type ItemRelationRecord = {
  id: string;
  type: string;
  direction: "from" | "to";
  otherItemId: string;
  otherItemName: string;
  otherItemBrand: string;
  createdAt: string;
};

export type ItemRelationActionResult = {
  ok: boolean;
  message: string;
};

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function revalidateItemPaths(itemIds: string[]) {
  revalidatePath("/items");
  for (const id of itemIds) {
    revalidatePath(`/items/${id}`);
  }
}

export async function listItemRelations(
  itemId: string,
): Promise<ItemRelationRecord[]> {
  await requireLogin();

  const item = await prisma.item.findUnique({
    where: { id: itemId },
    select: { id: true },
  });
  if (!item) {
    return [];
  }

  const [outgoing, incoming] = await Promise.all([
    prisma.itemRelation.findMany({
      where: { fromItemId: itemId },
      include: {
        toItem: { select: { id: true, name: true, brand: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.itemRelation.findMany({
      where: { toItemId: itemId },
      include: {
        fromItem: { select: { id: true, name: true, brand: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return [
    ...outgoing.map((relation) => ({
      id: relation.id,
      type: relation.type,
      direction: "from" as const,
      otherItemId: relation.toItem.id,
      otherItemName: relation.toItem.name,
      otherItemBrand: relation.toItem.brand,
      createdAt: relation.createdAt.toISOString(),
    })),
    ...incoming.map((relation) => ({
      id: relation.id,
      type: relation.type,
      direction: "to" as const,
      otherItemId: relation.fromItem.id,
      otherItemName: relation.fromItem.name,
      otherItemBrand: relation.fromItem.brand,
      createdAt: relation.createdAt.toISOString(),
    })),
  ];
}

export async function createItemRelation(input: {
  fromItemId: string;
  toItemId: string;
  type: string;
}): Promise<ItemRelationActionResult> {
  try {
    await requireLogin();
    const type = input.type.trim();

    if (!type) {
      return { ok: false, message: "Relation type is required." };
    }
    if (type.length > 80) {
      return { ok: false, message: "Relation type must be 80 characters or less." };
    }
    if (input.fromItemId === input.toItemId) {
      return { ok: false, message: "An item cannot relate to itself." };
    }

    const [fromItem, toItem] = await Promise.all([
      prisma.item.findUnique({
        where: { id: input.fromItemId },
        select: { id: true },
      }),
      prisma.item.findUnique({
        where: { id: input.toItemId },
        select: { id: true },
      }),
    ]);

    if (!fromItem || !toItem) {
      return { ok: false, message: "Item not found." };
    }

    const existing = await prisma.itemRelation.findUnique({
      where: {
        fromItemId_toItemId_type: {
          fromItemId: fromItem.id,
          toItemId: toItem.id,
          type,
        },
      },
      select: { id: true },
    });
    if (existing) {
      return { ok: false, message: "This relation already exists." };
    }

    await prisma.itemRelation.create({
      data: {
        fromItemId: fromItem.id,
        toItemId: toItem.id,
        type,
      },
    });

    revalidateItemPaths([fromItem.id, toItem.id]);
    return { ok: true, message: "Relation added." };
  } catch {
    return { ok: false, message: "Failed to add relation." };
  }
}

export async function deleteItemRelation(
  id: string,
): Promise<ItemRelationActionResult> {
  try {
    await requireLogin();
    const relation = await prisma.itemRelation.findUnique({
      where: { id },
      select: { id: true, fromItemId: true, toItemId: true },
    });

    if (!relation) {
      return { ok: false, message: "Relation not found." };
    }

    await prisma.itemRelation.delete({ where: { id: relation.id } });
    revalidateItemPaths([relation.fromItemId, relation.toItemId]);
    return { ok: true, message: "Relation removed." };
  } catch {
    return { ok: false, message: "Failed to remove relation." };
  }
}

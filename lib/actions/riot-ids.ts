"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  PLATFORM_REGION_OPTIONS,
  ROUTING_REGION_OPTIONS,
  parseRiotIdInput,
} from "@/lib/riot/regions";

export type RiotIdRecord = {
  id: string;
  gameName: string;
  tagLine: string;
  riotId: string;
  routingRegion: string;
  platformRegion: string;
  note: string;
  puuid: string;
  createdAt: string;
  updatedAt: string;
};

export type RiotIdActionResult = {
  ok: boolean;
  message: string;
  id?: string;
};

const ROUTING_SET = new Set(
  ROUTING_REGION_OPTIONS.map((option) => option.value),
);
const PLATFORM_SET = new Set(
  PLATFORM_REGION_OPTIONS.map((option) => option.value),
);

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function revalidateLol(id?: string) {
  revalidatePath("/lol");
  if (id) {
    revalidatePath(`/lol/${id}`);
  }
}

function toRecord(row: {
  id: string;
  gameName: string;
  tagLine: string;
  routingRegion: string;
  platformRegion: string;
  note: string;
  puuid: string;
  createdAt: Date;
  updatedAt: Date;
}): RiotIdRecord {
  return {
    id: row.id,
    gameName: row.gameName,
    tagLine: row.tagLine,
    riotId: `${row.gameName}#${row.tagLine}`,
    routingRegion: row.routingRegion,
    platformRegion: row.platformRegion,
    note: row.note,
    puuid: row.puuid,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function normalizeRegion(
  value: string | undefined,
  allowed: Set<string>,
  fallback: string,
) {
  const next = (value ?? fallback).trim().toLowerCase() || fallback;
  if (!allowed.has(next)) {
    return null;
  }
  return next;
}

export async function listRiotIds(): Promise<RiotIdRecord[]> {
  await requireLogin();
  const rows = await prisma.riotId.findMany({
    orderBy: [{ gameName: "asc" }, { tagLine: "asc" }],
  });
  return rows.map(toRecord);
}

export async function getRiotId(id: string): Promise<RiotIdRecord | null> {
  await requireLogin();
  const row = await prisma.riotId.findUnique({ where: { id } });
  return row ? toRecord(row) : null;
}

export async function upsertRiotId(input: {
  id?: string;
  riotId: string;
  routingRegion?: string;
  platformRegion?: string;
  note?: string;
}): Promise<RiotIdActionResult> {
  try {
    await requireLogin();
    const parsed = parseRiotIdInput(input.riotId);
    if (!parsed) {
      return {
        ok: false,
        message: "Enter a Riot ID like GameName#TAG.",
      };
    }

    const routingRegion = normalizeRegion(
      input.routingRegion,
      ROUTING_SET,
      "asia",
    );
    const platformRegion = normalizeRegion(
      input.platformRegion,
      PLATFORM_SET,
      "tw2",
    );
    if (!routingRegion || !platformRegion) {
      return { ok: false, message: "Invalid region selection." };
    }

    const note = (input.note ?? "").trim();
    const data = {
      gameName: parsed.gameName,
      tagLine: parsed.tagLine,
      routingRegion,
      platformRegion,
      note,
    };

    if (input.id) {
      const existing = await prisma.riotId.findUnique({
        where: { id: input.id },
        select: { id: true },
      });
      if (!existing) {
        return { ok: false, message: "Riot ID not found." };
      }

      try {
        const updated = await prisma.riotId.update({
          where: { id: input.id },
          data: {
            ...data,
            puuid: "",
          },
        });
        revalidateLol(updated.id);
        return { ok: true, message: "Riot ID updated.", id: updated.id };
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          error.code === "P2002"
        ) {
          return {
            ok: false,
            message: "That Riot ID already exists for this routing region.",
          };
        }
        throw error;
      }
    }

    try {
      const created = await prisma.riotId.create({ data });
      revalidateLol(created.id);
      return { ok: true, message: "Riot ID added.", id: created.id };
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      ) {
        return {
          ok: false,
          message: "That Riot ID already exists for this routing region.",
        };
      }
      throw error;
    }
  } catch {
    return { ok: false, message: "Failed to save Riot ID." };
  }
}

export async function deleteRiotId(id: string): Promise<RiotIdActionResult> {
  try {
    await requireLogin();
    const existing = await prisma.riotId.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, message: "Riot ID not found." };
    }
    await prisma.riotId.delete({ where: { id } });
    revalidateLol(id);
    return { ok: true, message: "Riot ID deleted." };
  } catch {
    return { ok: false, message: "Failed to delete Riot ID." };
  }
}

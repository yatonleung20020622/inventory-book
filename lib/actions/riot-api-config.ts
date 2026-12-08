"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type RiotApiConfigRecord = {
  hasKey: boolean;
  maskedKey: string;
  rawKey: string;
  updatedAt: string | null;
};

export type RiotApiConfigActionResult = {
  ok: boolean;
  message: string;
};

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

function maskKey(apiKey: string) {
  const trimmed = apiKey.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export async function getRiotApiConfig(): Promise<RiotApiConfigRecord> {
  await requireAdmin();
  const row = await prisma.riotApiConfig.findUnique({
    where: { id: "default" },
    select: { apiKey: true, updatedAt: true },
  });
  const apiKey = row?.apiKey ?? "";
  return {
    hasKey: Boolean(apiKey.trim()),
    maskedKey: maskKey(apiKey),
    rawKey: apiKey,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
  };
}

/** Non-admin safe probe: whether a key exists (no secret returned). */
export async function hasRiotApiKeyConfigured(): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  const row = await prisma.riotApiConfig.findUnique({
    where: { id: "default" },
    select: { apiKey: true },
  });
  return Boolean((row?.apiKey ?? "").trim());
}

export async function upsertRiotApiKey(input: {
  apiKey: string;
}): Promise<RiotApiConfigActionResult> {
  try {
    await requireAdmin();
    const apiKey = input.apiKey.trim();
    await prisma.riotApiConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        apiKey,
      },
      update: {
        apiKey,
      },
    });
    revalidatePath("/lol");
    return {
      ok: true,
      message: apiKey
        ? "Riot API key saved."
        : "Riot API key cleared.",
    };
  } catch {
    return { ok: false, message: "Failed to save Riot API key." };
  }
}

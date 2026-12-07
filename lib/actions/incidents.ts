"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  daysUntilOccursOn,
  formatIncidentDate,
  formatIncidentDateDetail,
  formatWeeksAndDays,
  normalizeIncidentDateInput,
  splitWeeksAndDays,
  type IncidentDatePrecision,
} from "@/lib/incident-date";
import { prisma } from "@/lib/prisma";

export type IncidentActionResult = {
  ok: boolean;
  message: string;
  id?: string;
};

export type IncidentRecord = {
  id: string;
  title: string;
  description: string;
  precision: IncidentDatePrecision;
  year: number;
  month: number | null;
  day: number | null;
  occursOn: string;
  dateLabel: string;
  dateSummary: string;
  dateDetail: string;
  precisionLabel: string;
  daysLeft: number;
  weeksLeft: number;
  daysRemainder: number;
  weeksDaysLabel: string;
  createdAt: string;
  updatedAt: string;
};

function revalidateIncidents() {
  revalidatePath("/incidents");
  revalidatePath("/incidents/board");
}

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function toRecord(row: {
  id: string;
  title: string;
  description: string;
  precision: IncidentDatePrecision;
  year: number;
  month: number | null;
  day: number | null;
  occursOn: string;
  createdAt: Date;
  updatedAt: Date;
}): IncidentRecord {
  const daysLeft = daysUntilOccursOn(row.occursOn);
  const parts = splitWeeksAndDays(daysLeft);
  const dateDetail = formatIncidentDateDetail(row);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    precision: row.precision,
    year: row.year,
    month: row.month,
    day: row.day,
    occursOn: row.occursOn,
    dateLabel: formatIncidentDate(row),
    dateSummary: dateDetail.summary,
    dateDetail: dateDetail.detail,
    precisionLabel: dateDetail.precisionLabel,
    daysLeft,
    weeksLeft: parts.weeks,
    daysRemainder: parts.days,
    weeksDaysLabel: formatWeeksAndDays(daysLeft),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listIncidents(): Promise<IncidentRecord[]> {
  await requireLogin();
  const rows = await prisma.incident.findMany({
    orderBy: [{ occursOn: "asc" }, { createdAt: "desc" }],
  });
  return rows.map(toRecord);
}

export async function listUpcomingIncidents(): Promise<IncidentRecord[]> {
  await requireLogin();
  const rows = await prisma.incident.findMany({
    orderBy: [{ occursOn: "asc" }, { createdAt: "desc" }],
  });
  return rows
    .map(toRecord)
    .filter((row) => row.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.occursOn.localeCompare(b.occursOn));
}

export async function upsertIncident(input: {
  id?: string;
  title: string;
  description?: string;
  precision: string;
  year: number;
  month?: number | null;
  day?: number | null;
}): Promise<IncidentActionResult> {
  try {
    await requireLogin();
    const title = input.title.trim();
    if (!title) {
      return { ok: false, message: "Title is required." };
    }

    const date = normalizeIncidentDateInput({
      precision: input.precision,
      year: input.year,
      month: input.month,
      day: input.day,
    });

    const data = {
      title,
      description: (input.description ?? "").trim(),
      precision: date.precision,
      year: date.year,
      month: date.month ?? null,
      day: date.day ?? null,
      occursOn: date.occursOn,
    };

    if (input.id) {
      const existing = await prisma.incident.findFirst({
        where: { id: input.id },
        select: { id: true },
      });
      if (!existing) {
        return { ok: false, message: "Incident not found." };
      }
      await prisma.incident.update({ where: { id: input.id }, data });
      revalidateIncidents();
      return { ok: true, message: "Incident updated.", id: input.id };
    }

    const created = await prisma.incident.create({ data });
    revalidateIncidents();
    return { ok: true, message: "Incident created.", id: created.id };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to save incident.",
    };
  }
}

export async function deleteIncident(id: string): Promise<IncidentActionResult> {
  try {
    await requireLogin();
    const existing = await prisma.incident.findFirst({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, message: "Incident not found." };
    }
    await prisma.incident.delete({ where: { id } });
    revalidateIncidents();
    return { ok: true, message: "Incident deleted." };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to delete incident.",
    };
  }
}

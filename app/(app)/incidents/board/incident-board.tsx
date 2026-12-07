"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PageCardless } from "@/components/page-above-card";
import type { IncidentRecord } from "@/lib/actions/incidents";

function urgencyClass(rank: number) {
  if (rank === 1) return "incident-board__urgency--soon";
  if (rank === 2 || rank === 3) return "incident-board__urgency--near";
  return "incident-board__urgency--later";
}

function IncidentRow({
  incident,
  rank,
  featured = false,
}: {
  incident: IncidentRecord;
  rank: number;
  featured?: boolean;
}) {
  return (
    <article
      className={
        featured
          ? `incident-row incident-row--featured ${urgencyClass(rank)}`
          : `incident-row ${urgencyClass(rank)}`
      }
    >
      <div className="incident-row__rank" aria-hidden>
        {rank}
      </div>
      <div className="incident-row__countdown">
        <div className="incident-row__days">{incident.daysLeft}</div>
        <div className="incident-row__days-meta">
          <span>{incident.daysLeft === 1 ? "day left" : "days left"}</span>
          <strong>{incident.weeksDaysLabel}</strong>
        </div>
      </div>
      <div className="incident-row__content">
        <div className="incident-row__meta">
          <span className="incident-row__precision">{incident.precisionLabel}</span>
          <span className="incident-row__summary">{incident.dateSummary}</span>
        </div>
        <h2 className="incident-row__title">{incident.title}</h2>
        <p className="incident-row__detail">{incident.dateDetail}</p>
        {incident.description ? (
          <p className="incident-row__desc">{incident.description}</p>
        ) : null}
      </div>
    </article>
  );
}

export function IncidentBoard({ incidents }: { incidents: IncidentRecord[] }) {
  const sorted = useMemo(
    () =>
      [...incidents].sort(
        (a, b) =>
          a.daysLeft - b.daysLeft || a.occursOn.localeCompare(b.occursOn),
      ),
    [incidents],
  );
  const [featured, ...rest] = sorted;

  return (
    <>
      <PageCardless />
      <div className="incident-board">
        <header className="incident-board__header">
          <div>
            <p className="incident-board__eyebrow">Closest first</p>
            <h1 className="incident-board__title">Incident board</h1>
            <p className="incident-board__lede">
              Countdown to each upcoming incident. Partial dates show the exact
              day the timer starts from.
            </p>
          </div>
          <Link href="/incidents" className="incident-board__manage">
            Manage
          </Link>
        </header>

        {sorted.length === 0 ? (
          <div className="incident-board__empty">
            <p>No upcoming incidents.</p>
            <Link href="/incidents">Add a future incident</Link>
          </div>
        ) : (
          <div className="incident-board__list">
            {featured ? (
              <IncidentRow incident={featured} rank={1} featured />
            ) : null}
            {rest.map((incident, index) => (
              <IncidentRow
                key={incident.id}
                incident={incident}
                rank={index + 2}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

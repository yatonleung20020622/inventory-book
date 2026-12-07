import type { ReactNode } from "react";

export function StorageStatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div
      style={{
        padding: 20,
        borderRadius: 8,
        background: "var(--page-bg)",
        border: "1px solid var(--border-color)",
        minWidth: 200,
        flex: "1 1 200px",
        maxWidth: 320,
      }}
    >
      <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 8 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
        {value}
      </div>
      {hint ? (
        <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 8 }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export function StorageUsageBar({ usedPercent }: { usedPercent: number }) {
  return (
    <div
      style={{
        height: 10,
        borderRadius: 999,
        background: "var(--border-color)",
        overflow: "hidden",
        marginBottom: 16,
      }}
      aria-hidden
    >
      <div
        style={{
          width: `${usedPercent}%`,
          height: "100%",
          background:
            usedPercent >= 90
              ? "#cf1322"
              : usedPercent >= 70
                ? "#d48806"
                : "#1677ff",
        }}
      />
    </div>
  );
}

export function StorageSection({
  title,
  description,
  meta,
  children,
}: {
  title: string;
  description: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        padding: 20,
        borderRadius: 8,
        border: "1px solid var(--border-color)",
        background: "var(--card-bg)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h2>
          <p style={{ margin: "6px 0 0", color: "var(--muted)", fontSize: 13 }}>
            {description}
          </p>
        </div>
        {meta ? (
          <span style={{ color: "var(--muted)", fontSize: 13 }}>{meta}</span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

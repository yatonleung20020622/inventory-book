import Link from "next/link";

export default function LolNotFound() {
  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Riot ID not found</h1>
      <p style={{ color: "var(--muted)" }}>
        That record may have been deleted.
      </p>
      <Link href="/lol">Back to LoL</Link>
    </div>
  );
}

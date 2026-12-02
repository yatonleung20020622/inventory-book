import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { auth, signOut } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { PageSkeleton } from "@/components/page-skeleton";
import { prisma } from "@/lib/prisma";

/** Auth + DB shell cannot paint instantly; exempt from instant-nav validation. */
export const instant = false;

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  await connection();
  const session = await auth();
  // Instant/prefetch validation often has no cookies. Never redirect() here —
  // middleware already gates unauthenticated access to app routes.
  if (!session?.user?.id) {
    return <PageSkeleton label="Loading workspace" variant="shell" />;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, username: true, role: true },
  });

  if (!user) {
    return <PageSkeleton label="Loading workspace" variant="shell" />;
  }

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <AppShell
      email={user.email}
      username={user.username}
      role={user.role}
      signOutAction={signOutAction}
    >
      {children}
    </AppShell>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<PageSkeleton label="Loading workspace" variant="shell" />}
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../lib/generated/prisma/client";
import { matchRoutingRegionForPlatform } from "../lib/riot/regions";

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST ?? "127.0.0.1",
  port: Number(process.env.DATABASE_PORT ?? 3306),
  user: process.env.DATABASE_USER ?? "root",
  password: process.env.DATABASE_PASSWORD ?? "",
  database: process.env.DATABASE_NAME ?? "inventory_book",
  connectionLimit: 2,
});

const prisma = new PrismaClient({ adapter });

const ROUTING_HOSTS: Record<string, string> = {
  americas: "americas.api.riotgames.com",
  europe: "europe.api.riotgames.com",
  asia: "asia.api.riotgames.com",
  sea: "sea.api.riotgames.com",
};

async function main() {
  const config = await prisma.riotApiConfig.findUnique({
    where: { id: "default" },
    select: { apiKey: true, updatedAt: true },
  });
  const apiKey = (config?.apiKey ?? "").trim();
  console.log(
    "DB key: has=%s length=%d prefix=%s updated=%s",
    Boolean(apiKey),
    apiKey.length,
    apiKey ? `${apiKey.slice(0, 5)}…` : "(none)",
    config?.updatedAt?.toISOString() ?? "n/a",
  );
  if (!apiKey) return;

  const ids = await prisma.riotId.findMany({ orderBy: { createdAt: "asc" } });
  console.log("Riot IDs: %d", ids.length);

  for (const row of ids) {
    const accountHost = ROUTING_HOSTS[row.routingRegion];
    const matchRegion = matchRoutingRegionForPlatform(row.platformRegion);
    const matchHost = ROUTING_HOSTS[matchRegion];
    console.log(
      "\n-- %s#%s accountRouting=%s platform=%s matchRouting=%s",
      row.gameName,
      row.tagLine,
      row.routingRegion,
      row.platformRegion,
      matchRegion,
    );
    if (!accountHost || !matchHost) continue;

    const accountRes = await fetch(
      `https://${accountHost}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(row.gameName)}/${encodeURIComponent(row.tagLine)}`,
      { headers: { "X-Riot-Token": apiKey, Accept: "application/json" } },
    );
    const accountBody = await accountRes.text();
    console.log("  account status=%d", accountRes.status);
    if (!accountRes.ok) {
      console.log("  account body=%s", accountBody.slice(0, 180));
      continue;
    }

    const account = JSON.parse(accountBody) as { puuid: string };
    const platformHost = `${row.platformRegion}.api.riotgames.com`;

    const summonerRes = await fetch(
      `https://${platformHost}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(account.puuid)}`,
      { headers: { "X-Riot-Token": apiKey, Accept: "application/json" } },
    );
    console.log("  summoner status=%d", summonerRes.status);

    const leagueRes = await fetch(
      `https://${platformHost}/lol/league/v4/entries/by-puuid/${encodeURIComponent(account.puuid)}`,
      { headers: { "X-Riot-Token": apiKey, Accept: "application/json" } },
    );
    console.log(
      "  league status=%d body=%s",
      leagueRes.status,
      (await leagueRes.text()).slice(0, 160),
    );

    const matchRes = await fetch(
      `https://${matchHost}/lol/match/v5/matches/by-puuid/${encodeURIComponent(account.puuid)}/ids?start=0&count=2`,
      { headers: { "X-Riot-Token": apiKey, Accept: "application/json" } },
    );
    console.log(
      "  matches status=%d body=%s",
      matchRes.status,
      (await matchRes.text()).slice(0, 160),
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

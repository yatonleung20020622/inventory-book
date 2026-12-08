"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  RiotApiError,
  fetchAccountByRiotId,
  fetchChampionMasteries,
  fetchLeagueEntriesByPuuid,
  fetchRecentMatchSummaries,
  fetchSummonerByPuuid,
  type RiotChampionMastery,
  type RiotLeagueEntry,
  type RiotMatchSummary,
} from "@/lib/riot/client";
import { fetchChampionIdNameMap, profileIconUrl } from "@/lib/riot/ddragon";
import { formatQueue } from "@/lib/riot/queues";

export type RiotChampionStat = {
  championName: string;
  games: number;
  wins: number;
  winRate: number;
  avgKda: number;
  avgDamage: number;
  avgCs: number;
};

export type RiotBucketStat = {
  key: string;
  label: string;
  games: number;
  wins: number;
  winRate: number;
};

export type RiotMatchSummaryStats = {
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKda: number;
  avgDamage: number;
  avgDamageTaken: number;
  avgCs: number;
  avgCsPerMin: number;
  avgVision: number;
  avgKillParticipation: number;
  firstBloods: number;
  multiKills: number;
  pentas: number;
};

export type RiotStatsResult = {
  ok: boolean;
  message: string;
  riotId?: string;
  gameName?: string;
  tagLine?: string;
  routingRegion?: string;
  platformRegion?: string;
  puuid?: string;
  summonerLevel?: number;
  profileIconId?: number;
  profileIconUrl?: string;
  leagues?: RiotLeagueEntry[];
  matches?: RiotMatchSummary[];
  summary?: RiotMatchSummaryStats;
  champions?: RiotChampionStat[];
  roles?: RiotBucketStat[];
  queues?: RiotBucketStat[];
  masteries?: RiotChampionMastery[];
};

async function requireLogin() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
}

function avg(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function bucketize(
  matches: RiotMatchSummary[],
  keyFn: (match: RiotMatchSummary) => string,
  labelFn: (key: string) => string,
): RiotBucketStat[] {
  const map = new Map<string, { games: number; wins: number }>();
  for (const match of matches) {
    const key = keyFn(match) || "UNKNOWN";
    const current = map.get(key) ?? { games: 0, wins: 0 };
    current.games += 1;
    if (match.win) current.wins += 1;
    map.set(key, current);
  }
  return Array.from(map.entries())
    .map(([key, value]) => ({
      key,
      label: labelFn(key),
      games: value.games,
      wins: value.wins,
      winRate: Number(((value.wins / value.games) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}

export async function getRiotIdStats(
  riotIdRecordId: string,
): Promise<RiotStatsResult> {
  try {
    await requireLogin();
    const row = await prisma.riotId.findUnique({
      where: { id: riotIdRecordId },
    });
    if (!row) {
      return { ok: false, message: "Riot ID not found." };
    }

    const account = await fetchAccountByRiotId({
      gameName: row.gameName,
      tagLine: row.tagLine,
      routingRegion: row.routingRegion,
    });

    if (account.puuid && account.puuid !== row.puuid) {
      await prisma.riotId.update({
        where: { id: row.id },
        data: { puuid: account.puuid },
      });
    }

    const summoner = await fetchSummonerByPuuid({
      puuid: account.puuid,
      platformRegion: row.platformRegion,
    });

    const championNamesById = await fetchChampionIdNameMap();

    const [leagues, matches, masteries] = await Promise.all([
      fetchLeagueEntriesByPuuid({
        puuid: account.puuid,
        platformRegion: row.platformRegion,
      }),
      fetchRecentMatchSummaries({
        puuid: account.puuid,
        routingRegion: row.routingRegion,
        platformRegion: row.platformRegion,
        count: 20,
      }),
      fetchChampionMasteries({
        puuid: account.puuid,
        platformRegion: row.platformRegion,
        championNamesById,
        limit: 12,
      }),
    ]);

    const wins = matches.filter((match) => match.win).length;
    const losses = matches.length - wins;

    const championCounts = new Map<
      string,
      {
        championName: string;
        games: number;
        wins: number;
        kdaTotal: number;
        damageTotal: number;
        csTotal: number;
      }
    >();
    for (const match of matches) {
      const current = championCounts.get(match.championName) ?? {
        championName: match.championName,
        games: 0,
        wins: 0,
        kdaTotal: 0,
        damageTotal: 0,
        csTotal: 0,
      };
      current.games += 1;
      if (match.win) current.wins += 1;
      current.kdaTotal += match.kda;
      current.damageTotal += match.damageToChampions;
      current.csTotal += match.cs;
      championCounts.set(match.championName, current);
    }
    const champions = Array.from(championCounts.values())
      .map((entry) => ({
        championName: entry.championName,
        games: entry.games,
        wins: entry.wins,
        winRate: Number(((entry.wins / entry.games) * 100).toFixed(1)),
        avgKda: Number((entry.kdaTotal / entry.games).toFixed(2)),
        avgDamage: Math.round(entry.damageTotal / entry.games),
        avgCs: Math.round(entry.csTotal / entry.games),
      }))
      .sort((a, b) => b.games - a.games || b.winRate - a.winRate);

    return {
      ok: true,
      message: "OK",
      riotId: `${row.gameName}#${row.tagLine}`,
      gameName: row.gameName,
      tagLine: row.tagLine,
      routingRegion: row.routingRegion,
      platformRegion: row.platformRegion,
      puuid: account.puuid,
      summonerLevel: summoner.summonerLevel,
      profileIconId: summoner.profileIconId,
      profileIconUrl: profileIconUrl(summoner.profileIconId),
      leagues,
      matches,
      summary: {
        games: matches.length,
        wins,
        losses,
        winRate:
          matches.length === 0
            ? 0
            : Number(((wins / matches.length) * 100).toFixed(1)),
        avgKda: Number(avg(matches.map((m) => m.kda)).toFixed(2)),
        avgDamage: Math.round(avg(matches.map((m) => m.damageToChampions))),
        avgDamageTaken: Math.round(avg(matches.map((m) => m.damageTaken))),
        avgCs: Math.round(avg(matches.map((m) => m.cs))),
        avgCsPerMin: Number(avg(matches.map((m) => m.csPerMin)).toFixed(1)),
        avgVision: Number(avg(matches.map((m) => m.visionScore)).toFixed(1)),
        avgKillParticipation: Number(
          avg(matches.map((m) => m.killParticipation)).toFixed(1),
        ),
        firstBloods: matches.filter((m) => m.firstBloodKill).length,
        multiKills: matches.reduce(
          (sum, m) =>
            sum + m.doubleKills + m.tripleKills + m.quadraKills + m.pentaKills,
          0,
        ),
        pentas: matches.reduce((sum, m) => sum + m.pentaKills, 0),
      },
      champions,
      roles: bucketize(
        matches,
        (match) => match.teamPosition || "UNKNOWN",
        (key) => key,
      ),
      queues: bucketize(
        matches,
        (match) => String(match.queueId),
        (key) => formatQueue(Number(key)),
      ),
      masteries,
    };
  } catch (error) {
    if (error instanceof RiotApiError) {
      return { ok: false, message: error.message };
    }
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Failed to load Riot stats.",
    };
  }
}

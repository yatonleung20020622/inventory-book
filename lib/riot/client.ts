import "server-only";

import { prisma } from "@/lib/prisma";
import {
  ROUTING_HOSTS,
  matchRoutingRegionForPlatform,
} from "@/lib/riot/regions";

export class RiotApiError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "RiotApiError";
    this.status = status;
  }
}

export type RiotAccount = {
  puuid: string;
  gameName: string;
  tagLine: string;
};

export type RiotSummoner = {
  id?: string;
  accountId?: string;
  puuid: string;
  profileIconId: number;
  revisionDate: number;
  summonerLevel: number;
};

export type RiotLeagueEntry = {
  leagueId: string;
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  hotStreak: boolean;
  veteran: boolean;
  freshBlood: boolean;
  inactive: boolean;
};

export type RiotMatchSummary = {
  matchId: string;
  gameCreation: number;
  gameDuration: number;
  queueId: number;
  gameMode: string;
  championName: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  killParticipation: number;
  cs: number;
  csPerMin: number;
  goldEarned: number;
  damageToChampions: number;
  damageTaken: number;
  damageMitigated: number;
  healing: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWardsBought: number;
  champLevel: number;
  teamPosition: string;
  spell1Id: number;
  spell2Id: number;
  items: number[];
  doubleKills: number;
  tripleKills: number;
  quadraKills: number;
  pentaKills: number;
  firstBloodKill: boolean;
  turretKills: number;
  dragonKills: number;
  baronKills: number;
  timeCCingOthers: number;
  largestMultiKill: number;
  largestKillingSpree: number;
};

export type RiotChampionMastery = {
  championId: number;
  championName: string;
  championLevel: number;
  championPoints: number;
  chestGranted: boolean;
  tokensEarned: number;
  lastPlayTime: number;
};

async function getApiKey(): Promise<string> {
  const row = await prisma.riotApiConfig.findUnique({
    where: { id: "default" },
    select: { apiKey: true },
  });
  const key = (row?.apiKey ?? "").trim();
  if (!key) {
    throw new RiotApiError(
      "Riot API key is not configured. Ask an admin to set it on the LoL page.",
      400,
    );
  }
  return key;
}

function routingHost(region: string) {
  const host = ROUTING_HOSTS[region.trim().toLowerCase()];
  if (!host) {
    throw new RiotApiError(`Unsupported routing region: ${region}`, 400);
  }
  return host;
}

function platformHost(platform: string) {
  const value = platform.trim().toLowerCase();
  if (!/^[a-z0-9]+$/.test(value)) {
    throw new RiotApiError(`Unsupported platform region: ${platform}`, 400);
  }
  return `${value}.api.riotgames.com`;
}

async function riotFetch<T>(url: string, apiKey: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "X-Riot-Token": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (response.status === 401 || response.status === 403) {
    throw new RiotApiError(
      "Riot API key is invalid or expired. Ask an admin to update it.",
      response.status,
    );
  }
  if (response.status === 404) {
    throw new RiotApiError("Riot account or resource not found.", 404);
  }
  if (response.status === 429) {
    throw new RiotApiError("Riot rate limit hit. Try again in a moment.", 429);
  }
  if (!response.ok) {
    throw new RiotApiError(
      `Riot API error (${response.status}).`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

export async function fetchAccountByRiotId(input: {
  gameName: string;
  tagLine: string;
  routingRegion: string;
}): Promise<RiotAccount> {
  const apiKey = await getApiKey();
  const host = routingHost(input.routingRegion);
  const gameName = encodeURIComponent(input.gameName);
  const tagLine = encodeURIComponent(input.tagLine);
  return riotFetch<RiotAccount>(
    `https://${host}/riot/account/v1/accounts/by-riot-id/${gameName}/${tagLine}`,
    apiKey,
  );
}

export async function fetchSummonerByPuuid(input: {
  puuid: string;
  platformRegion: string;
}): Promise<RiotSummoner> {
  const apiKey = await getApiKey();
  const host = platformHost(input.platformRegion);
  const puuid = encodeURIComponent(input.puuid);
  return riotFetch<RiotSummoner>(
    `https://${host}/lol/summoner/v4/summoners/by-puuid/${puuid}`,
    apiKey,
  );
}

export async function fetchLeagueEntriesByPuuid(input: {
  puuid: string;
  platformRegion: string;
}): Promise<RiotLeagueEntry[]> {
  const apiKey = await getApiKey();
  const host = platformHost(input.platformRegion);
  const puuid = encodeURIComponent(input.puuid);
  return riotFetch<RiotLeagueEntry[]>(
    `https://${host}/lol/league/v4/entries/by-puuid/${puuid}`,
    apiKey,
  );
}

export async function fetchChampionMasteries(input: {
  puuid: string;
  platformRegion: string;
  championNamesById: Record<number, string>;
  limit?: number;
}): Promise<RiotChampionMastery[]> {
  const apiKey = await getApiKey();
  const host = platformHost(input.platformRegion);
  const puuid = encodeURIComponent(input.puuid);
  const rows = await riotFetch<
    Array<{
      championId: number;
      championLevel: number;
      championPoints: number;
      chestGranted: boolean;
      tokensEarned: number;
      lastPlayTime: number;
    }>
  >(
    `https://${host}/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}`,
    apiKey,
  );

  return rows.slice(0, input.limit ?? 10).map((row) => ({
    championId: row.championId,
    championName:
      input.championNamesById[row.championId] ?? `Champion ${row.championId}`,
    championLevel: row.championLevel,
    championPoints: row.championPoints,
    chestGranted: row.chestGranted,
    tokensEarned: row.tokensEarned,
    lastPlayTime: row.lastPlayTime,
  }));
}

export async function fetchRecentMatchSummaries(input: {
  puuid: string;
  routingRegion: string;
  platformRegion?: string;
  count?: number;
}): Promise<RiotMatchSummary[]> {
  const apiKey = await getApiKey();
  const matchRegion = input.platformRegion
    ? matchRoutingRegionForPlatform(input.platformRegion)
    : input.routingRegion;
  const host = routingHost(matchRegion);
  const puuid = encodeURIComponent(input.puuid);
  const count = Math.min(Math.max(input.count ?? 20, 1), 20);
  const matchIds = await riotFetch<string[]>(
    `https://${host}/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=${count}`,
    apiKey,
  );

  const summaries: RiotMatchSummary[] = [];
  for (const matchId of matchIds) {
    const detail = await riotFetch<{
      metadata: { matchId: string };
      info: {
        gameCreation: number;
        gameDuration: number;
        queueId: number;
        gameMode?: string;
        participants: Array<{
          puuid: string;
          teamId: number;
          championName: string;
          win: boolean;
          kills: number;
          deaths: number;
          assists: number;
          totalMinionsKilled?: number;
          neutralMinionsKilled?: number;
          goldEarned?: number;
          totalDamageDealtToChampions?: number;
          totalDamageTaken?: number;
          damageSelfMitigated?: number;
          totalHeal?: number;
          totalHealsOnTeammates?: number;
          visionScore?: number;
          wardsPlaced?: number;
          wardsKilled?: number;
          detectorWardsPlaced?: number;
          champLevel?: number;
          teamPosition?: string;
          individualPosition?: string;
          summoner1Id?: number;
          summoner2Id?: number;
          item0?: number;
          item1?: number;
          item2?: number;
          item3?: number;
          item4?: number;
          item5?: number;
          item6?: number;
          doubleKills?: number;
          tripleKills?: number;
          quadraKills?: number;
          pentaKills?: number;
          firstBloodKill?: boolean;
          turretKills?: number;
          dragonKills?: number;
          baronKills?: number;
          timeCCingOthers?: number;
          largestMultiKill?: number;
          largestKillingSpree?: number;
        }>;
      };
    }>(`https://${host}/lol/match/v5/matches/${encodeURIComponent(matchId)}`, apiKey);

    const me = detail.info.participants.find((p) => p.puuid === input.puuid);
    if (!me) continue;
    const teamKills = detail.info.participants
      .filter((p) => p.teamId === me.teamId)
      .reduce((sum, p) => sum + p.kills, 0);
    const deaths = me.deaths;
    const kda =
      deaths === 0
        ? me.kills + me.assists
        : Number(((me.kills + me.assists) / deaths).toFixed(2));
    const durationMin = Math.max(detail.info.gameDuration / 60, 1 / 60);
    const cs = (me.totalMinionsKilled ?? 0) + (me.neutralMinionsKilled ?? 0);
    const killParticipation =
      teamKills <= 0
        ? 0
        : Number((((me.kills + me.assists) / teamKills) * 100).toFixed(1));

    summaries.push({
      matchId: detail.metadata.matchId,
      gameCreation: detail.info.gameCreation,
      gameDuration: detail.info.gameDuration,
      queueId: detail.info.queueId,
      gameMode: detail.info.gameMode ?? "",
      championName: me.championName,
      win: me.win,
      kills: me.kills,
      deaths: me.deaths,
      assists: me.assists,
      kda,
      killParticipation,
      cs,
      csPerMin: Number((cs / durationMin).toFixed(1)),
      goldEarned: me.goldEarned ?? 0,
      damageToChampions: me.totalDamageDealtToChampions ?? 0,
      damageTaken: me.totalDamageTaken ?? 0,
      damageMitigated: me.damageSelfMitigated ?? 0,
      healing: (me.totalHeal ?? 0) + (me.totalHealsOnTeammates ?? 0),
      visionScore: me.visionScore ?? 0,
      wardsPlaced: me.wardsPlaced ?? 0,
      wardsKilled: me.wardsKilled ?? 0,
      controlWardsBought: me.detectorWardsPlaced ?? 0,
      champLevel: me.champLevel ?? 0,
      teamPosition: me.teamPosition || me.individualPosition || "",
      spell1Id: me.summoner1Id ?? 0,
      spell2Id: me.summoner2Id ?? 0,
      items: [
        me.item0 ?? 0,
        me.item1 ?? 0,
        me.item2 ?? 0,
        me.item3 ?? 0,
        me.item4 ?? 0,
        me.item5 ?? 0,
        me.item6 ?? 0,
      ],
      doubleKills: me.doubleKills ?? 0,
      tripleKills: me.tripleKills ?? 0,
      quadraKills: me.quadraKills ?? 0,
      pentaKills: me.pentaKills ?? 0,
      firstBloodKill: Boolean(me.firstBloodKill),
      turretKills: me.turretKills ?? 0,
      dragonKills: me.dragonKills ?? 0,
      baronKills: me.baronKills ?? 0,
      timeCCingOthers: me.timeCCingOthers ?? 0,
      largestMultiKill: me.largestMultiKill ?? 0,
      largestKillingSpree: me.largestKillingSpree ?? 0,
    });
  }

  return summaries;
}

export const ROUTING_REGION_OPTIONS = [
  { value: "asia", label: "Asia" },
  { value: "sea", label: "SEA" },
  { value: "americas", label: "Americas" },
  { value: "europe", label: "Europe" },
] as const;

export const PLATFORM_REGION_OPTIONS = [
  { value: "sg2", label: "SG2 (SEA)" },
  { value: "tw2", label: "TW2" },
  { value: "vn2", label: "VN2" },
  { value: "kr", label: "KR" },
  { value: "jp1", label: "JP1" },
  { value: "na1", label: "NA1" },
  { value: "euw1", label: "EUW1" },
  { value: "eun1", label: "EUN1" },
  { value: "br1", label: "BR1" },
  { value: "la1", label: "LA1" },
  { value: "la2", label: "LA2" },
  { value: "oc1", label: "OC1" },
  { value: "tr1", label: "TR1" },
  { value: "ru", label: "RU" },
] as const;

export const ROUTING_HOSTS: Record<string, string> = {
  americas: "americas.api.riotgames.com",
  europe: "europe.api.riotgames.com",
  asia: "asia.api.riotgames.com",
  sea: "sea.api.riotgames.com",
  esports: "esports.api.riotgames.com",
};

/** Match-V5 cluster for a LoL platform (can differ from Account-V1 routing). */
export function matchRoutingRegionForPlatform(platformRegion: string): string {
  const platform = platformRegion.trim().toLowerCase();
  if (platform === "tw2" || platform === "sg2" || platform === "vn2" || platform === "oc1") {
    return "sea";
  }
  if (platform === "kr" || platform === "jp1") {
    return "asia";
  }
  if (
    platform === "euw1" ||
    platform === "eun1" ||
    platform === "tr1" ||
    platform === "ru"
  ) {
    return "europe";
  }
  return "americas";
}

export function parseRiotIdInput(value: string): {
  gameName: string;
  tagLine: string;
} | null {
  const trimmed = value.trim();
  const hash = trimmed.lastIndexOf("#");
  if (hash <= 0 || hash === trimmed.length - 1) {
    return null;
  }
  const gameName = trimmed.slice(0, hash).trim();
  const tagLine = trimmed.slice(hash + 1).trim();
  if (!gameName || !tagLine) {
    return null;
  }
  return { gameName, tagLine };
}

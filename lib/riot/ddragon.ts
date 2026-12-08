export const DDRAGON_VERSION = "15.24.1";

export function profileIconUrl(iconId: number) {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/profileicon/${iconId}.png`;
}

export function championIconUrl(championName: string) {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${championName}.png`;
}

export function itemIconUrl(itemId: number) {
  if (!itemId) return null;
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/item/${itemId}.png`;
}

const SUMMONER_SPELLS: Record<number, { name: string; image: string }> = {
  1: { name: "Cleanse", image: "SummonerBoost.png" },
  3: { name: "Exhaust", image: "SummonerExhaust.png" },
  4: { name: "Flash", image: "SummonerFlash.png" },
  6: { name: "Ghost", image: "SummonerHaste.png" },
  7: { name: "Heal", image: "SummonerHeal.png" },
  11: { name: "Smite", image: "SummonerSmite.png" },
  12: { name: "Teleport", image: "SummonerTeleport.png" },
  13: { name: "Clarity", image: "SummonerMana.png" },
  14: { name: "Ignite", image: "SummonerDot.png" },
  21: { name: "Barrier", image: "SummonerBarrier.png" },
  30: { name: "To the King!", image: "SummonerPoroRecall.png" },
  31: { name: "Poro Toss", image: "SummonerPoroThrow.png" },
  32: { name: "Mark", image: "SummonerSnowball.png" },
  39: { name: "Mark", image: "SummonerSnowURFSnowball_Mark.png" },
  54: { name: "Placeholder", image: "Summoner_UltBookPlaceholder.png" },
  55: { name: "Placeholder", image: "Summoner_UltBookSmitePlaceholder.png" },
};

export function summonerSpellMeta(spellId: number) {
  const meta = SUMMONER_SPELLS[spellId];
  if (!meta) {
    return {
      name: `Spell ${spellId}`,
      url: null as string | null,
    };
  }
  return {
    name: meta.name,
    url: `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/spell/${meta.image}`,
  };
}

export async function fetchChampionIdNameMap(): Promise<Record<number, string>> {
  const response = await fetch(
    `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/data/en_US/champion.json`,
    { next: { revalidate: 86400 } },
  );
  if (!response.ok) return {};
  const json = (await response.json()) as {
    data: Record<string, { key: string; id: string }>;
  };
  const map: Record<number, string> = {};
  for (const champion of Object.values(json.data)) {
    map[Number(champion.key)] = champion.id;
  }
  return map;
}

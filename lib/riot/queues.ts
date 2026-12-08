export function formatQueue(queueId: number) {
  if (queueId === 420) return "Ranked Solo";
  if (queueId === 440) return "Ranked Flex";
  if (queueId === 450) return "ARAM";
  if (queueId === 400) return "Normal Draft";
  if (queueId === 430) return "Normal Blind";
  if (queueId === 490) return "Quickplay";
  if (queueId === 700) return "Clash";
  if (queueId === 1700) return "Arena";
  return `Queue ${queueId}`;
}

export function formatQueueType(queueType: string) {
  if (queueType === "RANKED_SOLO_5x5") return "Ranked Solo";
  if (queueType === "RANKED_FLEX_SR") return "Ranked Flex";
  if (queueType === "RANKED_TFT") return "TFT Ranked";
  return queueType.split("_").join(" ");
}

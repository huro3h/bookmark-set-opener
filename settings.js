export const SLOT_COUNT = 7;

export async function getSettings() {
  const { sets, bindings, slots } = await chrome.storage.local.get(["sets", "bindings", "slots"]);
  return {
    sets: sets ?? [],
    bindings: bindings ?? {},
    slots: Array.from({ length: SLOT_COUNT }, (_, i) => slots?.[i] ?? null),
  };
}

export async function saveSets(sets, bindings) {
  const used = new Set(sets.flatMap((s) => s.items.map((item) => item.url)));
  const pruned = Object.fromEntries(Object.entries(bindings).filter(([url]) => used.has(url)));
  await chrome.storage.local.set({ sets, bindings: pruned });
}

export async function saveSlots(slots) {
  await chrome.storage.local.set({ slots });
}

export function targetKey(target) {
  return target ? `${target.type}:${target.id}` : "";
}

export function parseTargetKey(key) {
  if (!key) return null;
  const i = key.indexOf(":");
  return { type: key.slice(0, i), id: key.slice(i + 1) };
}

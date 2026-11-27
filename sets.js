import { readTree } from "./bookmarks.js";
import { getSettings, saveSets } from "./settings.js";

export function indexTree(tree) {
  const byId = new Map();
  const byUrl = new Map();
  for (const e of tree) {
    if (e.kind !== "bookmark") continue;
    byId.set(e.id, e);
    if (!byUrl.has(e.url)) byUrl.set(e.url, e);
  }
  return { byId, byUrl };
}

function resolve(sets, bindings, index) {
  let changed = false;
  const resolved = sets.map((set) => ({
    ...set,
    items: set.items.map((item) => {
      let node = index.byId.get(bindings[item.url]);
      if (!node) {
        node = index.byUrl.get(item.url);
        if (!node) return { ...item, bookmarkId: null };
        bindings[item.url] = node.id;
        changed = true;
      }
      if (node.url !== item.url) bindings[node.url] = node.id;
      if (node.url !== item.url || node.title !== item.title) changed = true;
      return { url: node.url, title: node.title, bookmarkId: node.id };
    }),
  }));
  return { resolved, changed };
}

const strip = (sets) => sets.map((s) => ({ ...s, items: s.items.map(({ url, title }) => ({ url, title })) }));

export async function loadSets(tree) {
  tree ??= await readTree();
  const { sets, bindings } = await getSettings();
  const { resolved, changed } = resolve(sets, bindings, indexTree(tree));
  if (changed) await saveSets(strip(resolved), bindings);
  return resolved;
}

export async function storeSets(resolvedSets) {
  const { bindings } = await getSettings();
  for (const set of resolvedSets) {
    for (const item of set.items) if (item.bookmarkId) bindings[item.url] = item.bookmarkId;
  }
  await saveSets(strip(resolvedSets), bindings);
}

const FORMAT = "bookmark-set-opener";

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys(value[k])]));
}

export function exportData(sets) {
  return {
    format: FORMAT,
    version: 1,
    sets: sortKeys(strip(sets)),
  };
}

export async function importData(data) {
  if (data?.format !== FORMAT || !Array.isArray(data.sets)) {
    throw new Error("Bookmark Set Opener で書き出したファイルではありません");
  }
  const incoming = data.sets
    .filter((s) => typeof s?.id === "string" && s.id && typeof s.name === "string" && Array.isArray(s.items))
    .map((s) => ({
      id: s.id,
      name: s.name,
      background: s.background === true,
      items: s.items
        .filter((item) => typeof item?.url === "string" && !item.url.startsWith("javascript:"))
        .map((item) => ({ url: item.url, title: typeof item.title === "string" ? item.title : item.url })),
    }));

  const { sets, bindings } = await getSettings();
  const incomingIds = new Set(incoming.map((s) => s.id));
  await saveSets([...sets.filter((s) => !incomingIds.has(s.id)), ...incoming], bindings);
  return incoming.length;
}

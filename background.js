import { folderUrls, openUrls } from "./bookmarks.js";
import { loadSets } from "./sets.js";
import { getSettings } from "./settings.js";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "open") return;
  open(message.target).then(
    (count) => sendResponse({ ok: true, count }),
    (e) => sendResponse({ ok: false, error: String(e?.message ?? e) }),
  );
  return true;
});

async function open(target) {
  if (target.type === "folder") {
    const urls = await folderUrls(target.id);
    if (urls === null) throw new Error("見つかりません(削除された可能性があります)");
    return openUrls(urls);
  }
  const set = (await loadSets()).find((s) => s.id === target.id);
  if (!set) throw new Error("見つかりません(削除された可能性があります)");
  return openUrls(set.items.map((item) => item.url), { background: set.background });
}

chrome.commands.onCommand.addListener(async (command) => {
  const index = parseInt(command, 10) - 1;
  const target = (await getSettings()).slots[index];
  if (!target) {
    flashBadge(`スロット${index + 1}に何も割り当てられていません`);
    return;
  }
  try {
    if ((await open(target)) === 0) flashBadge(`スロット${index + 1}に開けるブックマークがありません`);
  } catch (e) {
    flashBadge(`スロット${index + 1}: ${e.message}`);
  }
});

async function flashBadge(title) {
  await chrome.action.setBadgeBackgroundColor({ color: "#D93025" });
  await chrome.action.setBadgeText({ text: "!" });
  await chrome.action.setTitle({ title });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: "" });
    chrome.action.setTitle({ title: chrome.runtime.getManifest().action.default_title });
  }, 4000);
}

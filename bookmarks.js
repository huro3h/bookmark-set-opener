export function isOpenable(url) {
  return Boolean(url) && !url.startsWith("javascript:");
}

export async function readTree() {
  const [root] = await chrome.bookmarks.getTree();
  const result = [];

  function walk(node, depth, parentPath) {
    const path = parentPath ? `${parentPath} / ${node.title}` : node.title;
    const entry = { kind: "folder", id: node.id, title: node.title, depth, path, count: 0 };
    const index = result.length;
    result.push(entry);

    let hasAny = false;
    for (const child of node.children) {
      if (child.children) {
        if (walk(child, depth + 1, path)) hasAny = true;
      } else if (isOpenable(child.url)) {
        result.push({ kind: "bookmark", id: child.id, title: child.title, url: child.url, depth: depth + 1, path });
        entry.count++;
        hasAny = true;
      }
    }
    if (!hasAny) result.splice(index);
    return hasAny;
  }

  for (const top of root.children) walk(top, 0, "");
  return result;
}

export async function folderUrls(folderId) {
  try {
    const children = await chrome.bookmarks.getChildren(folderId);
    return children.map((c) => c.url).filter(isOpenable);
  } catch {
    return null;
  }
}

export async function openUrls(urls, { background = false } = {}) {
  if (urls.length === 0) return 0;

  let windowId;
  try {
    ({ id: windowId } = await chrome.windows.getLastFocused({ windowTypes: ["normal"] }));
  } catch {
    await chrome.windows.create({ url: urls });
    return urls.length;
  }

  let opened = 0;
  for (const [i, url] of urls.entries()) {
    try {
      await chrome.tabs.create({ windowId, url, active: !background && i === 0 });
      opened++;
    } catch (e) {
      console.warn("タブを開けませんでした", url, e);
    }
  }
  return opened;
}

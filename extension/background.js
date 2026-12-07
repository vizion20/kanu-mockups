const BRANCH = "main";

function themeFromProject(name) {
  const cleaned = String(name || "").replace(/\s+/g, " ").trim();
  if (!/^kanu\b/i.test(cleaned)) return null;
  const rest = cleaned.replace(/^kanu\b/i, "").replace(/^[\s\-–—:|/]+/, "").trim().toLowerCase();
  if (rest.startsWith("terraforma")) return "terraforma";
  if (/^theme\s*2\b/.test(rest)) return "theme-2";
  if (rest.startsWith("james")) return "james";
  return null;
}

function inferPageType(prompt) {
  const text = String(prompt || "").toLowerCase();
  if (/\bhome\s*page\b|\bhomepage\b|\blanding page\b/.test(text)) return "homepage";
  if (/\bcatalog\b|\bcollection\b|\bcategory page\b|\bshop all\b|\bproduct grid\b/.test(text)) return "catalog";
  if (/\bproduct page\b|\bpdp\b|\bbuy box\b|\badd to (cart|bag)\b|\bproduct\b/.test(text)) return "product";
  return "untagged";
}

function sniff(bytes) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "webp";
  return null;
}

function encodePath(filePath) {
  return filePath.split("/").map(encodeURIComponent).join("/");
}

function bytesToBase64(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(String(value || "").replace(/\n/g, ""));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function textToBase64(text) {
  return bytesToBase64(new TextEncoder().encode(text));
}

function base64ToText(value) {
  return new TextDecoder().decode(base64ToBytes(value));
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function github(token, apiPath, init = {}) {
  const response = await fetch(`https://api.github.com${apiPath}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "kanu-goods-gallery",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.headers || {}),
    },
  });
  return response;
}

async function fail(response, label) {
  let message = "";
  try {
    const body = await response.json();
    message = body.message || "";
  } catch {
    message = "";
  }
  throw httpError(response.status, message || label);
}

async function getContents(token, repo, filePath) {
  const response = await github(token, `/repos/${repo}/contents/${encodePath(filePath)}?ref=${BRANCH}`);
  if (response.status === 404) return null;
  if (!response.ok) await fail(response, "Could not read GitHub.");
  const data = await response.json();
  if (Array.isArray(data)) return { sha: null, text: "", names: data.map((entry) => entry.name) };
  return {
    sha: data.sha,
    text: data.content ? base64ToText(data.content) : "",
    names: null,
  };
}

async function putFile(token, repo, filePath, bytes, message, sha) {
  const payload = { message, content: bytesToBase64(bytes), branch: BRANCH };
  if (sha) payload.sha = sha;
  const response = await github(token, `/repos/${repo}/contents/${encodePath(filePath)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!response.ok) await fail(response, "Could not write to GitHub.");
}

function parseManifest(text) {
  if (!text) return [];
  const data = JSON.parse(text);
  const list = Array.isArray(data) ? data : data.mockups;
  if (!Array.isArray(list)) throw new Error("manifest.json is not a list.");
  return list;
}

function nextSequence(names, date) {
  const pattern = new RegExp(`^${date}-(\\d+)\\.(png|jpg|jpeg|webp)$`, "i");
  let max = 0;
  for (const name of names) {
    const match = pattern.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

function friendly(error) {
  const status = error?.status;
  if (status === 401) return { retry: false, error: "The GitHub token was rejected. Check the extension options." };
  if (status === 403) return { retry: false, error: "That token cannot write to the repo." };
  if (status === 404) return { retry: false, error: "That GitHub repo was not found." };
  return { retry: true, error: "Couldn't reach GitHub. I'll retry." };
}

async function loadState() {
  return chrome.storage.local.get({
    settings: { token: "", repo: "vizion20/kanu-mockups" },
    queue: [],
    seen: {},
  });
}

async function setBadge(count) {
  await chrome.action.setBadgeText({ text: count ? String(count) : "" });
  if (count) await chrome.action.setBadgeBackgroundColor({ color: "#8a3d1d" });
}

async function commitItem(item) {
  const data = await loadState();
  const token = (data.settings.token || "").trim();
  const repo = (data.settings.repo || "").trim();
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: false, retry: false, error: "Add the GitHub token and repo in the extension options." };
  }
  const bytes = base64ToBytes(item.imageBase64);
  const ext = sniff(bytes);
  if (!ext) return { ok: false, retry: false, error: "That file is not a PNG, JPEG, or WebP." };
  const theme = themeFromProject(item.flowProject);
  if (!theme) {
    return { ok: false, retry: false, error: "Name the Flow project Kanu – Terraforma, Kanu – Theme 2, or Kanu – James." };
  }
  const contentHash = item.contentHash || (await sha256(bytes));
  item.contentHash = contentHash;
  const seenKeyId = item.flowMediaId ? `id:${item.flowMediaId}` : "";
  const seenKeyHash = `hash:${contentHash}`;
  if ((seenKeyId && data.seen[seenKeyId]) || data.seen[seenKeyHash]) return { ok: true, duplicate: true };

  const pageType = inferPageType(item.prompt);
  const favoritedAt = Number.isNaN(Date.parse(item.favoritedAt)) ? new Date().toISOString() : new Date(item.favoritedAt).toISOString();
  const date = favoritedAt.slice(0, 10);

  let manifestFile = await getContents(token, repo, "manifest.json");
  let mockups = parseManifest(manifestFile?.text || "");
  const duplicate = mockups.find((entry) => {
    if (item.flowMediaId && entry.flowMediaId === item.flowMediaId) return true;
    if (entry.contentHash === contentHash) return true;
    return false;
  });
  if (duplicate) {
    data.seen[seenKeyHash] = Date.now();
    if (seenKeyId) data.seen[seenKeyId] = Date.now();
    await chrome.storage.local.set({ seen: data.seen });
    return { ok: true, duplicate: true };
  }

  let imagePath = item.committedPath || "";
  if (!imagePath) {
    const folder = `mockups/${theme}/${pageType}`;
    const listing = await getContents(token, repo, folder);
    const names = listing?.names || [];
    let extra = 0;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const sequence = String(nextSequence(names, date) + extra).padStart(2, "0");
      imagePath = `${folder}/${date}-${sequence}.${ext}`;
      try {
        await putFile(token, repo, imagePath, bytes, `Add mockup ${imagePath}`, null);
        item.committedPath = imagePath;
        break;
      } catch (error) {
        if (error.status === 422 || error.status === 409) {
          extra += 1;
          continue;
        }
        throw error;
      }
    }
    if (!item.committedPath) throw httpError(409, "Could not pick a free filename.");
  }

  const sidecarPath = imagePath.replace(/\.[^.]+$/, ".json");
  const sidecar = `${JSON.stringify(
    {
      theme,
      pageType,
      prompt: item.prompt || "",
      flowProject: item.flowProject,
      flowMediaId: item.flowMediaId || "",
      favoritedAt,
      syncedAt: new Date().toISOString(),
      contentHash,
    },
    null,
    2,
  )}\n`;
  const sidecarFile = await getContents(token, repo, sidecarPath);
  if (!sidecarFile) await putFile(token, repo, sidecarPath, new TextEncoder().encode(sidecar), `Add sidecar ${sidecarPath}`, null);

  const entry = {
    path: imagePath,
    theme,
    pageType,
    prompt: item.prompt || "",
    flowProject: item.flowProject,
    favoritedAt,
    flowMediaId: item.flowMediaId || "",
    contentHash,
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    manifestFile = await getContents(token, repo, "manifest.json");
    mockups = parseManifest(manifestFile?.text || "");
    if (!mockups.some((row) => row.path === imagePath)) mockups.push(entry);
    mockups.sort((a, b) => String(b.favoritedAt).localeCompare(String(a.favoritedAt)) || String(b.path).localeCompare(String(a.path)));
    try {
      await putFile(
        token,
        repo,
        "manifest.json",
        new TextEncoder().encode(`${JSON.stringify({ mockups }, null, 2)}\n`),
        `List ${imagePath}`,
        manifestFile?.sha || null,
      );
      data.seen[seenKeyHash] = Date.now();
      if (seenKeyId) data.seen[seenKeyId] = Date.now();
      await chrome.storage.local.set({ seen: data.seen });
      return { ok: true, duplicate: false, path: imagePath };
    } catch (error) {
      if ((error.status === 409 || error.status === 422) && attempt < 4) continue;
      throw error;
    }
  }
  throw httpError(409, "Could not update manifest.json.");
}

async function rememberFailure(item, message) {
  const data = await loadState();
  const queue = data.queue.filter((entry) => entry.id !== item.id);
  const attempts = (item.attempts || 0) + 1;
  if (attempts <= 8) {
    queue.push({
      ...item,
      attempts,
      nextAttemptAt: Date.now() + Math.min(30, 2 ** attempts) * 60 * 1000,
      lastError: message,
    });
  }
  await chrome.storage.local.set({ queue });
  await setBadge(queue.length);
}

async function dropQueued(id) {
  const data = await loadState();
  const queue = data.queue.filter((entry) => entry.id !== id);
  await chrome.storage.local.set({ queue });
  await setBadge(queue.length);
}

async function upload(item) {
  try {
    const result = await commitItem(item);
    if (result.ok) await dropQueued(item.id);
    else if (result.retry) await rememberFailure(item, result.error);
    else await dropQueued(item.id);
    return result;
  } catch (error) {
    const mapped = friendly(error);
    if (mapped.retry) await rememberFailure(item, mapped.error);
    else await dropQueued(item.id);
    return { ok: false, ...mapped };
  }
}

async function drainQueue() {
  const data = await loadState();
  const due = data.queue.filter((item) => !item.nextAttemptAt || item.nextAttemptAt <= Date.now());
  for (const item of due) await upload(item);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "kanu:fetch-image") {
    fetch(message.url)
      .then(async (response) => {
        if (!response.ok) throw new Error("download failed");
        const bytes = new Uint8Array(await response.arrayBuffer());
        sendResponse({ ok: true, base64: bytesToBase64(bytes), mime: response.headers.get("content-type") || "" });
      })
      .catch(() => sendResponse({ ok: false, error: "download failed" }));
    return true;
  }
  if (message?.type === "kanu:commit") {
    const item = { ...message.payload, id: crypto.randomUUID(), attempts: 0 };
    upload(item).then(sendResponse);
    return true;
  }
  return undefined;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("kanu-retry", { periodInMinutes: 1 });
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "kanu-retry") void drainQueue();
});
chrome.runtime.onStartup.addListener(() => {
  void drainQueue();
});

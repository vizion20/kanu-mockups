importScripts("project.js", "github-commit.js");

const projectApi = self.KANU_PROJECT;
const githubApi = self.KANU_GITHUB;
const LOG = "[Kanu]";

function log(...args) {
  console.log(LOG, ...args);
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

async function rememberSeen(item, contentHash) {
  const data = await loadState();
  const seenKeyId = item.flowMediaId ? `id:${item.flowMediaId}` : "";
  const seenKeyHash = `hash:${contentHash}`;
  data.seen[seenKeyHash] = Date.now();
  if (seenKeyId) data.seen[seenKeyId] = Date.now();
  await chrome.storage.local.set({ seen: data.seen });
}

async function commitItem(item) {
  const data = await loadState();
  const token = (data.settings.token || "").trim();
  const repo = (data.settings.repo || "").trim();
  if (!token || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: false, retry: false, error: "Add the GitHub token and repo in the extension options." };
  }

  const seenKeyId = item.flowMediaId ? `id:${item.flowMediaId}` : "";
  if (item.contentHash && data.seen[`hash:${item.contentHash}`]) return { ok: true, duplicate: true };
  if (seenKeyId && data.seen[seenKeyId]) return { ok: true, duplicate: true };

  const result = await githubApi.commitMockup({
    token,
    repo,
    item,
    themeFromProject: projectApi.themeFromProject,
    inferPageType: projectApi.inferPageType,
  });
  if (result.ok && result.contentHash) await rememberSeen(item, result.contentHash);
  else if (result.ok && result.duplicate && item.contentHash) await rememberSeen(item, item.contentHash);
  return result;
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
    log("committing favorite", item.flowProject, item.flowMediaId || "");
    const result = await commitItem(item);
    if (result.ok) {
      await dropQueued(item.id);
      log(result.duplicate ? "duplicate" : "saved", result.path || "");
    } else if (result.retry) {
      await rememberFailure(item, result.error);
      log("will retry", result.error);
    } else {
      await dropQueued(item.id);
      log("failed", result.error);
    }
    return result;
  } catch (error) {
    const mapped = githubApi.friendly(error);
    log("commit error", error?.status, error?.message);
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

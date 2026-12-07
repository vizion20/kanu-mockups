const config = globalThis.KANU_FLOW;
const projectApi = globalThis.KANU_PROJECT;
const recent = new Map();
const LOG = "[Kanu]";

function log(...args) {
  console.log(LOG, ...args);
}

function toast(message, kind = "info") {
  log(message);
  let host = document.getElementById("kanu-flow-toast-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "kanu-flow-toast-host";
    host.style.cssText =
      "position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:320px;pointer-events:none;";
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      .toast {
        padding: 12px 14px;
        border-radius: 12px;
        font: 14px/1.4 system-ui, sans-serif;
        color: #fffaf4;
        box-shadow: 0 8px 24px rgba(0,0,0,.28);
      }
      .ok { background: #1f5a38; }
      .error { background: #8a3d1d; }
      .info { background: #1b3348; }
      .skip { background: #6a4a12; }
    `;
    const el = document.createElement("div");
    el.className = "toast info";
    shadow.append(style, el);
    document.documentElement.appendChild(host);
  }
  const el = host.shadowRoot.querySelector(".toast");
  el.className = `toast ${kind}`;
  el.textContent = message;
  clearTimeout(host._timer);
  host._timer = setTimeout(() => {
    host.remove();
  }, 4800);
}

function textOf(element) {
  if (!element) return "";
  const value = "value" in element && typeof element.value === "string" ? element.value : element.textContent;
  return (value || "").replace(/\s+/g, " ").trim().slice(0, 8000);
}

function favoriteButton(target) {
  const element = target instanceof Element ? target : target?.parentElement;
  if (!element?.closest) return null;
  const button = element.closest(config.favoriteButtonSelector);
  if (!button) return null;
  const label = button.getAttribute("aria-label") || "";
  if (config.isUnfavoriteLabel(label)) return null;
  if (!config.isFavoriteLabel(label)) return null;
  return button;
}

function readPrompt(tile) {
  const full = textOf(document.querySelector(config.promptTextSelector));
  if (full) return full;

  const tilePrompt =
    tile?.closest?.("flow-grid-tile-container")?.getAttribute("aria-label") ||
    tile?.getAttribute?.("aria-label") ||
    "";
  if (tilePrompt.trim()) return tilePrompt.trim().slice(0, 8000);

  const film = document.querySelector(config.filmstripPromptSelector);
  const filmLabel = film?.getAttribute("aria-label") || textOf(film);
  if (filmLabel) return filmLabel.slice(0, 8000);

  const heading = document.querySelector(config.headerTitleSelector);
  const headingLabel = heading?.getAttribute("aria-label") || textOf(heading);
  return (headingLabel || "").slice(0, 8000);
}

function readProject() {
  return projectApi.projectNameFromTitle(document.title);
}

function mediaIdFrom(img, fallback) {
  const fromImg = img?.getAttribute?.(config.mediaIdAttribute) || "";
  if (fromImg) return fromImg.slice(0, 300);
  return (fallback || "").slice(0, 300);
}

function resolveMedia(button) {
  const tile = button.closest(config.tileSelectors);
  if (tile) {
    const img = tile.querySelector(config.tileImageSelector) || tile.querySelector("img");
    const url = img?.currentSrc || img?.src || "";
    const id = mediaIdFrom(img, "");
    return { tile, img, url, id, source: "grid" };
  }

  const detailImg = document.querySelector(config.detailImageSelector);
  const clickable = document.querySelector(config.detailClickableSelector);
  const img = detailImg || clickable;
  const url = detailImg?.currentSrc || detailImg?.src || clickable?.currentSrc || clickable?.src || "";
  const id = mediaIdFrom(clickable, config.editIdFromUrl(location.href));
  return { tile: null, img, url, id, source: "detail" };
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

async function bytesFrom(url) {
  if (!url) throw new Error("missing image url");
  log("fetching image with credentials", url.slice(0, 120));
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error(`download failed (${response.status})`);
  return {
    buffer: await response.arrayBuffer(),
    mime: response.headers.get("content-type") || "",
  };
}

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function confirmFavorite(button) {
  await delay(config.confirmMs);
  if (!button.isConnected) {
    log("favorite button left the DOM after click (virtual scroll); continuing");
    return true;
  }
  const label = button.getAttribute("aria-label") || "";
  if (config.isUnfavoriteLabel(label)) return true;
  if (config.isFavoriteLabel(label)) {
    log("favorite click did not stick; label still Favorite");
    return false;
  }
  log("unexpected label after favorite click:", label, "continuing");
  return true;
}

async function capture(button) {
  const project = readProject();
  log("project from document.title:", document.title, "->", project);

  if (!projectApi.isKanuProject(project)) {
    toast("Not a Kanu project — skipped", "skip");
    return;
  }

  const snapshot = resolveMedia(button);
  log("resolved media", snapshot.source, snapshot.id || "(no id)", snapshot.url?.slice(0, 120));

  if (!(await confirmFavorite(button))) return;

  if (!snapshot.url) {
    toast("Couldn't find the image for that favorite.", "error");
    return;
  }

  const dedupeKey = snapshot.id || snapshot.url;
  if (recent.get(dedupeKey) && Date.now() - recent.get(dedupeKey) < 8000) {
    log("ignoring duplicate click", dedupeKey);
    return;
  }
  recent.set(dedupeKey, Date.now());

  toast("Saving to Kanu gallery…", "info");

  let downloaded;
  try {
    downloaded = await bytesFrom(snapshot.url);
  } catch (error) {
    log("image fetch failed", error);
    toast("Couldn't download that Flow image.", "error");
    return;
  }
  if (!downloaded.buffer.byteLength) {
    toast("That image file was empty.", "error");
    return;
  }

  let result;
  try {
    result = await chrome.runtime.sendMessage({
      type: "kanu:commit",
      payload: {
        flowProject: project,
        prompt: readPrompt(snapshot.tile),
        flowMediaId: snapshot.id,
        favoritedAt: new Date().toISOString(),
        mime: downloaded.mime,
        imageBase64: toBase64(downloaded.buffer),
      },
    });
  } catch (error) {
    log("commit message failed", error);
    toast("Couldn't reach the extension background. Try reloading the extension.", "error");
    return;
  }

  if (result?.ok && result.duplicate) toast("Already in the gallery.", "ok");
  else if (result?.ok) toast("Saved ✓", "ok");
  else toast(result?.error || "Couldn't save that favorite. I'll retry.", "error");
}

document.addEventListener(
  "click",
  (event) => {
    const button = favoriteButton(event.target);
    if (!button) return;
    log("Favorite button clicked");
    void capture(button);
  },
  true,
);

log("content script ready on", location.href);

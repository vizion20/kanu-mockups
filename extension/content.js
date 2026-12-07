const config = globalThis.KANU_FLOW;
const recent = new Map();
let armedUntil = 0;

function toast(message, ok) {
  let el = document.getElementById("kanu-flow-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "kanu-flow-toast";
    el.style.cssText =
      "position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:300px;padding:12px 14px;border-radius:12px;font:14px/1.4 sans-serif;color:#fffaf4;box-shadow:0 8px 24px rgba(0,0,0,.18)";
    document.documentElement.appendChild(el);
  }
  el.style.background = ok ? "#1f5a38" : "#8a3d1d";
  el.textContent = message;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.remove(), 4200);
}

function favoriteControl(target) {
  const element = target instanceof Element ? target : target?.parentElement;
  if (!element) return null;
  return element.closest(config.favoriteSelectors.join(","));
}

function favoriteOn(element) {
  if (!element) return null;
  const pressed = (element.getAttribute("aria-pressed") || "").toLowerCase();
  const checked = (element.getAttribute("aria-checked") || "").toLowerCase();
  const dataState = (element.getAttribute("data-state") || "").toLowerCase();
  const label = `${element.getAttribute("aria-label") || ""} ${element.getAttribute("title") || ""}`.toLowerCase();
  if (pressed === "true" || checked === "true") return true;
  if (pressed === "false" || checked === "false") return false;
  if (dataState === "on" || dataState === "active" || dataState === "selected") return true;
  if (/unfavorite|remove from favorite|favourited|favorited/.test(label)) return true;
  if (/favorite|favourite/.test(label)) return false;
  return null;
}

function findTile(control) {
  let node = control.parentElement;
  let best = null;
  while (node && node !== document.body) {
    const count = node.querySelectorAll("img").length;
    if (count >= 1 && count <= 4) best = node;
    if (count > 4) break;
    node = node.parentElement;
  }
  return best;
}

function textOf(element) {
  if (!element) return "";
  const value = "value" in element && typeof element.value === "string" ? element.value : element.textContent;
  return (value || "").replace(/\s+/g, " ").trim().slice(0, 8000);
}

function readPrompt(tile) {
  for (const selector of config.promptSelectors) {
    const text = textOf(tile?.querySelector(selector));
    if (text) return text;
  }
  for (const selector of config.promptSelectors) {
    const text = textOf(document.querySelector(selector));
    if (text) return text;
  }
  return "";
}

function readProject() {
  for (const selector of config.projectSelectors) {
    const text = textOf(document.querySelector(selector));
    if (text && text.length < 120 && !/^google flow$/i.test(text)) return text;
  }
  return document.title.replace(/\s*[-|–—]\s*(Google\s+)?Flow.*$/i, "").trim();
}

function largestSrc(img) {
  let best = { url: img.currentSrc || img.src || "", width: 0 };
  for (const part of (img.getAttribute("srcset") || "").split(",")) {
    const [url, descriptor] = part.trim().split(/\s+/);
    const width = descriptor?.endsWith("w") ? Number.parseInt(descriptor, 10) : 0;
    if (url && width >= best.width) best = { url, width };
  }
  return config.fullResUrl(best.url);
}

function mediaId(tile, imageUrl) {
  const page = new URL(location.href);
  for (const key of config.mediaIdParams) {
    const value = page.searchParams.get(key);
    if (value) return value.slice(0, 300);
  }
  for (const name of config.mediaIdAttributes) {
    const value = tile?.getAttribute(name);
    if (value) return value.slice(0, 300);
  }
  try {
    const segment = new URL(imageUrl, location.href).pathname.split("/").filter(Boolean).pop() || "";
    return segment.replace(/\.[a-z0-9]+$/i, "").slice(0, 300);
  } catch {
    return "";
  }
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
  if (url.startsWith("blob:") || url.startsWith("data:")) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("download failed");
    return { buffer: await response.arrayBuffer(), mime: response.headers.get("content-type") || "" };
  }
  const fromBackground = await chrome.runtime.sendMessage({ type: "kanu:fetch-image", url });
  if (!fromBackground?.ok) throw new Error(fromBackground?.error || "download failed");
  const binary = atob(fromBackground.base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return { buffer: bytes.buffer, mime: fromBackground.mime || "" };
}

async function capture(control) {
  const tile = findTile(control);
  const img = tile?.querySelector("img");
  if (!img) {
    toast("Couldn't find the image for that favorite.", false);
    return;
  }
  const project = readProject();
  if (!project) {
    toast("Couldn't read the Flow project name.", false);
    return;
  }
  if (!/^kanu\b/i.test(project)) return;

  const imageUrl = largestSrc(img);
  const id = mediaId(tile, imageUrl);
  const dedupeKey = id || imageUrl;
  if (recent.get(dedupeKey) && Date.now() - recent.get(dedupeKey) < 8000) return;
  recent.set(dedupeKey, Date.now());

  let downloaded;
  try {
    downloaded = await bytesFrom(imageUrl);
  } catch {
    toast("Couldn't download that Flow image.", false);
    return;
  }
  if (downloaded.buffer.byteLength < 5000) {
    toast("That image looked too small to be a mockup.", false);
    return;
  }

  const result = await chrome.runtime.sendMessage({
    type: "kanu:commit",
    payload: {
      flowProject: project,
      prompt: readPrompt(tile),
      flowMediaId: id,
      favoritedAt: new Date().toISOString(),
      mime: downloaded.mime,
      imageBase64: toBase64(downloaded.buffer),
    },
  });
  if (result?.ok && result.duplicate) toast("Already in the gallery.", true);
  else if (result?.ok) toast("Saved to the gallery.", true);
  else toast(result?.error || "Couldn't save that favorite. I'll retry.", false);
}

document.addEventListener(
  "click",
  (event) => {
    const control = favoriteControl(event.target);
    if (!control || favoriteOn(control) === true) return;
    armedUntil = Date.now() + 2000;
    window.setTimeout(() => {
      if (favoriteOn(control) === true) void capture(control);
    }, 150);
  },
  true,
);

const observer = new MutationObserver((mutations) => {
  if (Date.now() > armedUntil) return;
  for (const mutation of mutations) {
    if (!(mutation.target instanceof Element)) continue;
    const control = favoriteControl(mutation.target);
    if (!control) continue;
    if (mutation.attributeName === "aria-pressed" && mutation.oldValue !== "true" && favoriteOn(control) === true) {
      void capture(control);
    }
  }
});

observer.observe(document.documentElement, {
  subtree: true,
  attributes: true,
  attributeOldValue: true,
  attributeFilter: ["aria-pressed", "aria-checked", "aria-label", "data-state"],
});

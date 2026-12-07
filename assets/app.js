const THEME_LABELS = { "vanguard-outdoors": "Vanguard Outdoors", vertice: "Vertice", "terra-forma": "Terra Forma", other: "Other" };
const TYPE_LABELS = {
  homepage: "Homepage",
  collection: "Shop / Collection",
  product: "Product page",
  cart: "Cart",
  checkout: "Checkout",
  "fit-guide": "Fit guide",
  about: "About",
  journal: "Journal",
  faq: "FAQ",
  contact: "Contact",
  search: "Search results",
  account: "Account / login",
  "not-found": "404 page",
  policies: "Policies",
  untagged: "Untagged",
};
const HEARTS_KEY = "kanu-hearts";

const state = {
  mockups: [],
  theme: "vanguard-outdoors",
  type: "all",
  heartedOnly: false,
  hearts: new Set(),
  lightbox: -1,
};

const grid = document.getElementById("grid");
const count = document.getElementById("count");
const status = document.getElementById("status");
const heartedButton = document.getElementById("hearted");
const lightbox = document.getElementById("lightbox");
const toast = document.getElementById("toast");
let toastTimer = 0;

function loadHearts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HEARTS_KEY) || "[]");
    state.hearts = new Set(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
  } catch {
    state.hearts = new Set();
  }
}

function saveHearts() {
  localStorage.setItem(HEARTS_KEY, JSON.stringify([...state.hearts]));
}

function loadHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const theme = params.get("theme");
  const type = params.get("type") === "catalog" ? "collection" : params.get("type");
  if (theme && THEME_LABELS[theme]) state.theme = theme;
  if (type === "all" || TYPE_LABELS[type]) state.type = type || "all";
  if (params.get("hearted") === "1") state.heartedOnly = true;
}

function syncHash() {
  const params = new URLSearchParams();
  params.set("theme", state.theme);
  params.set("type", state.type);
  if (state.heartedOnly) params.set("hearted", "1");
  const next = `#${params.toString()}`;
  if (window.location.hash !== next) history.replaceState(null, "", next);
}

function visible() {
  return state.mockups.filter((item) => {
    if (item.theme !== state.theme) return false;
    if (state.type !== "all" && item.pageType !== state.type) return false;
    if (state.heartedOnly && !state.hearts.has(item.path)) return false;
    return true;
  });
}

function heartedItems() {
  return state.mockups.filter((item) => state.hearts.has(item.path));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function heartButton(path, className) {
  const on = state.hearts.has(path);
  return `<button class="${className}${on ? " active" : ""}" type="button" data-heart="${esc(path)}" aria-pressed="${on}" aria-label="${on ? "Remove heart" : "Heart"}">
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 20s-7-4.4-9.2-8.3C1 8.8 1.5 5.6 4.2 4.4 6.3 3.4 8.5 4.2 12 7.4c3.5-3.2 5.7-4 7.8-3 2.7 1.2 3.2 4.4 1.4 7.3C19 15.6 12 20 12 20z"></path></svg>
  </button>`;
}

function render() {
  document.querySelectorAll("[data-theme]").forEach((button) => {
    const on = button.dataset.theme === state.theme;
    button.classList.toggle("active", on);
    button.setAttribute("aria-selected", on ? "true" : "false");
  });
  const inTheme = state.mockups.filter((item) => {
    if (item.theme !== state.theme) return false;
    if (state.heartedOnly && !state.hearts.has(item.path)) return false;
    return true;
  });
  document.querySelectorAll("[data-type]").forEach((button) => {
    const type = button.dataset.type;
    button.classList.toggle("active", type === state.type);
    const empty = type !== "all" && !inTheme.some((item) => item.pageType === type);
    button.classList.toggle("dimmed", empty);
    button.setAttribute("aria-disabled", empty ? "true" : "false");
  });
  const hearts = heartedItems();
  heartedButton.classList.toggle("active", state.heartedOnly);
  heartedButton.setAttribute("aria-pressed", state.heartedOnly ? "true" : "false");
  heartedButton.textContent = `Hearted (${hearts.length})`;

  const items = visible();
  count.textContent = `${items.length} mockup${items.length === 1 ? "" : "s"}`;
  if (!items.length) {
    const label = THEME_LABELS[state.theme];
    grid.innerHTML = `<p class="empty">${state.heartedOnly ? "Nothing hearted in this view." : `No ${label} mockups yet.`}</p>`;
  } else {
    grid.innerHTML = items
      .map(
        (item) => `<article class="card">
          <button class="shot" type="button" data-open="${esc(item.path)}">
            <img src="${esc(item.path)}" alt="${esc(THEME_LABELS[item.theme] || item.theme)} ${esc(TYPE_LABELS[item.pageType] || item.pageType)} mockup" />
          </button>
          <div class="card-foot">
            <div class="card-meta">
              <div class="card-type">${esc(TYPE_LABELS[item.pageType] || item.pageType)}</div>
              <div class="card-date">${formatDate(item.favoritedAt)}</div>
            </div>
            ${heartButton(item.path, "heart")}
          </div>
        </article>`,
      )
      .join("");
  }
  updateLightbox();
  syncHash();
}

function formatDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!match) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function openLightbox(path) {
  const items = visible();
  const index = items.findIndex((item) => item.path === path);
  if (index < 0) return;
  state.lightbox = index;
  lightbox.hidden = false;
  lightbox.classList.add("open");
  updateLightbox();
  document.getElementById("lb-close").focus();
}

function closeLightbox() {
  state.lightbox = -1;
  lightbox.classList.remove("open");
  lightbox.hidden = true;
}

function stepLightbox(delta) {
  const items = visible();
  if (!items.length || state.lightbox < 0) return;
  state.lightbox = (state.lightbox + delta + items.length) % items.length;
  updateLightbox();
}

function updateLightbox() {
  const items = visible();
  if (state.lightbox < 0) return;
  if (!items.length) {
    closeLightbox();
    return;
  }
  if (state.lightbox >= items.length) state.lightbox = 0;
  const item = items[state.lightbox];
  document.getElementById("lb-img").src = item.path;
  document.getElementById("lb-img").alt = `${THEME_LABELS[item.theme]} ${TYPE_LABELS[item.pageType]} mockup`;
  document.getElementById("lb-title").textContent = `${THEME_LABELS[item.theme]} · ${TYPE_LABELS[item.pageType]} · ${formatDate(item.favoritedAt)}`;
  document.getElementById("lb-prompt").textContent = item.prompt || "No prompt was saved with this one.";
  const heart = document.getElementById("lb-heart");
  const on = state.hearts.has(item.path);
  heart.classList.toggle("active", on);
  heart.textContent = on ? "Hearted" : "Heart";
  heart.setAttribute("aria-pressed", on ? "true" : "false");
}

function toggleHeart(path) {
  if (state.hearts.has(path)) state.hearts.delete(path);
  else state.hearts.add(path);
  saveHearts();
  render();
}

async function copyShortlist() {
  const items = heartedItems();
  if (!items.length) {
    showToast("Heart a mockup first");
    return;
  }
  const body = items
    .map((item) => {
      const file = item.path.split("/").pop();
      const link = new URL(item.path, window.location.href).href;
      return `${THEME_LABELS[item.theme]} · ${TYPE_LABELS[item.pageType]} · ${file}\n${link}`;
    })
    .join("\n\n");
  const text = `Kanu Goods shortlist\n\n${body}`;
  try {
    await navigator.clipboard.writeText(text);
    showToast("Shortlist copied");
  } catch {
    showToast("Couldn't copy the shortlist");
  }
}

document.addEventListener("click", (event) => {
  const theme = event.target.closest("[data-theme]");
  if (theme) {
    state.theme = theme.dataset.theme;
    state.lightbox = -1;
    closeLightbox();
    render();
    return;
  }
  const type = event.target.closest("[data-type]");
  if (type) {
    state.type = type.dataset.type;
    state.lightbox = -1;
    closeLightbox();
    render();
    return;
  }
  const open = event.target.closest("[data-open]");
  if (open) {
    openLightbox(open.dataset.open);
    return;
  }
  const heart = event.target.closest("[data-heart]");
  if (heart) {
    toggleHeart(heart.dataset.heart);
  }
});

heartedButton.addEventListener("click", () => {
  state.heartedOnly = !state.heartedOnly;
  state.lightbox = -1;
  closeLightbox();
  render();
});
document.getElementById("copy").addEventListener("click", () => void copyShortlist());
document.getElementById("lb-close").addEventListener("click", closeLightbox);
document.getElementById("lb-prev").addEventListener("click", () => stepLightbox(-1));
document.getElementById("lb-next").addEventListener("click", () => stepLightbox(1));
document.getElementById("lb-heart").addEventListener("click", () => {
  const items = visible();
  const item = items[state.lightbox];
  if (item) toggleHeart(item.path);
});
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (event) => {
  if (state.lightbox < 0) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") stepLightbox(-1);
  if (event.key === "ArrowRight") stepLightbox(1);
});
window.addEventListener("hashchange", () => {
  loadHash();
  render();
});

loadHearts();
loadHash();

fetch("manifest.json", { cache: "no-cache" })
  .then((response) => {
    if (!response.ok) throw new Error("missing");
    return response.json();
  })
  .then((data) => {
    const list = Array.isArray(data) ? data : data.mockups;
    state.mockups = (Array.isArray(list) ? list : []).slice().sort((a, b) => {
      return String(b.favoritedAt || "").localeCompare(String(a.favoritedAt || "")) || String(b.path).localeCompare(String(a.path));
    });
    status.hidden = true;
    render();
  })
  .catch(() => {
    status.hidden = false;
    status.textContent = "Couldn't load manifest.json. If you opened this file directly, use GitHub Pages or a local web server.";
    count.textContent = "0 mockups";
  });

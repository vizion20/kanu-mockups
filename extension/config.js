// Theme mapping lives in project.js. A Flow project name must start with
// "Kanu". After lowercasing and stripping spaces, dashes, and underscores,
// "vanguard" maps to vanguard-outdoors, "vertice" to vertice, and
// "terraforma" (including "Terra Forma") to terra-forma. Other Kanu
// projects are saved under "other".
// Selectors for the signed-in Google Flow editor at flow.google.com
// (labs.google/fx/tools/flow redirects there). If a favorite click is missed
// after a Flow update, change the selectors here.
globalThis.KANU_FLOW = {
  // Exact aria-label, compared case-insensitively in content.js.
  favoriteButtonSelector: "button[aria-label]",
  isFavoriteLabel(label) {
    return /^favorite$/i.test(String(label || "").trim());
  },
  isUnfavoriteLabel(label) {
    return /^remove favorite$/i.test(String(label || "").trim());
  },
  confirmMs: 500,
  tileSelectors: "flow-image-tile, flow-grid-tile-container, flow-tile-container",
  tileImageSelector: "img[data-media-id], img.image",
  detailImageSelector: "img.read-only-image",
  detailClickableSelector: "img.image.clickable[data-media-id], img.image.clickable, img.image[data-media-id]",
  mediaIdAttribute: "data-media-id",
  promptTextSelector: "flow-expandable-prompt .prompt-text .text-part",
  filmstripPromptSelector:
    "flow-filmstrip button[aria-label], [class*='filmstrip'] button[aria-label], [role='listbox'] button[aria-label]",
  headerTitleSelector:
    ".header-title-heading, [header-title-heading], h1.header-title-heading, [class*='header-title-heading']",
  editIdFromUrl(href) {
    try {
      const match = new URL(href, location.href).pathname.match(/\/project\/[^/]+\/edit\/([^/]+)\/?$/);
      return match ? match[1] : "";
    } catch {
      return "";
    }
  },
};

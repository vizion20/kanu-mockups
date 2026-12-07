// Selectors for the signed-in Google Flow editor (labs.google/fx/tools/flow
// and flow.google.com). The public marketing page does not include that DOM.
// If a favorite click is missed after a Flow update, change the selectors here.
globalThis.KANU_FLOW = {
  favoriteSelectors: [
    '[aria-label*="favorite" i]',
    '[aria-label*="favourite" i]',
    '[title*="favorite" i]',
    '[title*="favourite" i]',
    '[data-testid*="favorite" i]',
    '[data-testid*="favourite" i]',
  ],
  promptSelectors: [
    '[data-testid*="prompt" i]',
    '[aria-label*="prompt" i]',
    "textarea",
    '[contenteditable="true"]',
  ],
  projectSelectors: ['[data-testid*="project" i]', "header h1", "h1"],
  mediaIdAttributes: ["data-media-id", "data-id", "data-asset-id", "data-item-id"],
  mediaIdParams: ["mediaId", "media", "artifactId", "assetId", "id"],
  fullResUrl(url) {
    try {
      const parsed = new URL(url, location.href);
      parsed.pathname = parsed.pathname.replace(/=s\d+(?:-[a-z0-9-]+)?$/i, "=s0");
      parsed.searchParams.delete("w");
      parsed.searchParams.delete("h");
      return parsed.href;
    } catch {
      return url;
    }
  },
};

const { createHash } = require("node:crypto");
const { readdirSync, readFileSync, statSync, writeFileSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const mockupsDir = path.join(root, "mockups");
const themes = ["vanguard-outdoors", "vertice", "terra-forma", "other"];
const pageTypes = ["homepage", "collection", "product", "cart", "checkout", "fit-guide", "about", "journal", "faq", "contact", "search", "account", "not-found", "policies", "untagged"];
const fileName = /^(\d{4}-\d{2}-\d{2})-\d{2,}\.(png|jpg|jpeg|webp)$/i;

function readSidecar(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function text(value) {
  return typeof value === "string" ? value : "";
}

const mockups = [];

for (const theme of themes) {
  for (const pageType of pageTypes) {
    const dir = path.join(mockupsDir, theme, pageType);
    let names = [];
    try {
      if (!statSync(dir).isDirectory()) continue;
      names = readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const match = fileName.exec(name);
      if (!match) continue;
      const imagePath = `mockups/${theme}/${pageType}/${name}`;
      const absolute = path.join(dir, name);
      const sidecar = readSidecar(absolute.replace(/\.[^.]+$/, ".json"));
      const favorited = text(sidecar.favoritedAt);
      const favoritedAt = Number.isNaN(Date.parse(favorited))
        ? `${match[1]}T12:00:00.000Z`
        : new Date(favorited).toISOString();
      const bytes = readFileSync(absolute);
      mockups.push({
        path: imagePath,
        theme,
        pageType,
        prompt: text(sidecar.prompt),
        flowProject: text(sidecar.flowProject),
        favoritedAt,
        flowMediaId: text(sidecar.flowMediaId),
        contentHash: createHash("sha256").update(bytes).digest("hex"),
      });
    }
  }
}

mockups.sort((a, b) => b.favoritedAt.localeCompare(a.favoritedAt) || b.path.localeCompare(a.path));
writeFileSync(path.join(root, "manifest.json"), `${JSON.stringify({ mockups }, null, 2)}\n`);
console.log(`manifest.json: ${mockups.length} mockup${mockups.length === 1 ? "" : "s"}`);

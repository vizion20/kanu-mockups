// Title parsing and theme mapping for Google Flow project names.
// Works in Chrome (content script / service worker) and in Node tests.
(function (root) {
  function projectNameFromTitle(title) {
    const raw = String(title || "").trim();
    const match = raw.match(/^Google\s+Flow\s*[-–—:|]\s*(.*)$/i);
    if (match) return match[1].trim();
    return raw;
  }

  function isKanuProject(name) {
    return /^kanu\b/i.test(String(name || "").trim());
  }

  function themeFromProject(name) {
    if (!isKanuProject(name)) return null;
    const normalized = String(name)
      .toLowerCase()
      .replace(/[-–—_\s]+/g, "");
    if (normalized.includes("vanguard")) return "vanguard-outdoors";
    if (normalized.includes("vertice")) return "vertice";
    if (normalized.includes("terraforma")) return "terra-forma";
    return "other";
  }

  const PAGE_TYPE_SLUGS = [
    "homepage",
    "collection",
    "product",
    "cart",
    "checkout",
    "fit-guide",
    "about",
    "journal",
    "faq",
    "contact",
    "search",
    "account",
    "not-found",
    "policies",
    "untagged",
  ];
  const PAGE_TYPE_ALIASES = { catalog: "collection" };
  const PAGE_TYPE_KEYWORDS = [
    ["fit-guide", ["fit guide", "sizing", "size guide", "measure", "measurement"]],
    ["journal", ["journal", "blog", "article"]],
    ["about", ["about", "our story", "brand story"]],
    ["checkout", ["checkout", "payment page"]],
    ["cart", ["cart", "shopping bag"]],
    ["account", ["account", "login", "sign in", "order history"]],
    ["not-found", ["404", "not found", "error page"]],
    ["search", ["search results", "search page"]],
    ["policies", ["policy", "policies", "shipping and returns", "terms", "privacy"]],
    ["faq", ["faq", "questions"]],
    ["contact", ["contact"]],
    ["product", ["product page", "pdp", "product detail"]],
    ["collection", ["collection", "catalog", "shop all", "category", "product grid"]],
    ["homepage", ["homepage", "home page", "landing"]],
  ];

  function keywordMatches(text, keyword) {
    if (keyword.includes(" ")) return text.includes(keyword);
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(text);
  }

  function inferPageType(prompt) {
    const raw = String(prompt || "");
    const tag = raw.match(/\[page:\s*([a-z0-9-]+)\]/i);
    if (tag) {
      const slug = tag[1].toLowerCase();
      if (PAGE_TYPE_ALIASES[slug]) return PAGE_TYPE_ALIASES[slug];
      if (PAGE_TYPE_SLUGS.includes(slug)) return slug;
    }
    const text = raw.toLowerCase();
    for (const [slug, keywords] of PAGE_TYPE_KEYWORDS) {
      if (keywords.some((keyword) => keywordMatches(text, keyword))) return slug;
    }
    return "untagged";
  }

  const api = {
    projectNameFromTitle,
    isKanuProject,
    themeFromProject,
    inferPageType,
  };

  root.KANU_PROJECT = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

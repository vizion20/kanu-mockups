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
      .replace(/[-–—\s]+/g, "");
    if (normalized.includes("terraforma")) return "terraforma";
    if (normalized.includes("theme2")) return "theme-2";
    if (normalized.includes("james")) return "james";
    return "other";
  }

  function inferPageType(prompt) {
    const text = String(prompt || "").toLowerCase();
    if (/\bhome\s*page\b|\bhomepage\b|\blanding page\b/.test(text)) return "homepage";
    if (/\bcatalog\b|\bcollection\b|\bcategory page\b|\bshop all\b|\bproduct grid\b/.test(text)) return "catalog";
    if (/\bproduct page\b|\bpdp\b|\bbuy box\b|\badd to (cart|bag)\b|\bproduct\b/.test(text)) return "product";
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

const assert = require("node:assert/strict");
const { projectNameFromTitle, isKanuProject, themeFromProject } = require("../extension/project.js");

function check(title, expectedName, expectedKanu, expectedTheme) {
  const name = projectNameFromTitle(title);
  assert.equal(name, expectedName, `name for ${JSON.stringify(title)}`);
  assert.equal(isKanuProject(name), expectedKanu, `kanu for ${JSON.stringify(name)}`);
  assert.equal(themeFromProject(name), expectedTheme, `theme for ${JSON.stringify(name)}`);
}

check("Google Flow - Kanu – Terraforma", "Kanu – Terraforma", true, "terraforma");
check("Google Flow - Kanu – Theme 2", "Kanu – Theme 2", true, "theme-2");
check("Google Flow - Kanu – James", "Kanu – James", true, "james");
check("Google Flow — Kanu – Terraforma", "Kanu – Terraforma", true, "terraforma");
check("Google Flow - Kanu-Terraforma", "Kanu-Terraforma", true, "terraforma");
check("Google Flow - kanu theme 2", "kanu theme 2", true, "theme-2");
check("Google Flow - Kanu  Theme   2", "Kanu  Theme   2", true, "theme-2");
check("Google Flow - KANU – JAMES", "KANU – JAMES", true, "james");
check("Google Flow - Kanu – New Look", "Kanu – New Look", true, "other");
check("Google Flow - Kanu", "Kanu", true, "other");
check("Google Flow - Outdoor RV Concepts", "Outdoor RV Concepts", false, null);
check("Google Flow", "Google Flow", false, null);
check("  Google Flow - Kanu – Terraforma  ", "Kanu – Terraforma", true, "terraforma");

assert.equal(themeFromProject("Kanu – Terraforma"), "terraforma");
assert.equal(themeFromProject("not kanu terraforma"), null);
assert.equal(isKanuProject("Kanugoods"), false);
assert.equal(isKanuProject("Kanu Goods"), true);

console.log("ok: title parsing and theme mapping");

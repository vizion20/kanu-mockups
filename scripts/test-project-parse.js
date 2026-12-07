const assert = require("node:assert/strict");
const { projectNameFromTitle, isKanuProject, themeFromProject, inferPageType } = require("../extension/project.js");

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


assert.equal(inferPageType('A homepage hero [page:fit-guide]'), "fit-guide");
assert.equal(inferPageType("[page:catalog] product page"), "collection");
assert.equal(inferPageType("[page:checkout] product page"), "checkout");
assert.equal(inferPageType("[page:unknown] homepage"), "homepage");
assert.equal(inferPageType("cart page for product"), "cart");
assert.equal(inferPageType("checkout and cart"), "checkout");
assert.equal(inferPageType("payment page"), "checkout");
assert.equal(inferPageType("shopping bag"), "cart");
assert.equal(inferPageType("sign in or account"), "account");
assert.equal(inferPageType("order history"), "account");
assert.equal(inferPageType("a 404 page"), "not-found");
assert.equal(inferPageType("not found"), "not-found");
assert.equal(inferPageType("error page"), "not-found");
assert.equal(inferPageType("search results for jackets"), "search");
assert.equal(inferPageType("search page"), "search");
assert.equal(inferPageType("shipping and returns"), "policies");
assert.equal(inferPageType("privacy policy"), "policies");
assert.equal(inferPageType("FAQ"), "faq");
assert.equal(inferPageType("common questions"), "faq");
assert.equal(inferPageType("contact us"), "contact");
assert.equal(inferPageType("product page"), "product");
assert.equal(inferPageType("pdp"), "product");
assert.equal(inferPageType("product detail"), "product");
assert.equal(inferPageType("product grid"), "collection");
assert.equal(inferPageType("catalog"), "collection");
assert.equal(inferPageType("shop all"), "collection");
assert.equal(inferPageType("fit guide for the product page"), "fit-guide");
assert.equal(inferPageType("journal article"), "journal");
assert.equal(inferPageType("our story"), "about");
assert.equal(inferPageType("homepage hero"), "homepage");
assert.equal(inferPageType("landing"), "homepage");
assert.equal(inferPageType("SAMPLE extension commit self-test"), "untagged");

console.log("ok: title parsing, theme mapping, and page-type inference");

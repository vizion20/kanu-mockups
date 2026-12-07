const assert = require("node:assert/strict");
const { projectNameFromTitle, isKanuProject, themeFromProject, inferPageType } = require("../extension/project.js");

function check(title, expectedName, expectedKanu, expectedTheme) {
  const name = projectNameFromTitle(title);
  assert.equal(name, expectedName, `name for ${JSON.stringify(title)}`);
  assert.equal(isKanuProject(name), expectedKanu, `kanu for ${JSON.stringify(name)}`);
  assert.equal(themeFromProject(name), expectedTheme, `theme for ${JSON.stringify(name)}`);
}

check("Google Flow - Kanu Vanguard Outdoors", "Kanu Vanguard Outdoors", true, "vanguard-outdoors");
check("Google Flow - kanu - vertice", "kanu - vertice", true, "vertice");
check("Google Flow - Kanu Terra Forma", "Kanu Terra Forma", true, "terra-forma");
check("Google Flow - kanu terraforma", "kanu terraforma", true, "terra-forma");
check("Google Flow — Kanu – Terra Forma", "Kanu – Terra Forma", true, "terra-forma");
check("Google Flow - Kanu Vanguard_Outdoors", "Kanu Vanguard_Outdoors", true, "vanguard-outdoors");
check("Google Flow - Kanu mockups", "Kanu mockups", true, "other");
check("Google Flow - Kanu", "Kanu", true, "other");
check("Google Flow - Outdoor RV Concepts", "Outdoor RV Concepts", false, null);
check("Google Flow", "Google Flow", false, null);
check("  Google Flow - Kanu Vertice  ", "Kanu Vertice", true, "vertice");

assert.equal(themeFromProject("Kanu Vanguard Outdoors"), "vanguard-outdoors");
assert.equal(themeFromProject("kanu - vertice"), "vertice");
assert.equal(themeFromProject("Kanu Terra Forma"), "terra-forma");
assert.equal(themeFromProject("kanu terraforma"), "terra-forma");
assert.equal(themeFromProject("Kanu mockups"), "other");
assert.equal(themeFromProject("Old project"), null);
assert.equal(themeFromProject("not kanu vanguard"), null);
assert.equal(isKanuProject("Kanugoods"), false);
assert.equal(isKanuProject("Kanu Goods"), true);
assert.equal(themeFromProject("Kanu Goods"), "other");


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

const assert = require("node:assert/strict");
const { themeFromProject, inferPageType } = require("../extension/project.js");
const github = require("../extension/github-commit.js");

const REPO = "vizion20/kanu-mockups";
const MEDIA_ID = "kanu-extension-selftest";
const PROMPT = "SAMPLE extension commit self-test. Delete this placeholder.";

function tinyPng() {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
    "base64",
  );
}

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

async function cleanup(token, path) {
  const sidecarPath = path.replace(/\.[^.]+$/, ".json");
  for (const filePath of [path, sidecarPath]) {
    const file = await github.getContents(token, REPO, filePath);
    if (file?.sha) {
      await github.deleteFile(token, REPO, filePath, file.sha, `Remove self-test ${filePath}`);
    }
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const manifestFile = await github.getContents(token, REPO, "manifest.json");
    const mockups = github.parseManifest(manifestFile?.text || "").filter((row) => {
      if (path && row.path === path) return false;
      if (row.flowMediaId === MEDIA_ID) return false;
      if (String(row.prompt || "").includes("extension commit self-test")) return false;
      return true;
    });
    try {
      await github.putFile(
        token,
        REPO,
        "manifest.json",
        new TextEncoder().encode(`${JSON.stringify({ mockups }, null, 2)}\n`),
        "Remove self-test entry from manifest",
        manifestFile?.sha || null,
      );
      return;
    } catch (error) {
      if ((error.status === 409 || error.status === 422) && attempt < 4) continue;
      throw error;
    }
  }
}

async function main() {
  const token = process.env.KANU_MOCKUPS_GITHUB_TOKEN;
  if (!token) {
    console.error("KANU_MOCKUPS_GITHUB_TOKEN is not set");
    process.exit(1);
  }

  const bytes = tinyPng();
  const item = {
    flowProject: "Kanu – New Look",
    prompt: PROMPT,
    flowMediaId: MEDIA_ID,
    favoritedAt: new Date().toISOString(),
    mime: "image/png",
    imageBase64: bytesToBase64(bytes),
  };

  assert.equal(themeFromProject(item.flowProject), "other");
  assert.equal(inferPageType(item.prompt), "untagged");

  let result;
  try {
    result = await github.commitMockup({
      token,
      repo: REPO,
      item,
      themeFromProject,
      inferPageType,
    });
    assert.equal(result.ok, true, "commit should succeed");
    assert.ok(result.path, "commit should return a path");
    assert.match(result.path, /^mockups\/other\/untagged\/\d{4}-\d{2}-\d{2}-\d{2}\.png$/);

    const image = await github.getContents(token, REPO, result.path);
    assert.ok(image?.sha, "image should exist on GitHub");
    const sidecar = await github.getContents(token, REPO, result.sidecarPath);
    assert.ok(sidecar?.text.includes(MEDIA_ID), "sidecar should include the media id");
    const manifest = await github.getContents(token, REPO, "manifest.json");
    const mockups = github.parseManifest(manifest.text);
    assert.ok(mockups.some((row) => row.path === result.path), "manifest should list the image");
    console.log("ok: commit path wrote", result.path);
  } finally {
    if (result?.path) {
      await cleanup(token, result.path);
      const gone = await github.getContents(token, REPO, result.path);
      assert.equal(gone, null, "test image should be deleted");
      const manifest = await github.getContents(token, REPO, "manifest.json");
      const mockups = github.parseManifest(manifest.text);
      assert.equal(
        mockups.some((row) => row.flowMediaId === MEDIA_ID || row.path === result.path),
        false,
        "manifest should no longer list the self-test",
      );
      console.log("ok: removed self-test entry");
    }
  }
}

main().catch((error) => {
  console.error("commit self-test failed:", error.status || "", error.message);
  process.exit(1);
});

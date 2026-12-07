// GitHub Contents API helpers used by the extension background and by Node tests.
(function (root) {
  const BRANCH = "main";

  function sniff(bytes) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
    if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
      return "webp";
    }
    return null;
  }

  function encodePath(filePath) {
    return filePath.split("/").map(encodeURIComponent).join("/");
  }

  function bytesToBase64(bytes) {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = atob(String(value || "").replace(/\n/g, ""));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }

  function base64ToText(value) {
    return new TextDecoder().decode(base64ToBytes(value));
  }

  async function sha256(bytes) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
  }

  async function github(token, apiPath, init = {}) {
    return fetch(`https://api.github.com${apiPath}`, {
      cache: "no-store",
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "kanu-goods-gallery",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.headers || {}),
      },
    });
  }

  async function fail(response, label) {
    let message = "";
    try {
      const body = await response.json();
      message = body.message || "";
    } catch {
      message = "";
    }
    throw httpError(response.status, message || `${label} (HTTP ${response.status})`);
  }

  async function getContents(token, repo, filePath) {
    const response = await github(token, `/repos/${repo}/contents/${encodePath(filePath)}?ref=${BRANCH}&t=${Date.now()}`);
    if (response.status === 404) return null;
    if (!response.ok) await fail(response, "Could not read GitHub.");
    const data = await response.json();
    if (Array.isArray(data)) return { sha: null, text: "", names: data.map((entry) => entry.name) };
    return {
      sha: data.sha,
      text: data.content ? base64ToText(data.content) : "",
      names: null,
    };
  }

  async function putFile(token, repo, filePath, bytes, message, sha) {
    const payload = { message, content: bytesToBase64(bytes), branch: BRANCH };
    if (sha) payload.sha = sha;
    const response = await github(token, `/repos/${repo}/contents/${encodePath(filePath)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    if (!response.ok) await fail(response, "Could not write to GitHub.");
    return response.json();
  }

  async function deleteFile(token, repo, filePath, sha, message) {
    const response = await github(token, `/repos/${repo}/contents/${encodePath(filePath)}`, {
      method: "DELETE",
      body: JSON.stringify({ message, sha, branch: BRANCH }),
    });
    if (!response.ok) await fail(response, "Could not delete from GitHub.");
  }

  function parseManifest(text) {
    if (!text) return [];
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.mockups;
    if (!Array.isArray(list)) throw new Error("manifest.json is not a list.");
    return list;
  }

  function nextSequence(names, date) {
    const pattern = new RegExp(`^${date}-(\\d+)\\.(png|jpg|jpeg|webp)$`, "i");
    let max = 0;
    for (const name of names) {
      const match = pattern.exec(name);
      if (match) max = Math.max(max, Number(match[1]));
    }
    return max + 1;
  }

  function friendly(error) {
    const status = error?.status;
    if (status === 401) return { retry: false, error: "The GitHub token was rejected. Check the extension options." };
    if (status === 403) return { retry: false, error: "That token cannot write to the repo." };
    if (status === 404) return { retry: false, error: "That GitHub repo was not found." };
    return { retry: true, error: error?.message ? `GitHub error: ${error.message}` : "Couldn't reach GitHub. I'll retry." };
  }

  async function commitMockup({ token, repo, item, themeFromProject, inferPageType }) {
    const trimmedToken = String(token || "").trim();
    const trimmedRepo = String(repo || "").trim();
    if (!trimmedToken || !/^[\w.-]+\/[\w.-]+$/.test(trimmedRepo)) {
      return { ok: false, retry: false, error: "Add the GitHub token and repo in the extension options." };
    }
    const bytes = base64ToBytes(item.imageBase64);
    const ext = sniff(bytes);
    if (!ext) return { ok: false, retry: false, error: "That file is not a PNG, JPEG, or WebP." };
    const theme = themeFromProject(item.flowProject);
    if (!theme) {
      return { ok: false, retry: false, error: "Not a Kanu project — skipped" };
    }
    const contentHash = item.contentHash || (await sha256(bytes));
    item.contentHash = contentHash;

    const pageType = inferPageType(item.prompt);
    const favoritedAt = Number.isNaN(Date.parse(item.favoritedAt)) ? new Date().toISOString() : new Date(item.favoritedAt).toISOString();
    const date = favoritedAt.slice(0, 10);

    let manifestFile = await getContents(trimmedToken, trimmedRepo, "manifest.json");
    let mockups = parseManifest(manifestFile?.text || "");
    const duplicate = mockups.find((entry) => {
      if (item.flowMediaId && entry.flowMediaId === item.flowMediaId) return true;
      if (entry.contentHash === contentHash) return true;
      return false;
    });
    if (duplicate) return { ok: true, duplicate: true, path: duplicate.path };

    let imagePath = item.committedPath || "";
    if (!imagePath) {
      const folder = `mockups/${theme}/${pageType}`;
      const listing = await getContents(trimmedToken, trimmedRepo, folder);
      const names = listing?.names || [];
      let extra = 0;
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const sequence = String(nextSequence(names, date) + extra).padStart(2, "0");
        imagePath = `${folder}/${date}-${sequence}.${ext}`;
        try {
          await putFile(trimmedToken, trimmedRepo, imagePath, bytes, `Add mockup ${imagePath}`, null);
          item.committedPath = imagePath;
          break;
        } catch (error) {
          if (error.status === 422 || error.status === 409) {
            extra += 1;
            continue;
          }
          throw error;
        }
      }
      if (!item.committedPath) throw httpError(409, "Could not pick a free filename.");
    }

    const sidecarPath = imagePath.replace(/\.[^.]+$/, ".json");
    const sidecar = `${JSON.stringify(
      {
        theme,
        pageType,
        prompt: item.prompt || "",
        flowProject: item.flowProject,
        flowMediaId: item.flowMediaId || "",
        favoritedAt,
        syncedAt: new Date().toISOString(),
        contentHash,
      },
      null,
      2,
    )}\n`;
    const sidecarFile = await getContents(trimmedToken, trimmedRepo, sidecarPath);
    if (!sidecarFile) {
      await putFile(trimmedToken, trimmedRepo, sidecarPath, new TextEncoder().encode(sidecar), `Add sidecar ${sidecarPath}`, null);
    }

    const entry = {
      path: imagePath,
      theme,
      pageType,
      prompt: item.prompt || "",
      flowProject: item.flowProject,
      favoritedAt,
      flowMediaId: item.flowMediaId || "",
      contentHash,
    };

    for (let attempt = 0; attempt < 8; attempt += 1) {
      manifestFile = await getContents(trimmedToken, trimmedRepo, "manifest.json");
      mockups = parseManifest(manifestFile?.text || "");
      if (!mockups.some((row) => row.path === imagePath)) mockups.push(entry);
      mockups.sort((a, b) => String(b.favoritedAt).localeCompare(String(a.favoritedAt)) || String(b.path).localeCompare(String(a.path)));
      try {
        await putFile(
          trimmedToken,
          trimmedRepo,
          "manifest.json",
          new TextEncoder().encode(`${JSON.stringify({ mockups }, null, 2)}\n`),
          `List ${imagePath}`,
          manifestFile?.sha || null,
        );
        return { ok: true, duplicate: false, path: imagePath, sidecarPath, theme, pageType, contentHash };
      } catch (error) {
        if ((error.status === 409 || error.status === 422) && attempt < 7) {
          await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1) + Math.random() * 400));
          continue;
        }
        throw error;
      }
    }
    throw httpError(409, "Could not update manifest.json.");
  }

  const api = {
    BRANCH,
    sniff,
    encodePath,
    bytesToBase64,
    base64ToBytes,
    sha256,
    getContents,
    putFile,
    deleteFile,
    parseManifest,
    nextSequence,
    friendly,
    commitMockup,
  };

  root.KANU_GITHUB = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

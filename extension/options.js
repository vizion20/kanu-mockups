const tokenInput = document.querySelector("#token");
const repoInput = document.querySelector("#repo");
const status = document.querySelector("#status");
const queue = document.querySelector("#queue");

function showQueue(items) {
  const waiting = Array.isArray(items) ? items.length : 0;
  queue.textContent = waiting
    ? `${waiting} favorite${waiting === 1 ? "" : "s"} waiting to upload.`
    : "Nothing waiting to upload.";
}

async function load() {
  const data = await chrome.storage.local.get({
    settings: { token: "", repo: "vizion20/kanu-mockups" },
    queue: [],
  });
  tokenInput.value = data.settings.token || "";
  repoInput.value = data.settings.repo || "vizion20/kanu-mockups";
  showQueue(data.queue);
}

document.querySelector("#save").addEventListener("click", async () => {
  const token = tokenInput.value.trim();
  const repo = repoInput.value.trim();
  if (!token) {
    status.textContent = "Paste the GitHub token.";
    return;
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    status.textContent = "The repository should look like vizion20/kanu-mockups.";
    return;
  }
  await chrome.storage.local.set({ settings: { token, repo } });
  status.textContent = "Saved on this computer.";
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.queue) showQueue(changes.queue.newValue);
});

load();

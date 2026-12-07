# Kanu Goods mockup gallery

A public page of website mockups Chris favorites in Google Flow. GitHub Pages serves this folder as-is. There is no build step and no accounts on the site.

Hearts you click in the gallery stay in this browser only. **Copy shortlist** copies the hearted mockups (theme, page type, filename, and link) so you can paste them into a note or Slack.

## Turn on GitHub Pages

The site belongs on the `main` branch of the public repo `vizion20/kanu-mockups`.

1. Open the repo on GitHub.
2. Go to **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Set the branch to **main** and the folder to **/ (root)**.
5. Save. After a minute or two, open `https://vizion20.github.io/kanu-mockups/`.

Reload the page to see a mockup the extension just saved. GitHub can take a moment to show the new file.

## Install the Flow extension

This is what copies a favorite from Google Flow into the repo.

1. On your Mac, open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Choose the `extension` folder inside this project.
5. Open **Details**, then **Extension options**.
6. Paste a GitHub token. Leave the repository as `vizion20/kanu-mockups` unless it already says that.
7. Click **Save**.

The token is a fine-grained personal access token from GitHub. Limit it to `vizion20/kanu-mockups`, and set **Contents** to **Read and write**. It stays in Chrome on this computer. It is not stored in the website.

After the extension files in this repo change, replace the files in the **same** loaded folder (do not Load unpacked into a new folder), then go to `chrome://extensions` and click **Reload** on Kanu Goods Flow favorites. That keeps the saved GitHub token.

Then open a Flow project whose name starts with **Kanu**:

- `Kanu Vanguard Outdoors`
- `Kanu Vertice`
- `Kanu Terra Forma`

A small note appears on the Flow page when a favorite is saved, when something goes wrong, or when the project name does not start with Kanu. If the upload fails, the extension keeps it and tries again.

The page type comes from the prompt, in this order: fit guide, journal, about, then checkout, cart, account, 404, search, policies, FAQ, and contact, then product page, shop / collection, and homepage. Anything else is filed as untagged. Put the page name in the prompt (e.g. "homepage", "fit guide"), or use a tag like `[page:fit-guide]`.

## Look around on your computer

From this folder:

```bash
python3 -m http.server 47231
```

Open `http://127.0.0.1:47231`. Opening `index.html` as a file will not load the list.

## Files the extension writes

```text
mockups/<theme>/<page-type>/<YYYY-MM-DD>-<NN>.<ext>
mockups/<theme>/<page-type>/<YYYY-MM-DD>-<NN>.json
manifest.json
```

`theme` is `vanguard-outdoors`, `vertice`, `terra-forma`, or `other` (a Kanu project that does not match the first three). `page-type` is one of:

- `homepage` — Homepage
- `collection` — Shop / Collection
- `product` — Product page
- `cart` — Cart
- `checkout` — Checkout
- `fit-guide` — Fit guide
- `about` — About
- `journal` — Journal
- `faq` — FAQ
- `contact` — Contact
- `search` — Search results
- `account` — Account / login
- `not-found` — 404 page
- `policies` — Policies
- `untagged` — Untagged

The date is UTC. `NN` starts at `01` for that day. The same Flow image is not added twice.

`manifest.json` is the list the page reads. If you add or delete pictures by hand, rebuild it:

```bash
node scripts/rebuild-manifest.js
```

Pictures whose prompt starts with **SAMPLE**, and the word SAMPLE on the picture, are placeholders. Delete the `.png` and the matching `.json`, then run that command.

## If a Flow favorite is missed

The extension looks for a button whose `aria-label` is exactly **Favorite**, then checks that it changes to **Remove favorite**. Those selectors live in `extension/config.js`. If Flow changes and a click does nothing, that is the file to edit. Reload the unpacked extension after you change it.

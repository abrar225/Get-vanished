# Publishing to the Chrome Web Store

This is how everyone can install the extension with one click and get updates automatically.

## 1. Developer account (once)

1. Go to https://chrome.google.com/webstore/devconsole and sign in with the Google account that should own
   the extension.
2. Accept the agreement and pay the one-time registration fee (US$5).
3. Turn on **2-Step Verification** for that Google account. Publishing is blocked without it.
4. On the **Account** page, set the publisher name and verify a contact email if asked.

## 2. The package

Run `./build.sh`. Upload **`main-character-mode-store.zip`** (it has `manifest.json` at the top level).
Do not upload the other zip or GitHub's "Download ZIP": the store rejects a manifest inside a folder.

In the dashboard: **Add new item** → **Choose file** → pick the zip → **Upload**.

## 3. Store listing tab

- **Description** (copy this):

  > Make a hand gesture and vanish from your Google Meet call in style.
  >
  > 24 gesture-triggered effects in three segments: Heroes, Anime-style and dramatic Exits. Wings of fire,
  > star gates, comet ribbons, a little saucer and more. Thumbs up brings you back.
  >
  > How to use: open the practice room, capture your empty background once, then hold a gesture or click a power.
  > Alt+Shift shortcuts work too.
  >
  > Your video is processed on your own computer and is never uploaded by the extension. Effects include
  > bright flashes; a Soft flashes setting tones them down.
  >
  > Needs a desktop Chrome browser with hardware acceleration. Not affiliated with Google.

- **Category:** Entertainment. **Language:** English.
- **Store icon:** `extension/icons/icon128.png`
- **Screenshots (1280×800):** the three files in `store/`. They show a drawn stand-in; replace them with your
  own screenshots whenever you like.
- The small promo tile (440×280) and video are optional.

## 4. Privacy tab

- **Single purpose:** `Adds gesture-triggered visual effects to your own camera in Google Meet.`
- **Host permission justification:** `Content scripts run only on https://meet.google.com/* so the extension can
  replace the outgoing camera video with the same video plus effects. All code and tracking models are bundled.`
- **Remote code:** **No, I am not using remote code.**
- **Data usage:** the extension collects and sends no user data (camera frames never leave the computer), so
  leave the data types unticked and tick the three certification boxes. This is your declaration as publisher:
  if you ever add analytics or a server, update it and `PRIVACY.md` first.
- **Privacy policy URL:** `https://github.com/abrar225/Get-vanished/blob/main/PRIVACY.md`

## 5. Distribution tab

Free, all regions. **Visibility:** *Public* (searchable) or *Unlisted* (only people with the link). Unlisted is
a good first release for friends and colleagues.

## 6. Submit

Click **Submit for review**. You can untick automatic publishing and publish by hand after approval (within 30
days). Google says most reviews finish within a few days; some take a few weeks, and new developers can get a
closer look. When it is live, share the store link shown in the dashboard. Edge users can install from the
Chrome Web Store too.

## Updating later

Raise `"version"` in `extension/manifest.json`, run `./build.sh`, upload the new store zip under **Package**,
and submit again. Installed copies update by themselves.

## Before you submit, avoid these common rejections

- Do not put film, studio, show or character names or artwork in the title, description or screenshots.
- Do not suggest that Google made or endorses it.
- Try it in a real call with a second person first: check the vanish, coming back, and your lighting.

## While you wait for review

People can install from GitHub: **Code → Download ZIP**, then **Load unpacked** on the `extension` folder
(see the README). For a single download link, create a GitHub Release tagged with the version and attach
`main-character-mode.zip`.

# Publishing PageQualis to the Chrome Web Store

Details change; confirm each step against the dashboard and developer.chrome.com/docs/webstore.

## One-time setup
1. Create a dedicated Google account for publishing. The account email cannot be changed later.
2. Turn on 2-Step Verification (publishing is blocked without it).
3. Open https://chrome.google.com/webstore/devconsole/, accept the developer agreement, pay the one-time $5 fee.
4. Set a publisher name, verify your contact email, and declare **trader / non-trader** status (EU rule).
5. Invite a second person as admin so the extension is not tied to a single login.

## Before each release
1. Replace placeholder icons; capture screenshots.
2. Host the privacy policy (docs/PRIVACY.md) at a public URL.
3. Search the Web Store and trademark registers for "PageQualis". Do not use other companies' names or logos in the listing.
4. Bump `version` in public/manifest.json and package.json (every upload needs a higher version).
5. `npm run check`, then `npm run package`.
6. Load dist/ unpacked and run the manual checklist in README.md.

## Submit
1. Dashboard > **Add new item** > upload `release/pagequalis-<version>.zip`.
2. **Store listing** tab: description, category, icon, screenshots (copy in docs/STORE_LISTING.md).
3. **Privacy** tab: single purpose, permission justifications, remote code = No, data usage certifications, privacy policy URL.
4. **Distribution** tab: visibility (Public, or Unlisted for a first pilot), regions.
5. **Submit for review**. Choose manual publish after approval if you want control over timing.

## After submitting
- Status shows Pending, then Published or Rejected. A rejection email names the policy; fix and upload a new version.
- Reviews can take days to a few weeks for new publishers. Do not plan a launch date around it.
- Updates: bump version, upload new zip, resubmit.

## Hosting the privacy policy
The store needs a public URL for the policy. GitHub Pages is free for public repositories only.
- Publish the policy from its own small public repository (just the policy page), not from the source repository,
  so the source and its history stay private until you choose to publish them.
- Use a personal GitHub account with "Keep my email addresses private" turned on, and commit with the
  `<id>+<username>@users.noreply.github.com` address (`git config user.email ...`).
- Do not publish this repository's existing history as it is: every commit carries the author's work email. If you
  ever make the source public, publish a fresh repository with a single commit made under the personal address.

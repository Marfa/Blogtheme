# VPS cutover — 2026-12-29

RU `blog.themarfa.name` and EN `en.blog.themarfa.name` now resolve to the bot VPS `152.114.195.134`. Ghost(Pro) is no longer the public origin.

## DNS / TLS

- Both hosts: A `152.114.195.134` (replaced Ghost CNAMEs).
- `blog.themarfa.name`: Cloudflare proxied. Edge cert is Universal SSL `themarfa.name` / `*.themarfa.name`.
- `en.blog.themarfa.name`: DNS only. Universal SSL does not cover this second-level name. Origin Let’s Encrypt SAN includes both blog hosts, expires 2027-03-29.
- Zone SSL is **Full**, not Full (strict): apex origin still serves `idigitconstruction.com`.
- Other proxyable `themarfa.name` A records were already proxied earlier the same day. Blog records stayed grey until this cutover.
- Origin cert renewal uses webroot `/var/www/html`. Dry-run succeeded after cutover.

## Checks

Origin before DNS, then public after DNS:

- HTTPS home 200, HTTP → HTTPS
- `robots.txt` 200, no `Sitemap:` lines
- `sitemap-posts.xml`: RU 3965, EN 1285
- `sitemap-pages.xml`: RU 7, EN 1
- Sample post canonical is self-host HTTPS
- RU `/signup/` 200 with `noindex, follow`; EN `/signup/` 404, matching previous live EN
- Members in DB: RU 3877, EN 9

## Images, backup, admin

- `img.themarfa.name` and `feeds.themarfa.name/gimg` now serve local RU/EN Ghost `/content/` instead of `storage.ghost.io`.
- Theme failover rewrites leftover Ghost CDN URLs to the locale host, then `img.themarfa.name`.
- First DB + `content/` snapshot: VPS `/var/backups/ghost-themarfa/20261229T052328Z` and this Mac `~/Backups/ghost-themarfa/20261229T052328Z`. Daily VPS dump at 03:20 UTC, keep 3. The Mac copy is the off-site copy; pull a newer snapshot after the nightly dump if the Mac was off.
- Both Ghost owners use one shared admin password. It is stored in the local gitignored `.env`, not in git.

## Still open

- SMTP is Mailpit. Public reading works; member/staff mail does not leave the VPS.
- `en.blog` stays grey until an edge cert exists (Advanced Certificate / Total TLS, or another hostname plan).
- Do not submit Ghost `sitemap.xml`. Keep user-added `sitemap-posts.xml` and `sitemap-pages.xml` in GSC and Yandex.

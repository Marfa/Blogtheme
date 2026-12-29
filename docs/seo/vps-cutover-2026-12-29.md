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

## SMTP and theme deploy — 2026-12-29 afternoon

Hostkey opened outbound 465/587. Both Ghosts now send transactional mail through Zoho `smtp.zoho.com:465`, From `biz@themarfa.name`. Mailpit is unused leftover.

Checks: RU and EN containers accepted mail with `250 2.0.0 Message received`. Staff sign-in on both admins issued the 6-digit device verification email.

GitHub theme deploy had still targeted Ghost(Pro) (`*.ghost.io` Admin API). The live VPS theme was still `25.12.2026, 11:12`. Current `joben` was uploaded to both VPS Ghosts. Repo secrets now point at `https://blog.themarfa.name` and `https://en.blog.themarfa.name` with the VPS integration **GitHub Theme Deploy**.

PingZen monitors: RU `95751`, EN `95752`.

## Migration complete — 2026-12-29

The VPS cutover is finished. Public sites, Admin API, theme deploy, and companion services use the self-hosted blogs.

- Newsletters are fully off: both Ghost newsletters archived, `subscribe_on_signup=0`, `editor_default_email_recipients=disabled`. Transactional SMTP stays for staff/member magic links.
- Public member signup is invite-only (`members_signup_access=invite`). Theme `/signup/` and leftover subscribe forms no longer collect emails; existing members still sign in.
- [Marfa/ghost_email](https://github.com/Marfa/ghost_email) **Weekly digest** is `disabled_manually`.
- [Marfa/ghost-text-prepper](https://github.com/Marfa/ghost-text-prepper) `GHOST_URL` / Admin key point at `https://blog.themarfa.name`.
- [Marfa/ghost_translator](https://github.com/Marfa/ghost_translator) VPS `.env` uses `https://blog.themarfa.name/` and `https://en.blog.themarfa.name/`. RU webhooks `post.published` and `post.published.edited` target `https://ghost-translator.themarfa.name/webhook/ghost`.

## After cutover

- Ghost(Pro) `test1574.ghost.io` / `enaip.ghost.io` still answer Admin API. Public HTML on those hosts redirects to the VPS blogs. Cancel Pro after confirming nothing else writes there.
- `en.blog` stays grey until an edge cert exists (Advanced Certificate / Total TLS, or another hostname plan).
- Do not submit Ghost `sitemap.xml`. Keep user-added `sitemap-posts.xml` and `sitemap-pages.xml` in GSC and Yandex.
- SSH still allows root and password login; UFW is not installed.

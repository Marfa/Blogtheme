# VPS Ghost migration plan — RU + EN

**Hosts:** `blog.themarfa.name` (RU), `en.blog.themarfa.name` (EN)  
**Goal:** полный перенос обоих сайтов с Ghost(Pro) на текущий VPS бота (`bot.themarfa.name`)  
**Related:** `.cursor/rules/seo-vps-server.mdc`, `seo-indexability.mdc`; blog бота — отдельный Ghost, план в репо twitch-telegram-bot `docs/todo-ghost-blog-artalk.md`  
**Cloudflare:** после VPS включить proxy на `blog.` и `en.blog.`; на Ghost(Pro) записи блогов не проксировать.  
**Не смешивать** RU, EN и blog бота в один инстанс Ghost.

---

## Рекомендуемая конфигурация VPS

Хост — VPS бота `bot.themarfa.name`. Апгрейд **2026-12-25** до **`v2-mini`**: 4 vCPU / 7.7 GiB / FS 118 GB (раздел расширен онлайн). После prune: swap 0, `/` 19/118 GB. На нём остаются bot, Postgres, FreshRSS, Vikunja, Artalk и соседние сервисы; рядом поднимаются Ghost RU, Ghost EN и Ghost blog бота.

| Уровень | Тариф | Спеки | Когда брать |
| --- | --- | --- | --- |
| Сейчас | **`v2-mini`** | 4 vCPU / **8 GB** / **120 GB** NVMe | текущий стек + 3 Ghost + запас |
| Запасной апгрейд | `v2-medium` | 8 vCPU / 16 GB / 160 GB NVMe | после импорта: available RAM стабильно <1.5 GB **или** диск >70% |

**Почему 8 GB:** текущий стек ≈2–2.5 GB + 3× Ghost (~300–500 MB каждый) + один MySQL 8 (~0.5–1.5 GB) ≈ 3.5–5.5 GB в покое, пик ≈5–6.5 GB.  
**Почему 120 GB:** занято ≈19 GB после prune; медиа RU+EN по публичным CDN — порядок 15–40 GB на диске Ghost (`_o` + ресайзы). Полные бэкапы `content/` держать off-server.

Официально Ghost: ≥ 1 GB RAM на инстанс; Ubuntu 22.04/24.04 LTS; MySQL 8; Nginx; Node 22/24 (Ghost-CLI) или Docker Compose.

Сделано 2026-12-25: апгрейд VPS, bot `mem_limit` **384m → 768m**, Docker build cache и journal prune (диск 28 GB → 19 GB). Ghost этот мусор не возвращает; после cutover prune не повторять.

Ещё до cutover блогов:

- MySQL — **один** инстанс на VPS, отдельная БД на каждый Ghost (RU / EN / blog бота), не шарить с Postgres бота.

---

## Чеклист переноса

### 1. Выбор VPS
- [x] Апгрейд текущего `bot.themarfa.name` до **`v2-mini`** (4 vCPU / 7.7 GiB / FS 118 GB) — 2026-12-25; `v2-medium` только если после импорта не пройдёт порог RAM/диска
- [x] Ubuntu 22.04 или 24.04 LTS (уже на хосте)
- [x] После апгрейда: `bot` `mem_limit` 384m → 768m
- [x] Подчистить Docker build cache и journal — 2026-12-25; после Ghost не повторять

### 2. Базовая настройка сервера
- [ ] SSH только по ключу; отключить root/password login
- [ ] Firewall (UFW): 22, 80, 443
- [ ] Swap 1–2 GB как страховка (после апгрейда swap 1 GB, сейчас не используется)
- [ ] Обновления OS

### 3. Стек
- [ ] MySQL 8.0 / 8.4 — **один** инстанс (`mysql_secure_installation`)
- [ ] Nginx (уже на хосте) как TLS + reverse proxy; не ставить второй edge
- [ ] 2× Ghost для RU/EN (отдельные инстансы, отдельные БД) + отдельный Ghost blog бота, если он уже в этом же переезде
- [ ] Node 22/24 LTS (Ghost-CLI) **или** Docker Compose

### 4. DNS и TLS
- [ ] A/AAAA: `blog.themarfa.name` → VPS
- [ ] A/AAAA: `en.blog.themarfa.name` → VPS
- [ ] На время выпуска origin TLS записи блогов держать **DNS only** (серый cloud)
- [ ] HTTPS на обоих хостах, без mixed content
- [ ] Отдельные vhost’ы: локали не кросс-сервят контент
- [ ] Корректные `Host` / `X-Forwarded-Proto` / `CF-Connecting-IP` (каноникалы и sitemaps остаются HTTPS)
- [ ] После стабильного origin HTTPS включить Cloudflare proxy по разделу ниже

### 5. Перенос данных с Ghost(Pro)
- [ ] JSON-экспорт контента (RU + EN)
- [ ] Копирование `content/images` (и прочего media)
- [ ] Сохранить и применить `redirects.yaml` (301 нельзя потерять)
- [ ] Установить тему Blogtheme на оба сайта
- [ ] Проверить members, посты, страницы, теги после импорта

### 6. Интеграции
- [ ] Members / Newsletter (без Stripe — не переносим)
- [ ] SMTP для транзакционных писем (у Pro было из коробки)

### 7. SEO после cutover
- [ ] Self-canonical на каждом хосте; без cross-locale canonical
- [ ] hreflang reciprocal; BCP-47 `ru` / `en`
- [ ] Только `sitemap-posts.xml` / `sitemap-pages.xml` (не сабмитить Ghost `sitemap.xml` index)
- [ ] `robots.txt` без строк `Sitemap:` (Yandex `ERROR_IN_ROBOTS_TXT`)
- [ ] Disallow/noindex: `/tag/`, `/author/`, `/*.md$`, `/llms.txt`, `/ghost/`, `/p/`, …
- [ ] Проверить живой robots, sample post canonical + hreflang, TTFB
- [ ] GSC / Yandex: crawl stats после переключения; заметка в `docs/seo/`

### 8. Операционка
- [ ] Автобэкап БД + `content/` off-server (полную копию архива на 120 GB локально не держать)
- [ ] CDN / кэш перед Ghost (масштаб = кэш, не больше CPU)
- [ ] Мониторинг диска и RAM; после импорта при available RAM <1.5 GB или диске >70% — resize до `v2-medium`
- [ ] Регулярные обновления OS / Ghost

---

## Cloudflare proxy после переноса на VPS

Пока блоги на Ghost(Pro), `blog.themarfa.name` и `en.blog.themarfa.name` остаются **DNS only**. Ghost требует серый cloud: proxied-записи ломают активацию домена и продление их SSL. На Free Cloudflare дополнительно нельзя безопасно проксировать `en.blog`: Universal SSL покрывает только apex и первый уровень (`blog.themarfa.name`), а `en.blog.themarfa.name` — второй уровень. Total TLS / Advanced Certificate Manager на зоне нет.

Цель после VPS: оба блога за Cloudflare, с той же антибот-защитой, что уже стоит на `themarfa.name` / `www`.

### Почему не включать proxy на Ghost(Pro)

- Официально Ghost: Cloudflare records for Ghost = DNS only.
- Origin HTTPS у Ghost редиректит HTTP→HTTPS; зона сейчас в SSL **Flexible** — после orange cloud будет redirect loop.
- Переключать всю зону на Full (strict) нельзя: origin `themarfa.name` отдаёт сертификат `idigitconstruction.com`.
- Сертификаты Ghost на блогах истекают **2027-01-14**; proxied DNS мешает их renew.

### Порядок cutover

1. ~~Апгрейд текущего VPS бота до `v2-mini`~~ (сделано 2026-12-25), выпустить origin TLS (Let’s Encrypt) на оба hostname, DNS пока серый.
2. Проверить RU/EN, admin, members, `robots.txt`, `sitemap-posts.xml` / `sitemap-pages.xml`, canonical + hreflang.
3. Выпустить edge-сертификат для `en.blog.themarfa.name`: Advanced Certificate Manager + Total TLS, либо отдельный advanced/custom cert. Без этого orange cloud на EN даст ошибку сертификата в браузере.
4. Не менять зонный SSL Flexible на Full (strict) целиком, пока apex origin отдаёт чужой сертификат. Для блогов поставить Configuration Rule: hostname `blog.themarfa.name` / `en.blog.themarfa.name` → SSL **Strict**.
5. Переключить A/AAAA блогов на VPS и включить **Proxied**.
6. Расширить уже существующие Cloudflare-правила зоны на blog hosts (см. ниже). Не включать AI bot blocking и не резать verified search bots.
7. Проверить живые ответы и только потом считать cutover закрытым.

### Антибот после proxy

На зоне `themarfa.name` уже включено для proxied apex:

- Bot Fight Mode
- Free Managed Ruleset
- custom rule: пустой `User-Agent` → managed challenge, кроме `cf.client.bot`
- rate limit: не-verified клиенты, >30 запросов / 10 с / IP → block 10 с

После proxy блогов:

- [ ] Добавить `blog.themarfa.name` и `en.blog.themarfa.name` в host-scope custom rule пустого UA
- [ ] Убедиться, что managed rules и rate limit применяются к blog hosts
- [ ] Не включать Block AI bots / AI Labyrinth как замену `robots.txt`
- [ ] Managed robots Cloudflare не должен переписывать theme `robots.txt`: AI crawlers сохраняют `Allow` для `llms.txt` / `*.md`, search bots — `Disallow` этих путей
- [ ] Не челленджить Googlebot / YandexBot / Bingbot
- [ ] `/ghost/`, members, preview, webhooks не должны ломаться challenge-loop
- [ ] Кэш Cloudflare: HTML и XML/`robots.txt` не кэшировать надолго; статика темы — по правилам `seo-vps-server.mdc`

### Проверка после orange cloud

- [ ] `https://blog.themarfa.name/` и `https://en.blog.themarfa.name/` открываются в браузере, валидный edge cert, без mixed content
- [ ] HTTP → HTTPS, без redirect loop
- [ ] View-source: self-canonical, reciprocal hreflang `ru`/`en`
- [ ] `robots.txt` без строк `Sitemap:`; search bots по-прежнему не видят `*.md` / `llms.txt`
- [ ] `sitemap-posts.xml` и `sitemap-pages.xml` = 200, без tags/authors index
- [ ] Пустой UA на blog host получает challenge; обычный браузер и Googlebot — 200
- [ ] Origin VPS не светит прямой IP в публичном DNS
- [ ] Заметка в `docs/seo/` с датой cutover

### Пока перенос не сделан

Блоги остаются DNS-only на Ghost(Pro). Антибот Cloudflare действует только на уже proxied `themarfa.name` / `www` / `direct`. Сертификаты Ghost на блогах проверить до **2027-01-14**.

---

## Proxy / SEO invariants (после cutover)

См. `.cursor/rules/seo-vps-server.mdc`:

- Brotli + gzip fallback; HTML — короткий cache / must-revalidate
- Fingerprinted theme assets — long `max-age` + `immutable`
- `robots.txt` и sitemap XML — no-cache / must-revalidate
- Security headers: `nosniff`, `X-Frame-Options` / CSP, `Referrer-Policy`, `Permissions-Policy`
- HSTS только после стабильного HTTPS на всех публичных хостах

---

## Вне скоупа этого файла

Продакшен Nginx/Caddy конфиги в theme zip не класть, пока явно не запрошены.
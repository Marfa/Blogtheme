# VPS Ghost migration plan — RU + EN

**Hosts:** `blog.themarfa.name` (RU), `en.blog.themarfa.name` (EN)  
**Goal:** полный перенос обоих сайтов с Ghost(Pro) на свой VPS  
**Related:** `.cursor/rules/seo-vps-server.mdc`, `seo-indexability.mdc`  
**Cloudflare:** после VPS включить proxy на `blog.` и `en.blog.`; на Ghost(Pro) записи блогов не проксировать.

---

## Рекомендуемая конфигурация VPS

| Уровень | Тариф | Спеки | Когда брать |
| --- | --- | --- | --- |
| Абсолютный минимум | `v2-nano` / `v3-nano` | 2 vCPU / 4 GB / 60 GB NVMe | Низкий–средний трафик, мало медиа |
| Практичный минимум | `v2-mini` / `v3-mini` | 4 vCPU / **8 GB** / **120 GB** NVMe | Перенос с запасом (рекомендуется) |
| Избыточно | `medium` / `heavy` | 8+ vCPU / 16–32 GB | Только при высоком трафике / тяжёлых extras |

**Почему 4 GB минимум:** 2× Ghost (~300–500 MB каждый) + MySQL 8 (~0.5–1.5 GB) + Nginx/Caddy + OS ≈ 2–3.5 GB в покое.  
**Диск 60 GB** ок, если медиа + БД + 1–2 бэкапа укладываются с запасом; иначе 120 GB.

Официально Ghost: ≥ 1 GB RAM на инстанс; Ubuntu 22.04/24.04 LTS; MySQL 8; Nginx; Node 22/24 (Ghost-CLI) или Docker Compose.

---

## Чеклист переноса

### 1. Выбор VPS
- [ ] Выбрать тариф: минимум nano (2/4/60), предпочтительно mini (4/8/120)
- [ ] Ubuntu 22.04 или 24.04 LTS

### 2. Базовая настройка сервера
- [ ] SSH только по ключу; отключить root/password login
- [ ] Firewall (UFW): 22, 80, 443
- [ ] Swap 1–2 GB (обязательно на 4 GB RAM)
- [ ] Обновления OS

### 3. Стек
- [ ] MySQL 8.0 / 8.4 (`mysql_secure_installation`)
- [ ] Nginx или Caddy (TLS + reverse proxy)
- [ ] 2× Ghost (отдельные инстансы, отдельные БД)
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
- [ ] Автобэкап БД + `content/` off-server
- [ ] CDN / кэш перед Ghost (масштаб = кэш, не больше CPU)
- [ ] Мониторинг диска и RAM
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

1. Поднять VPS, выпустить origin TLS (Let’s Encrypt) на оба hostname, DNS пока серый.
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
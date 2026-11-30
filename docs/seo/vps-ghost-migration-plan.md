# VPS Ghost migration plan — RU + EN

**Hosts:** `blog.themarfa.name` (RU), `en.blog.themarfa.name` (EN)  
**Goal:** полный перенос обоих сайтов с Ghost(Pro) на свой VPS  
**Related:** `.cursor/rules/seo-vps-server.mdc`, `seo-indexability.mdc`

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
- [ ] HTTPS на обоих хостах, без mixed content
- [ ] Отдельные vhost’ы: локали не кросс-сервят контент
- [ ] Корректные `Host` / `X-Forwarded-Proto` (каноникалы и sitemaps остаются HTTPS)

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
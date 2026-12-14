# gm_₿

[![English](https://img.shields.io/badge/lang-English-blue)](README.en.md)
[![Deploy](https://github.com/21ideas-org/gm-web/actions/workflows/deploy.yml/badge.svg)](https://github.com/21ideas-org/gm-web/actions/workflows/deploy.yml)
[![Сайт](https://img.shields.io/website?url=https%3A%2F%2Fgm.21ideas.org&label=gm.21ideas.org&up_color=orange)](https://gm.21ideas.org)
[![Лицензия: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![Главная страница gm_₿](docs/main.png)

> **Только биткоин, только сигнал — без шума и щиткоинов.**

**gm_₿** — *«Доброе утро, биткоинер»* — ежедневный биткоин-онли дайджест на русском. Каждое
утро — короткая сводка главных событий за прошедшие 24 часа: сеть, майнинг, Lightning,
регулирование, институционалы. Без альткоинов, пампов и шума.

Сайт живёт по адресу [gm.21ideas.org](https://gm.21ideas.org) и входит в экосистему
[21ideas](https://21ideas.org).

На `/en/` выходит самостоятельная англоязычная редакция с текстовыми выпусками.
Подкаст 21ideas на `/podcast.xml` объединяет архив шоу, аудиодайджесты, опубликованные главы
аудиокниг и [отдельные выпуски](src/data/podcast/releases.json), в том числе записи стримов.
На `/listen/` доступны только ежедневные аудиодайджесты. Правила для опубликованных файлов и
идентификаторов описаны в [архитектуре подкаста](docs/ARCHITECTURE.md#podcast-feed-podcastxml).

Дайджесты пишет **отдельный бот** (его нет в этом репозитории): он создаёт Markdown-файл в
`src/content/digests/`, коммитит и пушит — GitHub Pages пересобирает и публикует сайт, после
чего бот анонсирует ссылку в Telegram/Discord.

## Подписаться

- **Telegram** — [@bitcoin21ideas](https://t.me/bitcoin21ideas)
- **RSS** — [gm.21ideas.org/rss.xml](https://gm.21ideas.org/rss.xml)

## Архитектура

Технологический стек, маршрутизация, генерация OG-карточек и SEO-механика описаны
отдельно — см. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Запуск локально

Поддерживаются Node 22 начиная с 22.19.0 и Node 24 или новее. Локальная настройка через `nvm`
и CI используют ветку 22 из [`.nvmrc`](.nvmrc). Для тестов нужен Python 3, для проверки ссылок — `lychee`.

```sh
git clone https://github.com/21ideas-org/gm-web.git
cd gm-web
nvm install
nvm use
npm ci
npm run dev        # дев-сервер на localhost:4321
```

## Команды

| Команда           | Действие                          |
| :---------------- | :-------------------------------- |
| `npm ci`          | Установить зависимости из lockfile |
| `npm run dev`     | Дев-сервер на `localhost:4321`    |
| `npm test`        | Запустить тесты                    |
| `npm run build`   | Продакшен-сборка в `./dist/`      |
| `npm run preview` | Предпросмотр собранного сайта     |
| `npm run check`   | Проверка типов (`astro check`)    |

### Проверка обоих режимов EN

Английские страницы доступны по прямой ссылке в обоих режимах. По умолчанию у них `noindex`,
русская навигация их скрывает, карты сайта их не включают, а `/en/rss.xml` пуст. Только значение
`true` включает публичную видимость и наполняет ленту выпусками, доступными к моменту сборки.
Проверьте меню, метаданные, карты сайта и RSS в обеих локальных сборках. После каждой сборки
можно осмотреть результат через `npm run preview`.

```sh
npm test
npm run check
EN_EDITION_PUBLIC=false npm run build
lychee --no-progress --offline --root-dir "$PWD/dist" 'dist/**/*.html'
EN_EDITION_PUBLIC=true npm run build
lychee --no-progress --offline --root-dir "$PWD/dist" 'dist/**/*.html'
```

Команды записывают результат в `dist/`. Публикацию выполняет [отдельный workflow](.github/workflows/deploy.yml).

## Контент

### `digests`

Файлы в `src/content/digests/*.md`, по соглашению именуются `YYYY-MM-DD.md`. Frontmatter:

```yaml
title: "Доброе утро, биткоинер — 5 июня 2025"   # идёт в <title>, индекс дайджестов и RSS
description: "<тизер>"         # тизер → RSS + анонс бота в Telegram/Discord
pubDate: 2025-06-05           # дата публикации; OG-обложка датирует новости как pubDate − 1 день
draft: false                  # опционально (по умолчанию false); черновики исключаются при сборке
tags: [сеть, lightning]       # опционально, категории в RSS
```

> OG-обложка использует **фиксированный** бренд-заголовок («Доброе утро, биткоинер») и подпись с
> датой, выведенной из `pubDate`; поле `title` на обложку не попадает.

Английские выпуски хранятся в `src/content/digests-en/`. Правила публикации и связывания дат
описаны в разделе [English reading edition](docs/ARCHITECTURE.md#english-reading-edition).

### `projects`

Файлы в `src/content/projects/*.md` наполняют секцию экосистемы 21ideas: `name`, `description`, `status` (`LIVE` | `WIP` | `ARCHIVED`), опционально `url`, `stack`, `featured`, `order`.

## Деплой

Статическая сборка деплоится на GitHub Pages при пуше в `main` (см. `.github/workflows/`), отдаётся с домена из `public/CNAME` (`gm.21ideas.org`).

Раздел «Сегодня в истории» получает события из публичного API Bitcoin Calendar один раз на язык за сборку.
Используется `/public/v2/events?lang=ru` (или `lang=en` для английских дайджестов) со схемой `bitcoin-calendar.public-events.v2`:
поле `url_path` задаёт страницу события для кнопки под описанием. Для локальной проверки можно
переопределить адрес через `HISTORY_API_URL` или отдельно для английской версии через
`HISTORY_API_URL_EN`; ключ API не требуется.

Если API недоступен или отвечает другой схемой, сборка продолжится,
но исторический раздел будет пропущен; причина выводится в строке `[history] fetch …`.

## Как помочь

О фактических ошибках в опубликованных дайджестах сообщайте через issue. Аудиозапись привязана
к контрольной сумме файла выпуска. Для улучшений сайта, например вёрстки, доступности,
производительности или SEO, открывайте pull request.

## Лицензия

- **Код** — [MIT](LICENSE).
- **Контент дайджестов** — © проект gm_₿; лицензией на код не покрывается.

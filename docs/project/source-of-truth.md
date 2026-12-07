Status: Active Owner: Project Cartographer Agent Last reviewed: 2026-12-03 (minimum HA 2026.12.0 across hacs.json, README badges, website and CI; 2026-08-14: 4.0.1 README/HACS/website derivatives reconciled; release workflow remains version owner)

Source files:
- весь репозиторий (это карта)

Related docs:
- `project-map.md`
- `architecture/overview.md`
- `project-audit.md`

Used by agents:
- Все агенты при разрешении конфликтов

Quality gates:
- SOURCE_OF_TRUTH_READY

---

# Source of Truth Map

Где находится первичный источник правды для каждого типа знания. При конфликте — побеждает источник правды; рассогласования фиксируются в [`project-audit.md`](../audit/project-audit.md).

## Основное правило

> **Если документация противоречит коду — код считается первичным источником.**
> **Если код противоречит официальной документации Home Assistant — это compatibility gap (см. `ha-compatibility.md`).**

## Таблица

| Знание | Source of truth | Кто пишет | Кто читает |
|---|---|---|---|
| Domain интеграции | [`manifest.json:2`](../../custom_components/elektronny_gorod/manifest.json#L2) | разработчик | HA core, тесты, весь код |
| Version интеграции | [`manifest.json:version`](../../custom_components/elektronny_gorod/manifest.json#L18) | release workflow | HACS, HA core |
| `iot_class` | [`manifest.json:10`](../../custom_components/elektronny_gorod/manifest.json#L10) | разработчик | HA core |
| Min HA version | [`hacs.json:3`](../../hacs.json#L3) | разработчик | HACS |
| Codeowners | [`manifest.json:5`](../../custom_components/elektronny_gorod/manifest.json#L5) | разработчик | GitHub, HA QS |
| Документация ссылка | [`manifest.json:9`](../../custom_components/elektronny_gorod/manifest.json#L9) | разработчик | пользователь, HA |
| Issue tracker | [`manifest.json:11`](../../custom_components/elektronny_gorod/manifest.json#L11) | разработчик | пользователь, HA |
| External Python requirements | [`manifest.json:requirements`](../../custom_components/elektronny_gorod/manifest.json), только `firebase-messaging`; `audioop-lts` обеспечивает HA core | разработчик / HA core для своих dependencies | HA package installer |
| Platforms | [`__init__.py:25-29`](../../custom_components/elektronny_gorod/__init__.py#L25-L29) | разработчик | `async_forward_entry_setups` |
| Entry point | [`__init__.py:async_setup_entry`](../../custom_components/elektronny_gorod/__init__.py#L32) | разработчик | HA core |
| Config entry VERSION | [`config_flow.py:46`](../../custom_components/elektronny_gorod/config_flow.py#L46) | разработчик | `async_migrate_entry` |
| Миграции | [`__init__.py:async_migrate_entry`](../../custom_components/elektronny_gorod/__init__.py#L47) | разработчик | HA при загрузке entry |
| UI flow steps | [`config_flow.py:65-365`](../../custom_components/elektronny_gorod/config_flow.py#L65-L365) | разработчик | HA UI |
| Options flow | [`config_flow.py:374-421`](../../custom_components/elektronny_gorod/config_flow.py#L374-L421) | разработчик | HA UI |
| API base URL | [`const.py:7`](../../custom_components/elektronny_gorod/const.py#L7) | разработчик | `http.py` |
| App emulation версии | [`const.py:APP_VERSION`](../../custom_components/elektronny_gorod/const.py#L98) | разработчик | `user_agent.py` |
| Android device pool | [`const.py:ANDROID_DEVICES`](../../custom_components/elektronny_gorod/const.py#L105) | разработчик | `user_agent.py` |
| Coordinator state | `ElektronnyGorodUpdateCoordinator.data` | `_async_update_data` | все `CoordinatorEntity` |
| Cameras/Locks/Balances данные | runtime snapshot в `coordinator.data` | API → coordinator | entity setup/update |
| go2rtc config (runtime) | `entry.options` и `entry.data` | OptionsFlow → entry | `go2rtc.py:read_go2rtc_entry_settings` для публикации потоков, `go2rtc.py:read_go2rtc_call_settings` для камеры вызова и SIP |
| UI-строки (source) | [`strings.json`](../../custom_components/elektronny_gorod/strings.json) | разработчик | HA, переводы |
| Переводы | [`translations/*.json`](../../custom_components/elektronny_gorod/translations/) | разработчик / переводчик | HA UI |
| Crypto-«соль» auth | [`helpers.py:hash_password_timestamp`](../../custom_components/elektronny_gorod/helpers.py) | reverse engineering | API verify_password |
| HACS-публикация | [`hacs.json`](../../hacs.json) + GitHub Releases | release workflow | HACS |
| Release pipeline | [`.github/workflows/release.yaml`](../../.github/workflows/release.yaml) | разработчик | GitHub Actions |
| Brand assets | brands.home-assistant.io/elektronny_gorod/ | разработчик (через PR в brands repo) | HA UI, README badge |
| Пользовательская документация | [`README.md`](../../README.md) + [`README.en_EN.md`](../../README.en_EN.md) | разработчик | пользователь |
| Краткий английский обзор | [`info.md`](../../info.md), производен от README и release notes; текущий HACS его не показывает — карточка репозитория в HACS рендерит `README.md` | разработчик | читатель репозитория |
| Контент продуктового сайта | [`website/index.html`](../../website/index.html) + [`website/src/data/*`](../../website/src/data/) | разработчик сайта | GitHub Pages visitor |
| Версия и release link сайта | [`manifest.json:version`](../../custom_components/elektronny_gorod/manifest.json#L18) + latest `docs/releases/X.Y.Z.md`; производные поля перечислены в [`website/docs/sync.md`](../../website/docs/sync.md) | release/docs owner | `website/index.html`, `website/src/data/project.ts` |
| Публикация продуктового сайта | [`.github/workflows/website.yml`](../../.github/workflows/website.yml), предпросмотр PR — [`.github/workflows/website-preview.yml`](../../.github/workflows/website-preview.yml) | GitHub Actions → ветка `gh-pages` | GitHub Pages |
| Общий agent contract | [`AGENTS.md`](../../AGENTS.md) | Lead Architect | все agents и adapters |
| Agent roles | [`.agents/roles/*.md`](../../.agents/roles/) | owner роли | Claude/Codex adapters |
| Engineering/process rules | [`.agents/rules/*.md`](../../.agents/rules/) | owner правила | все agents |
| Agent commands | [`.agents/commands/*.md`](../../.agents/commands/) | process owner | slash-command/skill adapters |
| Cross-tool executable gates | [`.agents/hooks/*`](../../.agents/hooks/) | QA/Security/Docs owners | Claude/Codex hook adapters |
| Tool discovery metadata | `.claude/**`, `.codex/**`, `.cursor/**`, `.github/copilot-instructions.md` | tool adapter owner | конкретный runtime; не source of truth поведения |

## Известные конфликты

См. также [`project-audit.md`](../audit/project-audit.md).

### Конфликт 1: minimum HA version

| Источник | Значение |
|---|---|
| `hacs.json:3` | `2026.12.0` |
| `info.md` | (производный от hacs.json) |
| `README.md` / `README.en_EN.md` badge | `2026.12+` ✅ |
| Сайт (`website/`) | производный от hacs.json (`project.ts`, `%MIN_HA%` в `vite.config.ts`) ✅ |
| CI `python-tests.yaml` `env.HA_VERSION` | `2026.12.0` ✅ совпадает с hacs.json (`test_ci_jobs_check_the_declared_minimum_core`) |
| Код (`probatio`, `DeviceInfo` dataclass, `UpdateFailedUnreachable`, `ir.async_create_issue(config_entry_id=…)`) | ≥ 2026.12 ✅ совпадает с hacs.json |

**Резолюция:** ✅ закрыт. Все источники синхронизированы на `2026.12.0`: в 5.0 минимум поднят сразу до финального 2026.12, чтобы в мажорный релиз не попал совместимый со старыми ядрами код (A-150, решение владельца 2026-11-30). Прежний минимум `2026.8.1` держался на `DeviceInfo.via_device_id` (A-100), до него — `2024.10.4` на `LockState` enum, см. audit [A-11](../audit/project-audit.md#a-11-hacsjson-minimum-ha--202280).

### Конфликт 2: iot_class vs реальная модель

| Источник | Значение |
|---|---|
| `manifest.json:10` | `cloud_polling` |
| `coordinator.py` | `update_interval=5 min`, реальный polling |

**Резолюция:** ✅ закрыт. Polling реализован, `cloud_polling` соответствует поведению; решение закреплено в [ADR-0003](../decisions/0003-iot-class-strategy.md).

### Конфликт 3: README.md ↔ файловая система

| Источник | Значение |
|---|---|
| `README.md` языковая ссылка | `/README.en_EN.md` существует |
| Пример установки | `custom_components/elektronny_gorod` |
| Реальный домен | `elektronny_gorod` — совпадает |
| `info.md` | краткое подмножество актуальных возможностей RU/EN README |

**Резолюция:** ✅ закрыт. Языковые ссылки и путь ручной установки совпадают с файловой системой.

### Конфликт 4: тесты ↔ реальный config_flow

| Источник | Значение |
|---|---|
| `tests/test_config_flow.py` | реальные PHC-тесты password/SMS/token, reauth и abort |
| `tests/test_init.py` | миграции config entry v1→v2→v3 |

**Резолюция:** ✅ закрыт. Scaffold-stub заменён реальными тестами; актуальный baseline — в [`testing/strategy.md`](../testing/strategy.md).

## Принципы при разрешении

1. **Код > документация** — для фактического состояния.
2. **Официальная HA-документация > наша интерпретация** — для best practices.
3. **`source-of-truth.md` ≠ `source-base.md`**: первый отвечает «где правда внутри проекта», второй — «какие внешние источники мы используем».
4. Любое выявленное рассогласование → запись в `project-audit.md` с приоритетом.

## Next reading

- For project map: `project-map.md`
- For external sources: `source-base.md`
- For architecture: `architecture/overview.md`
- For audit findings (with conflicts): `project-audit.md`

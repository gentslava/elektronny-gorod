# План: A-155, часть 2 — камера вызова вне разговора без «недоступно»

- **Date:** 2026-12-08
- **Owner:** владелец репозитория
- **Linked:** [A-155](../audit/project-audit.md#a-155-работоспособность-интеграции-в-ha-202612-показывает-штатные-состояния-как-проблему), [исследование ha-expert](../features/intercom-two-way-audio/call-camera-idle-research.md), [план A-154](2026-12-07-a154-native-talk.md), A-88
- **Base:** `master` после [PR #134](https://github.com/gentslava/domru-elektronny-gorod/pull/134)
- **Approved by / at:** владелец, 2026-12-07 — пункт 3 плана 5.1 («сначала решение `ha-expert`»); выбор варианта и принятое ограничение — инженерное решение координатора 2026-12-08 по делегированию владельца.
- **Ветка:** `fix/call-camera-idle`, отдельный PR

## Проблема

`camera.intercom_call` вне вызова отдаёт `available=False` намеренно (A-88), и «Работоспособность» HA 2026.12 (frontend `computeConfigEntryHealth`) считает её недоступной сущностью. Владелец подтвердил на живой установке после #134: «Вызов домофона — Недоступно». Health учитывает только `unavailable` и отсутствующий state; `idle` проходит как норма.

## Решение: вариант «б» исследования

1. **Вне вызова камера доступна и в состоянии `idle`.** Доступность больше не кодирует «нет вызова». Базовая доступность `Camera` для настоящих сбоев остаётся.
2. **`CameraEntityFeature.STREAM` объявляется только при готовом media вызова.** Вне вызова `stream_source()` → `None`. Ядро само обновляет провайдеров при смене бита `STREAM` (`Camera._async_write_ha_state` → `async_refresh_providers`). Если порядок важен для A-154, явный вызов — только публичный `async_refresh_providers()`.
3. **Снимок вне вызова** — локальная JPEG-заглушка из готовых байтов, без обращений к оператору. `use_stream_for_stills` не включается. Во время вызова снимок домофона прежний.
4. **Конец вызова.** Снять `STREAM`, остановить и отсоединить HA Stream с учётом preload (`Stream.stop()` при preload не останавливает worker), прежний teardown `eg_intercom_call`. Исследование показывает, что сегодня `_teardown_call_stream()` не останавливает `self.stream`. Implementer сначала воспроизводит, остаётся ли worker живым после вызова, и только потом правит (`.agents/rules/diagnose-before-fix.md`).
5. **Карточка вызова** (`frontend/src/eg-intercom-call-card.ts` и связанные компоненты):
   - `_stageState` и рендер монтируют плеер камеры вызова только при готовом media (опубликованный бит `STREAM`), а не по одной доступности;
   - то же для compact;
   - на `ended` плеер снимается;
   - «камера недоступна» остаётся только для настоящего `unavailable` или отсутствующей сущности.

   Каждый вызов получает новый `ha-camera-stream`, а значит свежие capabilities (важно для A-154).

**Отвергнуто** (подробно — в исследовании):
- `available=True` с постоянным `STREAM`: HLS-запрос и ERROR `start_stream_failed` при открытии;
- `is_on=False`: у `Camera` нет состояния `off`, просмотр отвечает 503;
- скрыть сущность или сделать её diagnostic: health всё равно считает;
- кратковременно делать `unavailable`: возвращает ложную проблему.

## Принятое ограничение

Frontend 20261125.5 не перечитывает capabilities камеры при смене `supported_features` или `idle → streaming`. Если штатный more-info «Вызова домофона» открыть до звонка, он останется на заглушке, пока его не переоткроют. Своя карточка этим не страдает: она монтирует плеер заново. A-154 тоже: кнопка разговора открывает more-info во время вызова. Ограничение принимается и фиксируется в документации карточки. Правка frontend HA — вне этого PR. S0.9 плана A-154 пересматривается: перехода `becameAvailable` в штатном idle больше нет.

## Тесты (TDD, RED первыми)

- **Health.** После настоящего setup без вызова state существует и равен `idle`, а не `unavailable`.
- **Idle без потока.** Нет операторских запросов, нет `upsert` стрима вызова, HA Stream не создаётся; HTTP-снимок отдаёт валидный JPEG-заглушку.
- **Переход в вызов** через публичный lifecycle контроллера: `STREAM` появляется после готовности media, `stream_source()` отдаёт поток вызова; гарантии A-88 (один in-flight build, свежий снимок) сохраняются.
- **Конец вызова** (hangup и remote end): `idle`, `STREAM` снят, HA Stream отсоединён и остановлен, `eg_intercom_call` удалён. Следующий вызов получает новый Stream. Варианты preload on и off.
- **Карточка** (vitest): full и compact; idle и connecting без media не монтируют плеер вызова; active монтирует один раз; ended и error снимают; `unavailable` остаётся отказом; превью домофона при ringing не ломается.

## Acceptance владельца (сборка `pr-N`)

- **Вне звонка.** «Вызов домофона» не «Недоступно», в «Работоспособности» нет жёлтого от этой сущности.
- **Звонок работает как раньше**: видео и звук гостя, микрофон, открытие двери, отбой.
- **После отбоя** карточка возвращается в ожидание, в журнале нет ошибок стрима `eg_intercom_call`.

## Execution mode и ревью

- **Режим:** subagent-driven.
- **Исполнители:**
  - coordinator — основная сессия Claude Code;
  - implementer — Claude subagent в своём worktree от `master`;
  - reviewers — Codex через Orca, read-only.
- **Reviewer matrix:**
  - `code-reviewer` — обязателен;
  - `ha-expert` — обязателен: entity lifecycle, camera и stream contract;
  - `qa-engineer` — обязателен: pytest и vitest;
  - `security-auditor` — обязателен по контракту, если меняется логирование. Иначе — короткая проверка `check-secret-logs`.
- **Gates:** `TESTS_PASS` (pytest на CI-пинах, vitest, complexity gate), `SECURITY_PRECHECK_OK`, `DOCS_UPDATED` (A-155, `call-card-install.md` или аналог — ограничение more-info, CHANGELOG `[Unreleased]`), `HISTORY_CLEAN`, freeze base/head/tree. Merge — после проверки владельцем.

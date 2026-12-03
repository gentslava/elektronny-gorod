# Canonical rule: Diagnose before fix

**Применимо к:** любой PR претендующий на «закрытие production-bug» (найдено в production-логах, observed user-pain, runtime issue); раздел «Достижимость сценария» — к любому коду и тесту, написанному под сценарий, включая находки ревьюеров и защитный код без observed bug.

## Правило

🔴 **Запрещено писать fix-код без подтверждённого root cause из runtime diagnostics.** Hypothesis-driven coding (≈ «попробуем cache, может быть поможет») без trace-evidence создаёт PR-каскады которые **не решают проблему** и тратят время на review/revert.

## Quality gate `ROOT_CAUSE_CONFIRMED`

Считается зелёным если для bug-fix PR (тип `fix(*)` в conventional commit, или PR с прикреплённым audit finding A-NN типа «P0/P1/P2 production bug»):

1. **Hypothesis сформулирована явно** в PR description / audit entry:
   - «Bug X происходит потому что Y вызывает Z с side-effect W».
2. **Diagnostic evidence приложена**:
   - Log excerpt с **точным moment** проявления (timestamps, caller chain, state snapshots).
   - Stack trace **caller** (`traceback.extract_stack()` или similar) если bug в lifecycle/async/concurrency.
   - go2rtc/operator API state snapshot (`/api/streams`, curl HTTP status) если bug связан с external integration.
3. **Минимум один диагностический шаг был сделан до first code change**. Просто «читал лог» — не считается; нужен **active diagnostic** — patch с trace logging, runtime probe, controlled reproduce.
4. **Root cause явно записан** в audit finding или PR description: формулировка «Causal chain: A → B → C → observed symptom».

## Какие bug-классы требуют DIAG особенно

| Класс bug | Mandatory diagnostic technique |
|---|---|
| Lifecycle (entity init/unload, HA Stream worker) | `traceback.extract_stack()` в подозреваемом callsite |
| Concurrency (race, dedup, in-flight) | Caller chain + thread/task identifier |
| Cascade reload, infinite loop | Counter с line-source каждого вызова |
| go2rtc / external service interaction | API state snapshot (`/api/streams`, `consumers`/`producers`) до и после |
| Network timeout, retry-storm | HTTP-level log (`http.py` debug) + tcpdump/curl reproduce |
| Cache invalidation, stale data | TS-based logging (`monotonic()`) показывающее actual TTL violations |

## Что НЕ считается diagnostic

- 🔴 «Я думаю что проблема в X, давайте попробуем фикс».
- 🔴 Code-review hypothesis без runtime подтверждения.
- 🔴 Тест который проверяет ожидаемое поведение fix-а (≠ diagnostic root cause).
- 🔴 Прочтение существующего лога **без** дополнительного active instrumentation (если лог не даёт прямого ответа «кто/когда/почему»).
- 🔴 «Похоже на bug X, который мы видели раньше» — нужна new evidence для **этого** случая.

## Когда DIAG можно skip-нуть

Узкие исключения (с явным обоснованием в PR body):

- **Trivial bugfix**: typo, off-by-one, copy-paste ошибка с очевидным diff. Evidence — read of code, не runtime.
- **Cosmetic/docs**: PR без runtime impact (translations, README).
- **Pre-emptive hardening** без observed bug (но это **не** «закрытие production-bug», другой класс). Hardening тоже пишется только под состояние с evidence достижимости — см. «Достижимость сценария».
- **Revert PR** уже merged change — diagnostic был у оригинала.
- **Прямой crash boundary внешней зависимости:** timestamped traceback уже однозначно показывает failing dependency function/exception, а соседний лог интеграции показывает повторяющее действие, которое усиливает сбой. В таком случае source inspection внешнего call path заменяет временную DIAG-прошивку, если в audit/PR записаны точная causal chain и deterministic regression на локальный failure boundary. Это исключение разрешает только containment; внешний дефект нельзя объявлять исправленным без upstream evidence.

Не исключения:
- ❌ «Logs показывают X, очевидно нужен Y» — нет, нужно показать causal chain ДО fix.
- ❌ «Юзер сказал что мигает, я думаю это cache» — нет, нужно поймать caller.

## Достижимость сценария

🔴 **Код и тест пишутся только под состояние, которое бывает.** Прежде чем добавить ветку, fallback, проверку или тест под сценарий «а если …», достижимость этого сценария доказывается. Правило действует одинаково для находки ревьюера, для собственной «защиты на всякий случай» и для фикстур.

Evidence достижимости — хотя бы одно, и первым смотрят приложение:

- код APK последней версии приложений (ADR-0006): DTO, обработчик ответа, экран, который это состояние порождает или обрабатывает. Если приложение обрабатывает состояние, оно достижимо, даже если в HAR его нет; если модель приложения его не допускает, HAR это только подтверждает;
- HAR или снимок ответа оператора, где это состояние встречается (`research/api/*.har`), с числом просмотренных ответов и аккаунтов и с тем, каким запросом (путь и query) получен каждый ответ: отсутствие случая в HAR — «не наблюдалось на N аккаунтах», а не «не бывает», а ответ на фильтрованный запрос не описывает нефильтрованный;
- живой ответ API, лог production-HA или diagnostics пользователя;
- контракт HA core или библиотеки (тип, документация, исходник), который допускает это значение;
- воспроизведение через публичный путь интеграции, а не ручная подстановка состояния в тесте.

Без evidence сценарий — вопрос, а не дефект: он не бывает Critical/Important и не блокирует gate. Если проверка показала, что состояния не бывает, находка закрывается `WON'T FIX` с записью, что искали, где и сколько случаев просмотрели; это законный исход, а не долг.

Код и тест под недостижимое состояние — дефект, а не страховка:

- ветка или fallback под то, чего не бывает, — мёртвый код: его покрывают тестами, описывают в docs, переносят при рефакторинге и боятся удалить;
- тест, который вручную подставляет невозможное состояние (число там, где API всегда отдаёт строку; два абонента на одном лицевом счёте), закрепляет вымышленный контракт и мешает упростить код;
- синтетика фикстур сверяется с реальными снимками по типам и формам; расхождение фикстуры с HAR чинится в фикстуре, а не кодом под фикстуру.

Граница с проверкой входа: ответ оператора — внешний вход, его форма проверяется один раз на границе разбора, и неожиданная форма идёт одним путём (drift → лог и безопасный отказ). Это не сценарий и evidence не требует. Отдельная ветка под конкретную комбинацию значений внутри валидного ответа — сценарий, и для неё нужен evidence.

## Anti-patterns этого проекта (lessons learned)

Реальные грабли, на которые мы наступили:

1. **A-66 эксперимент** (PR #44 X / #45 Y / #46 Z): 3 параллельных PR с 3 разными гипотезами «как лечить мигание видео». **Без diagnostic — без понимания root cause**. Из 3 — 2 закрыты, 1 merged. Потеря ~4 часов работы.

2. **A-69 cache + A-70 revert update_source** (PR #52 / #53): ещё 2 PR на ту же тему, тоже **без trace-evidence**. Оба закрыты без merge после того как finally сделали trace-logging и нашли что root cause — HA Stream `preload_stream` toggle на стороне юзера, а не cache/restart logic.

3. **Что сработало**: 5-минутный patch с `traceback.extract_stack()` в `stream_source()` + restart HA + grep `DIAG` в логе → за 1 цикл показал caller chain и root cause.

4. **#116, PR #119 — гипотетические сценарии ревьюеров**. Ревьюеры предложили закрыть «несколько абонентов на одном лицевом счёте», «`account_id` числом в записи» и «вход по паролю на номер с несколькими абонентами»; координатор передал их без проверки, и implementer добавил под них три коммита кода и тестов. Код приложения показал, что такого состояния нет: токен привязан на сервере к одному абоненту — SMS-вход подтверждает выбранный договор с его `subscriberId`, ER ID привязывает сессию к одному `customerId`, мульти-аккаунта в сессии нет; в HAR все 25 ответов `subscriber-places` без фильтра содержат одну запись, а «владелец + гость» приходят только на `?placeId=` — это участники места, а не места токена. По дороге координатор дважды выдал вывод сильнее данных: сначала «не бывает» по 3 аккаунтам из HAR, потом «в HAR есть токен со своим и гостевым адресом» по ответам `?placeId=`; на втором PR успел обрасти шагом выбора адреса и шестью раундами ревью, пока проверка по APK его не сняла. Коммиты выброшены, находки закрыты `WON'T FIX`. Проверка достижимости должна была идти до кода и начинаться с кода приложения, а вывод из HAR — учитывать, каким запросом получен ответ. Несколько договоров на одном номере достижимы (экран выбора договора в приложении), но выбор делается до SMS, и токен получает один абонент. Тем же путём из PR ушёл запасной `GET /rest/v1/subscribers/profiles`: приложение его не вызывает.

## Связь

- `.agents/rules/pre-pr-checklist.md` — gate `ROOT_CAUSE_CONFIRMED` встроен в pre-PR sequence для bug-fix PR.
- `docs/aidd/quality-gates.md` — формальное определение gate (TBD при следующей синхронизации).
- Skill `debugging-and-error-recovery` — методология trace-driven debugging.
- Skill `incremental-implementation` — slice по slice, каждый slice c verification (включая diagnostic для bug-fix slice).

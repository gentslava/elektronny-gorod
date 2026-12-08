# Runbook: Testing

Как запускать тесты. План тестов — в [`testing/strategy.md`](../../testing/strategy.md).

## Текущий статус

Suite зелёный; config flow и миграции покрыты реальными PHC-тестами. Состав модулей, инварианты и известные gaps ведутся в [`testing/strategy.md`](../../testing/strategy.md), а не дублируются здесь.

## Установка

Пины — те же, что в CI (`PHC_VERSION` и `HA_VERSION` в `env` workflow); копий версий здесь нет, чтобы не разъехаться. Сборки PHC под HA 2026.12 нет, поэтому ядро ставится поверх неё вторым шагом; pip печатает конфликт с пином PHC — это ожидаемо.

```bash
pin() { sed -n "s/^  $1: '\(.*\)'/\1/p" .github/workflows/python-tests.yaml; }
python3.14 -m venv .venv
.venv/bin/pip install "pytest-homeassistant-custom-component==$(pin PHC_VERSION)"
.venv/bin/pip install -r requirements_test.txt
.venv/bin/pip install "homeassistant==$(pin HA_VERSION)"
# PyAV для remux-тестов архива — версия из manifest `stream` установленного ядра
.venv/bin/pip install "$(.venv/bin/python -c 'import importlib.util, json, pathlib; m = pathlib.Path(importlib.util.find_spec("homeassistant").origin).parent / "components/stream/manifest.json"; print(next(r for r in json.loads(m.read_text())["requirements"] if r.startswith("av==")))')"
# go2rtc-client для тестов с настоящим WebRTC-провайдером go2rtc ядра — версия из manifest `go2rtc`
.venv/bin/pip install "$(.venv/bin/python -c 'import importlib.util, json, pathlib; m = pathlib.Path(importlib.util.find_spec("homeassistant").origin).parent / "components/go2rtc/manifest.json"; print(next(r for r in json.loads(m.read_text())["requirements"] if r.startswith("go2rtc-client==")))')"
```

## Запуск

Пока PHC под HA 2026.12 не вышел, plain `pytest` на этом окружении не стартует: плагин PHC импортирует `httpx` раньше ядра и берёт `_clear_logger_overwrites` по старому пути. Обход — тот же, что в шаге «Run pytest» CI (там же обоснование каждой строки); `eg_pytest` ниже — его локальная копия, которая уходит вместе с ним.

```bash
eg_pytest() {
  PYTHONPATH=. .venv/bin/python -c 'import sys, homeassistant
from homeassistant.components import logger
from homeassistant.components.logger import helpers
logger._clear_logger_overwrites = helpers._clear_logger_overwrites
import pytest
sys.exit(pytest.main(sys.argv[1:]))' "$@"
}

# все тесты (канонический локальный gate)
eg_pytest tests/ -q

# конкретный файл
eg_pytest tests/test_config_flow.py -v

# конкретный тест
eg_pytest tests/test_config_flow.py::test_user_phone_sms_skip_go2rtc -v

# с покрытием, как в CI
eg_pytest tests/ --cov=custom_components.elektronny_gorod --cov-branch \
    --cov-report=term-missing --cov-report=xml -q
```

После выхода PHC под 2026.12 `HA_VERSION` и обход удаляются, и запуск снова — `PYTHONPATH=. .venv/bin/pytest tests/ -q`.

## Mock-стратегия

| Что мокаем | Чем | Когда |
|---|---|---|
| HTTP к `myhome.proptech.ru` | `AsyncMock` на `api.http.*` / mock сессии | API и config-flow tests |
| HA core (`hass`, ConfigEntry) | `pytest-homeassistant-custom-component` | все integration tests |
| `async_setup_entry` для config-flow | `patch` | как в текущем conftest.py |
| go2rtc HTTP | прямой mock `session.*` | go2rtc tests |
| Время / UUID | `unittest.mock.patch` | для стабильных fixtures |

## Config flow examples

Исполняемые примеры находятся в `tests/test_config_flow.py`; миграции — в `tests/test_init.py`. Не копируйте fixtures в runbook: тесты являются source of truth и проверяются CI.

## Что НЕ делать

- 🔴 Не «исправлять» тест, чтобы он зелёный при сломанном коде.
- 🔴 Не использовать реальный API оператора в тестах (rate limits + privacy).
- 🔴 Не оставлять `print()` / реальный network в тестах.

## CI

`.github/workflows/python-tests.yaml` запускает pytest на одном ядре — минимальной поддерживаемой Home Assistant, она же проверяемая (сейчас минимум и текущая версия совпадают).

## Quality gate

`TESTS_PASS` — требуется для merge.

## Next reading

- [`../../testing/strategy.md`](../../testing/strategy.md) — полный test plan
- [`../quality-gates.md`](../quality-gates.md) — критерии TESTS_PASS

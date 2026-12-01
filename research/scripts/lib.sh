#!/usr/bin/env bash
# lib.sh
# Общая библиотека для всех скриптов research/scripts/.
# Подключается через `source research/scripts/lib.sh`.
#
# Порядок установки переменных (по приоритету, выше = выигрывает):
#   1. Уже установленные env-переменные (CI / shell export).
#   2. research/scripts/.env (optional override).
#   3. Built-in defaults (ниже в этом файле).
#
# Не запускать напрямую.

set -euo pipefail

# Resolve repo root (один уровень вверх от research/scripts/)
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

# 1) Подгружаем .env, если существует
if [[ -f research/scripts/.env ]]; then
    # shellcheck disable=SC1091
    set -a
    source research/scripts/.env
    set +a
fi

# 2) Built-in defaults (применяются, если не заданы выше)
: "${AVD_NAME:=}"                                       # детектится autodetect-ом, см. 00a-detect.sh
: "${BASELINE_SNAPSHOT:=logged-in-baseline}"
: "${APP_PACKAGE:=}"                                    # детектится из APK
: "${APP_MAIN_ACTIVITY:=}"                              # детектится из APK
: "${ORIGINAL_APK:=research/apk/myhome-original.apk}"
: "${PATCHED_APK:=research/apk/myhome-patched.apk}"
: "${MITM_PORT:=8080}"
: "${MITM_DUMP_DIR:=research/api}"
: "${BASELINE_META:=research/scripts/.baseline-meta}"
: "${ADB_SERIAL:=}"                                     # пусто = autodetect, см. require_adb_serial
: "${ADB_TIMEOUT:=60}"                                  # секунд на один вызов adb_dev
: "${APP_ACCOUNT_TYPE:=}"                               # пусто = из authenticator пакета APP_PACKAGE

# 3) Helpers

die() {
    echo "❌ $*" >&2
    exit 1
}

require_cmd() {
    command -v "$1" >/dev/null 2>&1 || die "Команда '$1' не найдена в \$PATH"
}

require_file() {
    [[ -f "$1" ]] || die "Файл не найден: $1"
}

require_var() {
    local name="$1"
    if [[ -z "${!name:-}" ]]; then
        die "Переменная $name не задана. Запусти ./research/scripts/00a-detect.sh"
    fi
}

# run_with_timeout <seconds> <cmd...> — adb на перегруженном хосте может
# подвиснуть; без timeout/gtimeout в PATH команда идёт без ограничения.
run_with_timeout() {
    local secs="$1"
    shift
    if command -v timeout >/dev/null 2>&1; then
        timeout "$secs" "$@"
    elif command -v gtimeout >/dev/null 2>&1; then
        gtimeout "$secs" "$@"
    else
        "$@"
    fi
}

# ---------- adb: одно устройство на все вызовы ----------
#
# К adb может быть подключено несколько устройств (эмулятор + ТВ-приставка
# по сети), и `adb` без `-s` тогда падает с «more than one device». Все
# скрипты зовут adb только через adb_dev, который подставляет ADB_SERIAL.

# Серийники эмуляторов в `adb devices` (любое состояние).
list_emulator_serials() {
    run_with_timeout 15 adb devices </dev/null \
        | awk 'NR > 1 && $1 ~ /^emulator-[0-9]+$/ {print $1}'
}

# Выбирает ADB_SERIAL: явный env/.env → единственный эмулятор в `adb devices`
# → emulator-5554 (эмулятор ещё не запущен; 02-snapshot-load.sh поднимет его
# на этом порту). Несколько эмуляторов без явного ADB_SERIAL — ошибка.
require_adb_serial() {
    require_cmd adb
    if [[ -n "$ADB_SERIAL" ]]; then
        export ADB_SERIAL
        return 0
    fi
    local serials count
    serials=$(list_emulator_serials) || die "adb devices не ответил за 15 с"
    count=$(grep -c . <<< "$serials" || true)
    case "$count" in
        0) ADB_SERIAL="emulator-5554" ;;
        1) ADB_SERIAL="$serials" ;;
        *) die "Несколько эмуляторов в adb devices: $(tr '\n' ' ' <<< "$serials")— задай ADB_SERIAL=emulator-NNNN" ;;
    esac
    echo "→ adb serial: $ADB_SERIAL (задай ADB_SERIAL, чтобы выбрать другой)" >&2
    export ADB_SERIAL
}

# Как require_adb_serial, но только для эмулятора: скрипты, которые
# перезапускают AVD или удаляют приложение, не должны дойти до реального
# телефона, оставшегося в ADB_SERIAL. Ставит EMULATOR_PORT.
require_emulator_serial() {
    require_adb_serial
    [[ "$ADB_SERIAL" =~ ^emulator-([0-9]+)$ ]] \
        || die "ADB_SERIAL=$ADB_SERIAL — не эмулятор; скрипт работает только с AVD"
    EMULATOR_PORT="${BASH_REMATCH[1]}"
    export EMULATOR_PORT
}

# adb_dev <adb args...> — adb -s $ADB_SERIAL с таймаутом ADB_TIMEOUT.
# Долгие операции: `ADB_TIMEOUT=300 adb_dev install ...`. В сообщение о
# таймауте попадает только подкоманда: аргументы могут быть секретами
# (`shell input text <пароль>` в 07-auth-flow.sh).
#
# stdin всегда /dev/null: GNU timeout запускает команду в своей process
# group, и `adb shell`, читающий терминал, останавливается по SIGTTIN; в
# циклах `while read` adb к тому же съедал бы ввод цикла. Ни одному вызову
# в скриптах stdin не нужен.
adb_dev() {
    [[ -n "$ADB_SERIAL" ]] || require_adb_serial
    local rc=0
    run_with_timeout "$ADB_TIMEOUT" adb -s "$ADB_SERIAL" "$@" </dev/null || rc=$?
    if [[ "$rc" -eq 124 ]]; then
        echo "❌ adb $1 ($ADB_SERIAL): нет ответа за ${ADB_TIMEOUT} с" >&2
    fi
    return "$rc"
}

# Состояние ADB_SERIAL в `adb devices` (device/offline/...), пусто — нет.
adb_serial_state() {
    run_with_timeout 15 adb devices </dev/null \
        | awk -v s="$ADB_SERIAL" '$1 == s {print $2}'
}

# ---------- AccountManager приложения ----------
#
# Начиная с 9.11 приложение хранит токен в Android AccountManager, а не в
# своих data: `pm clear` его не трогает. Имена аккаунтов (логин/телефон) —
# PII: dumpsys account читается в переменную и никогда не печатается.

_dumpsys_account() {
    adb_dev shell dumpsys account | tr -d '\r'
}

# Тип аккаунта приложения: APP_ACCOUNT_TYPE или type authenticator-а,
# объявленного пакетом APP_PACKAGE. Пусто — пакет аутентификатор не объявляет
# (или не установлен).
app_account_type() {
    if [[ -n "$APP_ACCOUNT_TYPE" ]]; then
        printf '%s\n' "$APP_ACCOUNT_TYPE"
        return 0
    fi
    require_var APP_PACKAGE
    local dump
    dump=$(_dumpsys_account) || return 1
    awk -v pkg="ComponentInfo{$APP_PACKAGE/" '
        index($0, "AuthenticatorDescription {type=") && index($0, pkg) {
            sub(/.*AuthenticatorDescription \{type=/, "")
            sub(/\}.*/, "")
            print
            exit
        }' <<< "$dump"
}

# Число аккаунтов типа $1 на устройстве (без имён). Считаются только строки
# списка «Accounts:», которые начинаются с `Account {`: тот же аккаунт ещё
# упоминается в строках «Active Sessions».
app_account_count() {
    local type="$1" dump
    dump=$(_dumpsys_account) || return 1
    awk -v t=", type=$type}" '
        /^[[:space:]]*Account \{name=/ && substr($0, length($0) - length(t) + 1) == t {n++}
        END {print n + 0}' <<< "$dump"
}

# ---------- AVD ----------

# Каталог AVD: path= из <AVD_HOME>/<name>.ini, иначе <AVD_HOME>/<name>.avd.
avd_dir() {
    local name="$1" home ini dir=""
    home="${ANDROID_AVD_HOME:-$HOME/.android/avd}"
    ini="$home/$name.ini"
    if [[ -f "$ini" ]]; then
        dir=$(sed -n 's/^path=//p' "$ini" | head -1)
    fi
    [[ -n "$dir" && -d "$dir" ]] || dir="$home/$name.avd"
    [[ -d "$dir" ]] || die "Каталог AVD '$name' не найден ($dir)"
    printf '%s\n' "$dir"
}

# 0 — образ AVD с Google Play: user-сборка, без `adb root` и без
# поддержки `-writable-system`.
avd_is_play_image() {
    local config
    config="$(avd_dir "$1")/config.ini"
    grep -qE '^(tag\.id|tag\.ids|image\.sysdir\.1)=.*playstore' "$config" 2>/dev/null
}

# Доступно вызывающему скрипту
export REPO_ROOT

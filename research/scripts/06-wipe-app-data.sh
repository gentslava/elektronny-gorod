#!/usr/bin/env bash
# 06-wipe-app-data.sh [-y]
# Приводит приложение в разлогиненное состояние. Для класса B (auth-сценарии).
#
# С 9.11 приложение хранит токен в Android AccountManager (тип аккаунта =
# authenticator пакета, у «Мой Дом» — ru.inetra.intercom), и `pm clear` его не
# трогает: после него приложение остаётся залогиненным. На Play-образе нет
# root, а `cmd account` удалять аккаунты не умеет, поэтому аккаунт удаляется
# штатным путём Android: при удалении пакета-аутентификатора система удаляет
# его аккаунты. Скрипт снимает с устройства установленные APK (base + split),
# удаляет пакет и ставит те же APK обратно — версия и подпись не меняются,
# data, runtime-разрешения и аккаунт сбрасываются. Если аккаунта нет —
# достаточно `pm clear`.
#
# Логаут через само приложение не используется: неизвестно, отзывает ли он
# токен на сервере, а это сломало бы baseline.
#
# Baseline snapshot НЕ затрагивается: 02-snapshot-load.sh вернёт и data, и
# аккаунт.
#
#   -y   без интерактивного подтверждения (для агента)

set -euo pipefail

# shellcheck source=research/scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

ASSUME_YES=0
case "${1:-}" in
    -y|--yes) ASSUME_YES=1 ;;
    "") ;;
    *) echo "Usage: $0 [-y]" >&2; exit 2 ;;
esac

require_var APP_PACKAGE
require_emulator_serial

# Пути установленных APK пакета (base + split), по одному на строку.
apk_paths() {
    adb_dev shell pm path "$APP_PACKAGE" </dev/null | tr -d '\r' | sed -n 's/^package://p'
}

[[ "$(adb_serial_state)" == "device" ]] || die "$ADB_SERIAL не подключён (adb devices)"
[[ -n "$(apk_paths)" ]] || die "$APP_PACKAGE не установлен на $ADB_SERIAL"

echo "⚠️  $APP_PACKAGE на $ADB_SERIAL будет разлогинен: data и аккаунт приложения удаляются."
echo "    Baseline snapshot НЕ затрагивается (вернуть — 02-snapshot-load.sh)."
if ((ASSUME_YES == 0)); then
    echo ""
    read -rp "Продолжить? [y/N] " ans
    [[ "$ans" =~ ^[Yy]$ ]] || { echo "Отмена."; exit 0; }
fi

ACCOUNT_TYPE=$(app_account_type) || die "Не удалось прочитать dumpsys account"

wait_account_gone() {
    local _
    for ((_ = 0; _ < 15; _++)); do
        (($(app_account_count "$ACCOUNT_TYPE") == 0)) && return 0
        sleep 1
    done
    return 1
}

# Команда восстановления, пока пакет удалён, а APK ещё не поставлены
# обратно. Печатается при любом выходе — ошибке, Ctrl+C, kill (кроме -9).
RESTORE_CMD=""
print_restore_hint() {
    [[ -n "$RESTORE_CMD" ]] || return 0
    echo "❌ $APP_PACKAGE удалён с $ADB_SERIAL, но не поставлен обратно. Восстановить:" >&2
    echo "   $RESTORE_CMD" >&2
    echo "   или вернуть baseline: ./research/scripts/02-snapshot-load.sh" >&2
}
trap print_restore_hint EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

reinstall_app() {
    local apk_dir out paths p
    local -a files=()
    apk_dir=$(mktemp -d "${TMPDIR:-/tmp}/eg-wipe-apk.XXXXXX")

    paths=$(apk_paths)
    [[ -n "$paths" ]] || die "pm path $APP_PACKAGE пуст"

    echo "→ Снимаю APK с устройства → $apk_dir"
    while IFS= read -r p; do
        [[ -n "$p" ]] || continue
        ADB_TIMEOUT=300 adb_dev pull "$p" "$apk_dir/$(basename "$p")" </dev/null >/dev/null
        [[ -s "$apk_dir/$(basename "$p")" ]] || die "Не снят $(basename "$p")"
        files+=("$apk_dir/$(basename "$p")")
    done <<< "$paths"

    echo "→ Удаляю $APP_PACKAGE (Android удаляет аккаунты его authenticator-а)..."
    # Подсказка взводится до uninstall: при таймауте adb пакет на устройстве
    # мог успеть удалиться.
    RESTORE_CMD="adb -s $ADB_SERIAL install-multiple $apk_dir/*.apk"
    out=$(ADB_TIMEOUT=120 adb_dev uninstall "$APP_PACKAGE" </dev/null 2>&1 | tr -d '\r') || true
    if ! grep -q '^Success' <<< "$out"; then
        # Пакет на месте — восстанавливать нечего.
        [[ -z "$(apk_paths)" ]] || RESTORE_CMD=""
        die "uninstall не ответил Success: $out. APK — в $apk_dir"
    fi

    if ! wait_account_gone; then
        echo "❌ После uninstall аккаунт type=$ACCOUNT_TYPE остался." >&2
        echo "   Удали вручную: Настройки → Аккаунты → аккаунт приложения → Удалить аккаунт." >&2
    fi

    echo "→ Ставлю те же APK обратно..."
    out=$(ADB_TIMEOUT=300 adb_dev install-multiple "${files[@]}" </dev/null 2>&1 | tr -d '\r') || true
    grep -q '^Success' <<< "$out" || die "install-multiple не удался: $out"
    RESTORE_CMD=""
    rm -rf "$apk_dir"
    echo "✓ $APP_PACKAGE переустановлен (${#files[@]} APK)"
}

if [[ -n "$ACCOUNT_TYPE" ]] && (($(app_account_count "$ACCOUNT_TYPE") > 0)); then
    echo "→ Аккаунт type=$ACCOUNT_TYPE есть в AccountManager; pm clear его не удалит."
    reinstall_app
else
    adb_dev shell pm clear "$APP_PACKAGE" </dev/null
    echo "✓ Data $APP_PACKAGE очищена."
fi

# ---------- Проверка ----------
[[ -n "$(apk_paths)" ]] || die "$APP_PACKAGE не установлен после wipe"
if [[ -n "$ACCOUNT_TYPE" ]]; then
    COUNT=$(app_account_count "$ACCOUNT_TYPE")
    ((COUNT == 0)) || die "Аккаунт type=$ACCOUNT_TYPE остался ($COUNT шт.) — приложение НЕ разлогинено"
    echo "✓ Аккаунтов type=$ACCOUNT_TYPE нет — приложение разлогинено."
else
    echo "  ⚠️  $APP_PACKAGE не объявляет AccountManager-аккаунт; очищены только data."
fi
echo ""
echo "Дальше: 03-app-start.sh → 04-capture-start.sh login-flow → manual login → 05-capture-stop.sh"
echo "Вернуть залогиненное состояние: 02-snapshot-load.sh"

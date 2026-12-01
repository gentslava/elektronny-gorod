#!/usr/bin/env bash
# 01-baseline-setup.sh
# Полу-автоматическое создание baseline snapshot.
# Запускается один раз на новую версию APK (или при истечении access_token).
#
# Два режима — по образу AVD:
#   - google_apis (не Play): эмулятор с -writable-system, mitmproxy CA
#     ставится в системные сертификаты через adb root + remount;
#   - google_apis_playstore: user-сборка без adb root, -writable-system не
#     поддерживается; CA ставится вручную как пользовательский (APK после
#     apk-mitm доверяет user-сертификатам).
# Режим записывается в .baseline-meta (`writable_system:`): 02-snapshot-load.sh
# запускает эмулятор с теми же флагами, иначе snapshot не грузится.
#
# Что автоматизируется:
#   - установка mitmproxy CA (system-режим)
#   - установка пропатченного APK
#   - настройка proxy
# Что НЕ автоматизируется (human required):
#   - старт эмулятора (команда печатается)
#   - установка CA как пользовательского (Play-режим)
#   - SMS login в приложении
#   - подтверждение что главный экран открылся и загрузился
#
# В конце пользователь подтверждает готовность → snapshot save.
#
# См. ADR-0007.

set -euo pipefail

# shellcheck source=research/scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"


if [[ ! -f "$PATCHED_APK" ]]; then
    echo "❌ $PATCHED_APK не найден. Запусти ./research/scripts/00-patch-apk.sh"
    exit 1
fi

require_var AVD_NAME
require_adb_serial
[[ "$ADB_SERIAL" =~ ^emulator-([0-9]+)$ ]] || die "ADB_SERIAL=$ADB_SERIAL — не эмулятор"
EMULATOR_PORT="${BASH_REMATCH[1]}"

if avd_is_play_image "$AVD_NAME"; then
    WRITABLE="no"
    EMU_CMD="emulator -avd $AVD_NAME -port $EMULATOR_PORT -no-snapshot-load"
else
    WRITABLE="yes"
    EMU_CMD="emulator -avd $AVD_NAME -port $EMULATOR_PORT -writable-system -no-snapshot-load"
fi

# Host IP для AVD (10.0.2.2 — это «хост» с точки зрения AVD)
HOST_IP="10.0.2.2"

echo "=== Step 1/6: Start emulator (writable system: $WRITABLE) ==="
echo "Если AVD уже запущен — остановите его (adb -s $ADB_SERIAL emu kill) и запустите этот скрипт снова."
echo ""
echo "Запустить:"
echo "  $EMU_CMD &"
echo ""
read -rp "Эмулятор запущен и загрузился? [Enter]"

echo "=== Step 2/6: Wait for device ==="
ADB_TIMEOUT=300 adb_dev wait-for-device
# shellcheck disable=SC2016  # $(getprop) раскрывается на устройстве
ADB_TIMEOUT=300 adb_dev shell 'while [[ -z $(getprop sys.boot_completed) ]]; do sleep 1; done'
echo "✓ Device ready ($ADB_SERIAL)"

echo "=== Step 3/6: Install mitmproxy CA ==="
if [[ ! -f ~/.mitmproxy/mitmproxy-ca-cert.pem ]]; then
    echo "❌ mitmproxy CA не найден в ~/.mitmproxy/."
    echo "   Запусти mitmproxy один раз, чтобы он создал ключи: mitmproxy"
    exit 1
fi

if [[ "$WRITABLE" == "yes" ]]; then
    # Compute Android hashed name for the cert
    HASH=$(openssl x509 -inform PEM -subject_hash_old -in ~/.mitmproxy/mitmproxy-ca-cert.pem | head -1)
    CERT_FILE="${HASH}.0"

    cp ~/.mitmproxy/mitmproxy-ca-cert.pem "/tmp/$CERT_FILE"

    adb_dev root
    ADB_TIMEOUT=120 adb_dev wait-for-device
    adb_dev remount
    adb_dev push "/tmp/$CERT_FILE" "/system/etc/security/cacerts/$CERT_FILE"
    adb_dev shell chmod 644 "/system/etc/security/cacerts/$CERT_FILE"
    rm "/tmp/$CERT_FILE"
    echo "✓ mitmproxy CA installed in /system/etc/security/cacerts/"
else
    adb_dev push ~/.mitmproxy/mitmproxy-ca-cert.pem /sdcard/Download/mitmproxy-ca-cert.pem
    echo "Play-образ: adb root недоступен, CA ставится как пользовательский."
    echo "  Настройки → Шифрование и учётные данные → Установить сертификат"
    echo "  → Сертификат ЦС → Download/mitmproxy-ca-cert.pem"
    read -rp "CA установлен? [Enter]"
fi

echo "=== Step 4/6: Install patched APK ==="
ADB_TIMEOUT=300 adb_dev install -r "$PATCHED_APK"
echo "✓ APK installed: $APP_PACKAGE"

echo "=== Step 5/6: Configure proxy ==="
adb_dev shell settings put global http_proxy "$HOST_IP:$MITM_PORT"
echo "✓ Proxy set to $HOST_IP:$MITM_PORT"

echo "=== Step 6/6: Manual login + snapshot save ==="
echo ""
echo "⚠️  ТВОЯ ЧАСТЬ:"
echo "  1. Запусти mitmdump в отдельном терминале: mitmdump -p $MITM_PORT"
echo "  2. Открой приложение на эмуляторе ($APP_PACKAGE)"
echo "  3. Пройди SMS login (SMS придёт на твой физ номер)"
echo "  4. Дождись загрузки главного экрана"
echo "  5. Останови mitmdump (Ctrl+C) — это был preview, не сохраняем"
echo ""
read -rp "Готово? Можем save snapshot? [Enter]"

echo "→ Saving snapshot '$BASELINE_SNAPSHOT'..."
SAVE_OUT=$(ADB_TIMEOUT=300 adb_dev emu avd snapshot save "$BASELINE_SNAPSHOT" 2>&1 | tr -d '\r') || true
printf '%s\n' "$SAVE_OUT" | sed 's/^/  /'
if grep -q '^KO' <<< "$SAVE_OUT" || ! grep -qx 'OK' <<< "$SAVE_OUT"; then
    die "Snapshot '$BASELINE_SNAPSHOT' не сохранён"
fi

cat > "$BASELINE_META" <<EOF
# Baseline metadata
created: $(date -u +%Y-%m-%dT%H:%M:%SZ)
apk_path: $PATCHED_APK
apk_sha256: $(shasum -a 256 "$PATCHED_APK" | awk '{print $1}')
avd: $AVD_NAME
snapshot: $BASELINE_SNAPSHOT
writable_system: $WRITABLE
EOF

echo "✓ Baseline saved. Metadata: $BASELINE_META"
echo ""
echo "Дальше: запусти любой capture через ./research/scripts/02-snapshot-load.sh"

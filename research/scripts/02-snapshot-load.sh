#!/usr/bin/env bash
# 02-snapshot-load.sh
# Загружает baseline snapshot и проверяет, что он действительно загрузился.
#
# Snapshot грузится только в эмулятор, запущенный с теми же флагами образа,
# что и при `snapshot save`: baseline, снятый без `-writable-system`, в
# эмулятор с этим флагом не грузится («Device 'vendor' does not have the
# requested snapshot»), и наоборот. Поэтому скрипт:
#   1. определяет режим baseline: EMULATOR_WRITABLE_SYSTEM (yes|no) →
#      `writable_system:` в .baseline-meta → параметры запуска, записанные
#      эмулятором в snapshots/<snapshot>/snapshot.pb;
#   2. запускает эмулятор в этом режиме, а запущенный в другом — перезапускает;
#   3. после `snapshot load` требует OK от консоли эмулятора и uptime гостя,
#      совпадающий с VM clock snapshot-а; иначе падает и печатает параметры
#      запуска, с которыми baseline снят.
#
# Автоматически сравнивается только -writable-system. Остальные флаги,
# влияющие на образ и «железо» (-gpu, -memory, -cores, -selinux, -feature
# и т.п.), должны совпадать с параметрами запуска baseline — их задают в
# EMULATOR_EXTRA_ARGS; флаги окна (-no-window) на загрузку не влияют.
# EMULATOR_EXTRA_ARGS применяется только при старте эмулятора этим скриптом.

set -euo pipefail

# shellcheck source=research/scripts/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

: "${EMULATOR_WRITABLE_SYSTEM:=}"
: "${EMULATOR_EXTRA_ARGS:=}"
: "${EMULATOR_LOG:=/tmp/emulator.log}"
: "${EMULATOR_BOOT_TIMEOUT:=300}"

if [[ ! -f "$BASELINE_META" ]]; then
    echo "❌ Baseline не найден ($BASELINE_META). Запусти ./research/scripts/01-baseline-setup.sh"
    exit 1
fi

require_cmd emulator
require_var AVD_NAME
require_emulator_serial

AVD_DIR=$(avd_dir "$AVD_NAME")
SNAPSHOT_PB="$AVD_DIR/snapshots/$BASELINE_SNAPSHOT/snapshot.pb"
[[ -f "$SNAPSHOT_PB" ]] \
    || die "Snapshot '$BASELINE_SNAPSHOT' не найден в $AVD_DIR/snapshots/. Пересоздай baseline: 01-baseline-setup.sh"

# ---------- Режим baseline ----------

baseline_writable_system() {
    local value
    if [[ -n "$EMULATOR_WRITABLE_SYSTEM" ]]; then
        value="$EMULATOR_WRITABLE_SYSTEM"
        echo "  режим из EMULATOR_WRITABLE_SYSTEM" >&2
    else
        value=$(sed -n -E 's/^writable_system:[[:space:]]*//p' "$BASELINE_META" | head -1)
        if [[ -n "$value" ]]; then
            echo "  режим из $BASELINE_META" >&2
        elif LC_ALL=C grep -aq -- '-writable-system' "$SNAPSHOT_PB"; then
            value="yes"
            echo "  режим из параметров запуска в snapshot.pb" >&2
        else
            value="no"
            echo "  режим из параметров запуска в snapshot.pb" >&2
        fi
    fi
    case "$value" in
        yes|no) printf '%s\n' "$value" ;;
        *) die "writable_system: ожидается yes|no, получено '$value'" ;;
    esac
}

# Параметры запуска эмулятора, сохранённые в snapshot.pb: repeated string
# верхнего уровня, содержащий "-avd". Секретов в них нет — путь к emulator,
# имя AVD и флаги.
snapshot_launch_params() {
    command -v python3 >/dev/null 2>&1 || { echo "(нет python3 — не прочитаны)"; return 0; }
    python3 -I - "$SNAPSHOT_PB" 2>/dev/null <<'PY' || echo "(не прочитаны)"
import sys

data = open(sys.argv[1], "rb").read()
pos, fields = 0, {}


def varint():
    global pos
    shift = value = 0
    while True:
        byte = data[pos]
        pos += 1
        value |= (byte & 0x7F) << shift
        if byte < 0x80:
            return value
        shift += 7


while pos < len(data):
    key = varint()
    number, wire = key >> 3, key & 7
    if wire == 0:
        varint()
    elif wire == 1:
        pos += 8
    elif wire == 5:
        pos += 4
    elif wire == 2:
        size = varint()
        fields.setdefault(number, []).append(data[pos:pos + size])
        pos += size
    else:
        sys.exit(1)

for values in fields.values():
    if b"-avd" in values:
        print(" ".join(v.decode("utf-8", "replace") for v in values))
        sys.exit(0)
sys.exit(1)
PY
}

load_failed() {
    echo "  baseline снят с: $(snapshot_launch_params)" >&2
    echo "  эмулятор запущен с: $(avd_processes | head -1)" >&2
    die "$1"
}

echo "→ Режим baseline '$BASELINE_SNAPSHOT'..."
WRITABLE=$(baseline_writable_system)
if [[ "$WRITABLE" == "yes" ]] && avd_is_play_image "$AVD_NAME"; then
    die "Baseline требует -writable-system, но AVD '$AVD_NAME' на Play-образе, который этот флаг не поддерживает"
fi
echo "  -writable-system: $WRITABLE"

EMU_ARGS=(-avd "$AVD_NAME" -port "$EMULATOR_PORT" -no-snapshot-load)
[[ "$WRITABLE" == "yes" ]] && EMU_ARGS+=(-writable-system)
if [[ -n "$EMULATOR_EXTRA_ARGS" ]]; then
    read -r -a EXTRA <<< "$EMULATOR_EXTRA_ARGS"
    EMU_ARGS+=(${EXTRA[@]+"${EXTRA[@]}"})
fi

# ---------- Эмулятор ----------

# Командные строки процессов эмулятора этого AVD.
avd_processes() {
    # pgrep не печатает полную командную строку одинаково на macOS и Linux.
    # shellcheck disable=SC2009
    ps -axo command= | grep -E -- "(qemu-system|emulator).* -avd $AVD_NAME( |$)" | grep -v grep || true
}

wait_serial_gone() {
    local _
    # На выходе эмулятор может писать quickboot-snapshot — это небыстро.
    for ((_ = 0; _ < 180; _++)); do
        [[ -z "$(adb_serial_state)" && -z "$(avd_processes)" ]] && return 0
        sleep 1
    done
    die "Эмулятор $ADB_SERIAL не завершился за 180 с"
}

start_emulator() {
    echo "→ Запуск: emulator ${EMU_ARGS[*]}"
    nohup emulator "${EMU_ARGS[@]}" >"$EMULATOR_LOG" 2>&1 &
    echo "  emulator PID: $! (логи в $EMULATOR_LOG)"

    echo "→ Ожидание boot completed (до ${EMULATOR_BOOT_TIMEOUT} с)..."
    local waited=0 boot
    while ((waited < EMULATOR_BOOT_TIMEOUT)); do
        # Сначала пауза: сразу после `nohup … &` процесса qemu ещё может не быть.
        sleep 2
        ((waited += 2))
        if [[ -z "$(avd_processes)" ]]; then
            tail -20 "$EMULATOR_LOG" >&2 || true
            die "Эмулятор завершился при старте (см. $EMULATOR_LOG)"
        fi
        boot=$(run_with_timeout 10 adb -s "$ADB_SERIAL" shell getprop sys.boot_completed \
            </dev/null 2>/dev/null | tr -d '\r') || true
        [[ "$boot" == "1" ]] && { echo "✓ Device ready"; return 0; }
    done
    die "Эмулятор не загрузился за ${EMULATOR_BOOT_TIMEOUT} с (см. $EMULATOR_LOG)"
}

STATE=$(adb_serial_state)
if [[ -z "$STATE" ]]; then
    [[ -z "$(avd_processes)" ]] \
        || die "AVD '$AVD_NAME' уже запущен, но не как $ADB_SERIAL. Задай ADB_SERIAL или останови его"
    echo "→ Эмулятор $ADB_SERIAL не запущен."
    start_emulator
else
    [[ "$STATE" == "device" ]] \
        || die "$ADB_SERIAL в состоянии '$STATE'. Дождись загрузки или перезапусти эмулятор"
    RUNNING_AVD=$(adb_dev emu avd name | tr -d '\r' | head -1)
    [[ "$RUNNING_AVD" == "$AVD_NAME" ]] \
        || die "На $ADB_SERIAL запущен AVD '$RUNNING_AVD', а baseline — для '$AVD_NAME'"

    RUNNING_WRITABLE="no"
    if avd_processes | grep -q -- '-writable-system'; then
        RUNNING_WRITABLE="yes"
    fi
    if [[ "$RUNNING_WRITABLE" != "$WRITABLE" ]]; then
        echo "→ Эмулятор запущен с -writable-system=$RUNNING_WRITABLE, baseline снят с $WRITABLE — перезапускаю."
        adb_dev emu kill >/dev/null || true
        wait_serial_gone
        start_emulator
    else
        echo "✓ Эмулятор $ADB_SERIAL ($AVD_NAME) запущен в нужном режиме"
    fi
fi

# ---------- Загрузка и проверка ----------

# Uptime гостя, целые секунды.
guest_uptime() {
    adb_dev shell cat /proc/uptime | tr -d '\r' | awk '{print int($1)}'
}

# VM clock snapshot-а (секунды) из `snapshot list`; пусто — не найден.
snapshot_vm_clock() {
    adb_dev emu avd snapshot list | tr -d '\r' \
        | awk -v tag="$BASELINE_SNAPSHOT" '$2 == tag {
            split($NF, t, ":")
            print int(t[1] * 3600 + t[2] * 60 + t[3])
            exit
        }'
}

SNAP_CLOCK=$(snapshot_vm_clock)
[[ -n "$SNAP_CLOCK" ]] \
    || die "Эмулятор не видит snapshot '$BASELINE_SNAPSHOT' (adb emu avd snapshot list)"
PRE_UPTIME=$(guest_uptime)

echo "→ Loading snapshot '$BASELINE_SNAPSHOT'..."
LOAD_OUT=$(ADB_TIMEOUT=300 adb_dev emu avd snapshot load "$BASELINE_SNAPSHOT" 2>&1 \
    | tr -d '\r') || true
printf '%s\n' "$LOAD_OUT" | sed 's/^/  /'
if grep -q '^KO' <<< "$LOAD_OUT" || ! grep -qx 'OK' <<< "$LOAD_OUT"; then
    load_failed "Snapshot '$BASELINE_SNAPSHOT' не загружен. Если ошибка про 'does not have the requested snapshot' — флаги эмулятора не совпадают с baseline: -writable-system (EMULATOR_WRITABLE_SYSTEM=yes|no) или флаги образа/железа (EMULATOR_EXTRA_ARGS, см. «baseline снят с» выше)"
fi

ADB_TIMEOUT=120 adb_dev wait-for-device
POST_UPTIME=$(guest_uptime)

# После load гость продолжает с момента save: uptime ≈ VM clock snapshot-а
# (минус время загрузки ядра, плюс секунды с момента load). Если до load
# uptime уже был в этом окне, load должен был отмотать его назад.
in_window() {
    (($1 >= SNAP_CLOCK - 120 && $1 <= SNAP_CLOCK + 300))
}
if ! in_window "$POST_UPTIME" || { in_window "$PRE_UPTIME" && ((POST_UPTIME >= PRE_UPTIME)); }; then
    load_failed "Консоль ответила OK, но uptime гостя ${POST_UPTIME} с (до load ${PRE_UPTIME} с) не соответствует VM clock snapshot-а ${SNAP_CLOCK} с — snapshot не загружен"
fi
echo "✓ Snapshot loaded (uptime ${PRE_UPTIME} → ${POST_UPTIME} с, VM clock snapshot-а ${SNAP_CLOCK} с)"

if [[ -n "$APP_PACKAGE" ]]; then
    ACCOUNT_TYPE=$(app_account_type) || ACCOUNT_TYPE=""
    if [[ -z "$ACCOUNT_TYPE" ]]; then
        echo "  ⚠️  $APP_PACKAGE не объявляет AccountManager-аккаунт — залогиненность не проверена"
    elif (($(app_account_count "$ACCOUNT_TYPE") > 0)); then
        echo "✓ Аккаунт приложения на месте (type=$ACCOUNT_TYPE)"
    else
        echo "  ⚠️  Аккаунта type=$ACCOUNT_TYPE нет — baseline разлогинен, пересоздай его (01-baseline-setup.sh)"
    fi
fi

echo ""
echo "Метаданные baseline:"
sed 's/^/  /' "$BASELINE_META"

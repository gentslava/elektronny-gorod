// Единый конфиг-источник проверки совместимости. Все правила — здесь,
// UI только рендерит результат. Формулировки честные: без «100% работает».

import { project } from "./project";

export type Device = "intercom" | "camera" | "lock";
export type HaVersion = "ok" | "old" | "unknown";

export type FeatureId =
  | "video"
  | "audio"
  | "doorbell-event"
  | "talk"
  | "open-door"
  | "history"
  | "rtsp"
  | "motion-history";

export type Verdict =
  | "ok"
  | "ok-go2rtc"
  | "needs-https"
  | "experimental"
  | "unsupported"
  | "unknown";

export interface CompatInput {
  device: Device;
  haVersion: HaVersion;
  features: FeatureId[];
}

export interface CompatItem {
  feature: FeatureId;
  label: string;
  verdict: Verdict;
  note: string;
}

export interface CompatReport {
  blocked: boolean;
  summary: string;
  items: CompatItem[];
}

export const DEVICES: Record<Device, string> = {
  intercom: "Домофон",
  camera: "Камера",
  lock: "Калитка",
};

/**
 * Что показывать для устройства: только то, что у него есть. Перечислять,
 * чего у камеры нет (двери, звонка), пользователю незачем.
 */
export const DEVICE_FEATURES: Record<Device, FeatureId[]> = {
  intercom: ["video", "doorbell-event", "open-door", "history", "audio", "talk", "rtsp"],
  camera: ["video", "audio", "rtsp", "motion-history"],
  lock: ["open-door"],
};

export const FEATURES: Record<FeatureId, { label: string; devices: Device[] }> = {
  video: { label: "Видео", devices: ["intercom", "camera"] },
  audio: { label: "Звук", devices: ["intercom", "camera"] },
  "doorbell-event": { label: "Уведомление о звонке", devices: ["intercom"] },
  talk: { label: "Разговор с гостем", devices: ["intercom"] },
  "open-door": { label: "Открытие двери", devices: ["intercom", "lock"] },
  history: { label: "История звонков", devices: ["intercom"] },
  rtsp: { label: "Камеры в других программах", devices: ["intercom", "camera"] },
  "motion-history": { label: "История движения камеры", devices: ["camera"] },
};

// Из project.ts, а не копией: минимум обязан совпадать с hacs.json (docs/sync.md).
const MIN_HA = project.minHomeAssistant;

function itemFor(feature: FeatureId, device: Device): CompatItem {
  const meta = FEATURES[feature];
  const base = { feature, label: meta.label };

  if (!meta.devices.includes(device)) {
    const deviceNote: Record<FeatureId, string> = {
      "doorbell-event": "События звонка приходят от домофона, а не от камеры.",
      talk: "Разговор возможен только с домофоном.",
      "open-door": "Открывать можно домофоны и замки; у камер нет замка.",
      history: "История вызовов ведётся по домофону.",
      video: "У замка нет видеопотока.",
      audio: "У замка нет аудиопотока.",
      rtsp: "RTSP публикуется для камер и домофонов.",
      "motion-history": "История движения доступна для камер.",
    };
    return {
      ...base,
      verdict: "unsupported",
      note: deviceNote[feature],
    };
  }

  switch (feature) {
    case "video":
      return {
        ...base,
        verdict: "ok",
        note:
          "Снимки и прямое видео работают сразу. Ссылка оператора живёт около 30 минут. Для долгого просмотра подключите go2rtc.",
      };
    case "audio":
      return {
        ...base,
        verdict: "ok-go2rtc",
        note:
          "Подключите поток через go2rtc — появится звук, видео будет меньше задерживаться. В Home Assistant 2024.11 и новее go2rtc уже встроен.",
      };
    case "doorbell-event":
      return {
        ...base,
        verdict: "ok",
        note:
          "Звонок приходит через FCM, как в приложении оператора. Проверять сервер по таймеру не нужно.",
      };
    case "talk":
      return {
        ...base,
        verdict: "needs-https",
        note:
          "Ответить и услышать гостя можно сразу. Чтобы гость услышал вас, откройте Home Assistant по https:// и разрешите микрофон. Эта функция требует дополнительной настройки.",
      };
    case "open-door":
      return {
        ...base,
        verdict: "ok",
        note: "Дверь можно открыть из карточки, уведомления или сценария. В Home Assistant за это отвечает lock.",
      };
    case "history":
      return {
        ...base,
        verdict: "ok",
        note:
          "Принятые и пропущенные звонки сохраняются в истории. Есть готовая карточка с фильтрами.",
      };
    case "rtsp":
      return {
        ...base,
        verdict: "ok-go2rtc",
        note:
          "Включите публикацию камер в настройках — у них появятся постоянные RTSP-адреса для плеера или видеорегистратора. По умолчанию она выключена. Доступ к сети и её защиту настраиваете вы.",
      };
    case "motion-history":
      return {
        ...base,
        verdict: "experimental",
        note:
          "Включается отдельно и по умолчанию скрыта. После включения Home Assistant регулярно проверяет историю выбранной камеры. У камер соседних подъездов этой функции нет.",
      };
  }
}

export function checkCompatibility(input: CompatInput): CompatReport {
  if (input.haVersion === "old") {
    return {
      blocked: true,
      summary: `Нужен Home Assistant ${MIN_HA} или новее. Обновите Home Assistant — остальное совместимо.`,
      items: [],
    };
  }

  const features = input.features.length
    ? input.features
    : (Object.keys(FEATURES) as FeatureId[]);
  const items = features.map((f) => itemFor(f, input.device));

  const supported = items.filter((i) => i.verdict !== "unsupported").length;
  const versionNote =
    input.haVersion === "unknown"
      ? ` Версию Home Assistant проверьте в «Настройки → Система» (нужна ${MIN_HA}+).`
      : "";

  const summary =
    supported === 0
      ? `У этого устройства нет выбранных функций. Проверьте тип устройства. Если это ошибка, напишите на GitHub.${versionNote}`
      : `Работает с Дом.ру и Электронным городом: у них одно API, выбирать оператора не нужно.${versionNote}`;

  return { blocked: false, summary, items };
}

/**
 * Что нужно, чтобы функция заработала. У «сразу» подписи нет: группа уже
 * говорит, что настраивать ничего не надо.
 */
export const VERDICT_LABELS: Record<Verdict, string> = {
  ok: "",
  "ok-go2rtc": "через go2rtc",
  "needs-https": "по https://",
  experimental: "включить в настройках",
  unsupported: "",
  unknown: "пока не знаем",
};

export type VerdictGroup = "ready" | "setup";

/** Группы отчёта: что работает сразу и что заработает после настройки. */
export const VERDICT_GROUPS: Record<VerdictGroup, { title: string; verdicts: Verdict[] }> = {
  ready: { title: "Работает сразу", verdicts: ["ok"] },
  setup: { title: "Нужна настройка", verdicts: ["ok-go2rtc", "needs-https", "experimental", "unknown"] },
};

/** Функции устройства по группам; то, чего у устройства нет, не показываем. */
export function groupItems(items: CompatItem[]): { group: VerdictGroup; title: string; items: CompatItem[] }[] {
  return (Object.keys(VERDICT_GROUPS) as VerdictGroup[])
    .map((group) => ({
      group,
      title: VERDICT_GROUPS[group].title,
      items: items.filter((i) => VERDICT_GROUPS[group].verdicts.includes(i.verdict)),
    }))
    .filter((g) => g.items.length > 0);
}

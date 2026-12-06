// Мастер установки: чистая логика «ответы → персональный план».
// UI рендерит вопросы и план, вся ветвящаяся логика — здесь (тестируется vitest).

import { project } from "./project";

export type WizardAnswers = {
  hasHA?: "yes" | "no";
  hasHACS?: "yes" | "no" | "what";
  wantAudio?: "yes" | "no";
  wantTalk?: "yes" | "no";
  hasHTTPS?: "yes" | "no" | "dontknow";
  wantRtsp?: "yes" | "no";
};

export interface WizardQuestion {
  id: keyof WizardAnswers;
  title: string;
  hint?: string;
  options: { value: string; label: string }[];
  /** Показывать ли вопрос при текущих ответах. */
  visible: (a: WizardAnswers) => boolean;
}

export const QUESTIONS: WizardQuestion[] = [
  {
    id: "hasHA",
    title: "У вас уже есть Home Assistant?",
    hint: "Это бесплатная система умного дома. Интеграция работает внутри неё.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
    ],
    visible: () => true,
  },
  {
    id: "hasHACS",
    title: "HACS установлен?",
    hint: "HACS — каталог дополнений для Home Assistant. Через него устанавливается интеграция.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
      { value: "what", label: "Не знаю" },
    ],
    visible: (a) => a.hasHA === "yes",
  },
  {
    id: "wantAudio",
    title: "Нужен звук с камер?",
    hint: "С go2rtc появится звук, а видео будет меньше задерживаться.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
    ],
    visible: () => true,
  },
  {
    id: "wantTalk",
    title: "Хотите разговаривать с гостем?",
    hint: "На экране звонка можно видеть и слышать гостя, ответить ему и открыть дверь.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
    ],
    visible: () => true,
  },
  {
    id: "hasHTTPS",
    title: "Home Assistant открывается по https://?",
    hint: "Посмотрите на начало адреса. Для микрофона нужен https:// или localhost.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
      { value: "dontknow", label: "Не знаю" },
    ],
    visible: (a) => a.wantTalk === "yes",
  },
  {
    id: "wantRtsp",
    title: "Нужно смотреть камеры в других программах?",
    hint: "Например, в видеорегистраторе или медиаплеере через RTSP.",
    options: [
      { value: "yes", label: "Да" },
      { value: "no", label: "Нет" },
    ],
    visible: () => true,
  },
];

export interface PlanStep {
  title: string;
  detail: string;
  link?: { href: string; label: string };
  optional?: boolean;
}

export interface WizardPlan {
  steps: PlanStep[];
  unlocks: string[];
  notes: string[];
  /** Что можно смело пропустить. */
  skipped: string[];
}

export function visibleQuestions(a: WizardAnswers): WizardQuestion[] {
  return QUESTIONS.filter((q) => q.visible(a));
}

/** Пока ветка не выбрана, прогресс учитывает её возможные вопросы. */
export function progressQuestions(a: WizardAnswers): WizardQuestion[] {
  return visibleQuestions({
    ...a,
    hasHA: a.hasHA ?? "yes",
    wantTalk: a.wantTalk ?? "yes",
  });
}

export function isComplete(a: WizardAnswers): boolean {
  return visibleQuestions(a).every((q) => a[q.id] !== undefined);
}

export function buildPlan(a: WizardAnswers): WizardPlan {
  const steps: PlanStep[] = [];
  const unlocks: string[] = [];
  const notes: string[] = [];
  const skipped: string[] = [];

  if (a.hasHA === "no") {
    steps.push({
      title: "Установите Home Assistant",
      detail:
        "Подойдёт мини-ПК, Raspberry Pi или виртуальная машина. После установки вернитесь сюда — остальные шаги останутся теми же.",
      link: { href: project.haInstallDocs, label: "Официальная инструкция" },
    });
  }

  if (a.hasHA === "no" || a.hasHACS === "no" || a.hasHACS === "what") {
    steps.push({
      title: "Установите HACS",
      detail:
        a.hasHACS === "what"
          ? "HACS — каталог дополнений внутри Home Assistant. Его нужно установить один раз. Потом обновления можно ставить из интерфейса."
          : "Установите HACS по официальной инструкции. Это нужно сделать один раз. Потом обновления можно ставить из интерфейса.",
      link: { href: project.hacsDocs, label: "Инструкция HACS" },
    });
  }

  steps.push({
    title: "Добавьте интеграцию в HACS",
    detail:
      "Кнопка откроет ваш Home Assistant с уже подставленным репозиторием. Установите интеграцию и перезапустите Home Assistant.",
    link: { href: project.hacsDeepLink, label: "Открыть в HACS" },
  });

  steps.push({
    title: "Войдите в аккаунт Дом.ру или Электронного города",
    detail:
      "Откройте Настройки → Устройства и службы → Добавить интеграцию → «Дом.ру и Электронный город». Введите номер телефона или договора. Затем выберите договор и введите код из СМС. Если у вас задан пароль, вместо выбора договора и СМС понадобится он. Логин и код вводятся только внутри вашего Home Assistant — сайт их не видит.",
    link: { href: project.configFlowDeepLink, label: "Открыть настройку" },
  });

  if (a.wantAudio === "yes" || a.wantRtsp === "yes") {
    steps.push({
      title: "Включите go2rtc",
      detail:
        "В Home Assistant 2024.11 и новее go2rtc уже встроен. В настройках интеграции выберите передачу потока через go2rtc. У камер появится звук, а видео будет меньше задерживаться.",
      link: { href: project.go2rtc, label: "Про go2rtc" },
    });
  } else {
    skipped.push("go2rtc — можно добавить позже, когда захочется звук с камер.");
  }

  if (a.wantTalk === "yes") {
    if (a.hasHTTPS !== "yes") {
      steps.push({
        title: "Настройте HTTPS-доступ",
        detail:
          a.hasHTTPS === "dontknow"
            ? "Посмотрите на адрес Home Assistant: если он начинается с https://, всё готово. Если нет, подключите Home Assistant Cloud (Nabu Casa) или настройте свой прокси с сертификатом."
            : "Микрофону нужен защищённый адрес. Подойдёт Home Assistant Cloud (Nabu Casa) или свой прокси с сертификатом.",
      });
    }
    steps.push({
      title: "Добавьте экран звонка",
      detail:
        "Подключите файл карточки к панели Home Assistant и добавьте готовые сценарии из инструкции. Тогда уведомление будет открывать экран с видео, ответом, микрофоном и кнопкой двери.",
      link: { href: project.callScreenDocs, label: "Пошаговая инструкция" },
    });
    unlocks.push("Ответ на вызов и разговор с гостем из Home Assistant");
  } else {
    skipped.push(
      "Экран звонка и микрофон можно настроить позже.",
    );
  }

  if (a.wantRtsp === "yes") {
    steps.push({
      title: "Включите RTSP для камер",
      detail:
        "В настройках интеграции включите «Публиковать включённые камеры для внешнего RTSP». Адреса появятся в сущности «Опубликованные RTSP-потоки». Доступ из сети, firewall и VPN — зона вашей ответственности.",
      optional: true,
    });
    unlocks.push("Стабильные RTSP-адреса для NVR и медиаплееров");
  }

  steps.push({
    title: "Настройте первый сценарий",
    detail:
      "Начните с уведомления о звонке с кадром камеры. Готовый код есть в разделе «Готовые сценарии» на этой странице.",
    link: { href: "#automations", label: "К готовым сценариям" },
  });

  unlocks.unshift(
    "Видео домофона и камер в Home Assistant",
    "Открытие двери из интерфейса и автоматизаций",
    "Событие звонка в реальном времени",
    "История принятых и пропущенных вызовов",
    "Баланс и режим «Не беспокоить»",
  );
  if (a.wantAudio === "yes") unlocks.push("Звук с камер через go2rtc");

  notes.push(
    "Дом.ру и Электронный город работают одинаково — выбирать оператора не нужно. В один Home Assistant можно добавить несколько аккаунтов и договоров.",
    "Обновления приходят через HACS. После обновления перенастраивать интеграцию не нужно.",
  );

  return { steps, unlocks, notes, skipped };
}

// Единый источник SEO-констант сайта: адрес публикации, список страниц,
// коды верификации и описание приложения для JSON-LD. Правила — в
// docs/seo.md, порядок действий при смене домена — в docs/sync.md.

import { AUTOMATIONS } from "../src/data/automations";

/**
 * Абсолютный адрес публикации, всегда со слешем на конце. От него строятся
 * canonical, og:url, og:image, JSON-LD, sitemap.xml и llms.txt — в разметке
 * он записан плейсхолдером `%SITE_URL%`. Смена домена — правка этой строки.
 */
export const SITE_URL = "https://gentslava.github.io/domru-elektronny-gorod/";

/**
 * Коды подтверждения прав в Google Search Console и Яндекс.Вебмастере.
 * Пустая строка — тег не выводится вовсе. Код вписывается сюда, когда
 * владелец создаст ресурс в кабинете (см. docs/seo.md).
 */
export const VERIFICATION: SiteVerification = {
  google: "",
  yandex: "",
};

export interface SiteVerification {
  google: string;
  yandex: string;
}

export interface SitePage {
  /** Ключ входа Rollup. */
  id: string;
  /** Путь страницы от `SITE_URL`: "" для главной, иначе со слешем на конце. */
  path: string;
  /** HTML-файл страницы относительно `website/`. */
  file: string;
  /**
   * Страница собирается из данных (seo/scenarios.ts), файла на диске нет:
   * `file` — путь, под которым она попадёт в сборку.
   */
  generated?: boolean;
}

/**
 * Длина title и description (docs/seo.md): дальше поисковики обрезают
 * сниппет. Проверяет seo.test.ts для всех страниц; генератор страниц
 * сценариев под них подгоняет текст.
 */
export const TITLE_MAX = 70;
export const DESCRIPTION_MAX = 180;

/** Раздел страниц сценариев: хаб и страница на каждый сценарий. */
export const SCENARIOS_PATH = "scenarios/";

/**
 * Страницы сценариев — по одной на каждую запись src/data/automations.ts,
 * плюс хаб со списком. Новый сценарий в данных — новая страница в сборке и
 * в sitemap.xml без правок здесь.
 */
const SCENARIO_PAGES: readonly SitePage[] = [
  { id: "scenarios", path: SCENARIOS_PATH, file: `${SCENARIOS_PATH}index.html`, generated: true },
  ...AUTOMATIONS.map((recipe) => ({
    id: `scenario-${recipe.id}`,
    path: `${SCENARIOS_PATH}${recipe.id}/`,
    file: `${SCENARIOS_PATH}${recipe.id}/index.html`,
    generated: true,
  })),
];

/**
 * Все HTML-страницы сборки. Из этого списка собираются входы Rollup и
 * sitemap.xml, поэтому страница, забытая здесь, не попадёт ни в сборку,
 * ни в карту сайта — расхождение невозможно по построению.
 */
export const PAGES: readonly SitePage[] = [
  { id: "main", path: "", file: "index.html" },
  { id: "domru", path: "domru/", file: "domru/index.html" },
  {
    id: "elektronny-gorod",
    path: "elektronny-gorod/",
    file: "elektronny-gorod/index.html",
  },
  ...SCENARIO_PAGES,
];

/**
 * JSON-LD `SoftwareApplication`, одинаковый на всех страницах. Версия и
 * минимум HA — плейсхолдеры: их подставляет плагин версий из manifest.json и
 * hacs.json, а не копия здесь (A-100).
 */
export const SOFTWARE_APPLICATION = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Дом.ру и Электронный город для Home Assistant",
  alternateName: [
    "Домофон Дом.ру для Home Assistant",
    "Домофон Электронного города для Home Assistant",
    "Умный Дом.ру для Home Assistant",
    "Мой Дом для Home Assistant",
    "domru Home Assistant",
    "elektronny_gorod",
  ],
  description:
    "Открытая интеграция домофонов, камер и замков Дом.ру (ЭР-Телеком, приложение «Умный Дом.ру») и Электронного города (Новотелеком, приложение «Мой Дом») с Home Assistant: событие звонка в реальном времени, видео и разговор с гостем, открытие двери, история вызовов, архив камер, баланс.",
  keywords:
    "домофон, Home Assistant, Дом.ру, Умный Дом.ру, ЭР-Телеком, domru, Электронный город, Мой Дом, Новотелеком, Marketplace, HACS, видеодомофон, умный дом",
  operatingSystem: "Home Assistant %MIN_HA%+",
  applicationCategory: "SmartHomeApplication",
  softwareVersion: "%APP_VERSION%",
  inLanguage: "ru",
  license: "https://opensource.org/license/mit/",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
  url: "%SITE_URL%",
  image: "%SITE_URL%og.jpg",
  screenshot: [
    "%SITE_URL%assets/wall-panel.jpg",
    "%SITE_URL%assets/history.png",
  ],
  featureList: [
    "Событие звонка в домофон в реальном времени (FCM push)",
    "Приём вызова, видео и звук гостя, разговор через микрофон браузера",
    "Открытие двери домофона и калитки",
    "Камеры домофонов и двора: превью и live-поток, звук через go2rtc",
    "Камеры соседних подъездов — как в разделе «Соседние подъезды» приложения",
    "История принятых и пропущенных вызовов",
    "Архив записей камер в медиабраузере Home Assistant",
    "Баланс, дни до блокировки и признак блокировки договора",
    "Режим «Не беспокоить» для домофонных и управляющих звонков",
    "Несколько договоров и аккаунтов в одной установке",
    "Публикация камер по постоянным RTSP-адресам через go2rtc для Frigate и других видеорегистраторов",
    "Приглашение в дом (пока только для Электронного города)",
    "Готовые автоматизации на звонок: пуш с кадром и кнопкой «Открыть», объявление на Яндекс Станции, «Алиса, открой»",
  ],
  downloadUrl: "https://github.com/gentslava/domru-elektronny-gorod/releases",
  codeRepository: "https://github.com/gentslava/domru-elektronny-gorod",
  author: {
    "@type": "Person",
    name: "gentslava",
    url: "https://github.com/gentslava",
  },
} as const;

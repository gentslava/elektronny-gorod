// Что стоит за каждой заготовкой в коде сценариев: подпись поля «Замените на
// свои» и пример настоящего вида. Объекты интеграции названы так, как их
// показывает Home Assistant (custom_components/elektronny_gorod/translations/ru.json).
// Пример — как HA собирает ID: имя устройства (homeassistant.util.slugify:
// «Подъезд» → podezd) и английское имя объекта из translations/en.json
// («Doorbell call» → doorbell_call): event.podezd_doorbell_call, замок
// («Lock») — lock.podezd_lock. На установках, где замок появился до имён
// объектов от устройства (has_entity_name), ID остался прежним — lock.podezd:
// миграция unique_id (entity_migration.py) entity_id не меняет. Устройства в
// примерах вымышленные.
// Модуль отдельно от automations.ts: страница сценария его грузит, а всю
// библиотеку — нет.

export interface EntityHint {
  /** Что это, по-человечески, с именем объекта как в HA. */
  label: string;
  /** Правдоподобный ID — placeholder поля и пример в ошибке. */
  example: string;
  /** Чем этот объект легко спутать — к ошибке про чужой тип. */
  note?: string;
  /**
   * Объект устройства двери: ID — имя двери и этот хвост. По заполненному
   * полю двери остальным предлагается образец.
   */
  door?: string;
  /** ID двери бывает и без хвоста — у замка на старых установках (lock.podezd). */
  doorBare?: true;
  /**
   * Заготовка — пункт списка YAML: в поле несколько ID, в коде каждый
   * становится своим пунктом. Второй пример для поля, подсказка под ним —
   * одна короткая строка, и кто следующий в тихой строке внутри поля:
   * «+ ещё дверь».
   */
  list?: { example: string; how: string; more: string };
}

export const ENTITY_HINTS: Readonly<Record<string, EntityHint>> = {
  "event.YOUR_INTERCOM_doorbell_call": {
    label: "События «Вызов домофона» всех дверей",
    example: "event.podezd_doorbell_call",
    note: "У домофона есть камера и событие с одинаковым названием: нужно событие на устройстве двери.",
    door: "_doorbell_call",
    list: { example: "event.kalitka_doorbell_call", how: "Каждая дверь — с новой строки", more: "дверь" },
  },
  "lock.YOUR_INTERCOM": {
    label: "Замок домофона",
    example: "lock.podezd_lock",
    note: "На установках постарше ID замка без _lock на конце: lock.podezd.",
    door: "_lock",
    doorBare: true,
  },
  "lock.YOUR_GATE": { label: "Замок калитки", example: "lock.kalitka" },
  "lock.YOUR_INNER_GATE": { label: "Замок внутренней калитки", example: "lock.vnutrenniaia_kalitka" },
  "camera.YOUR_INTERCOM": { label: "Камера домофона", example: "camera.podezd" },
  "camera.YOUR_GATE_CAMERA": { label: "Камера калитки", example: "camera.kalitka" },
  "camera.YOUR_YARD_CAMERA": { label: "Камера двора", example: "camera.dvor" },
  "camera.YOUR_ELEVATOR_CAMERA": { label: "Камера в лифте", example: "camera.lift" },
  "media_player.YOUR_STATION": {
    label: "Колонки с Алисой",
    example: "media_player.stantsiia_kukhnia",
    list: { example: "media_player.stantsiia_spalnia", how: "Каждая колонка — с новой строки", more: "колонка" },
  },
  "media_player.YOUR_SPEAKER": {
    label: "Колонки и телевизоры",
    example: "media_player.gostinaia",
    list: { example: "media_player.televizor", how: "Каждая колонка или телевизор — с новой строки", more: "колонка" },
  },
  "notify.mobile_app_YOUR_PHONE": { label: "Уведомления на ваш телефон", example: "notify.mobile_app_moi_telefon" },
  "notify.mobile_app_FAMILY_PHONE": { label: "Уведомления на телефон близких", example: "notify.mobile_app_telefon_mamy" },
  "notify.mobile_app_YOUR_TABLET": { label: "Уведомления на планшет", example: "notify.mobile_app_planshet" },
  "light.YOUR_HALLWAY": { label: "Свет в прихожей", example: "light.svet_v_prikhozhei" },
  "binary_sensor.YOUR_BUTTON": { label: "Кнопка", example: "binary_sensor.knopka_u_krovati" },
  "sensor.YOUR_PLACE_days_to_block": {
    label: "Датчик «Дней до блокировки»",
    example: "sensor.moi_dom_days_to_block",
  },
  "sensor.elektronny_gorod_balance": { label: "Датчик «Баланс аккаунта»", example: "sensor.moi_dom_account_balance" },
  "switch.YOUR_PLACE_dnd_root": { label: "Выключатель «Не беспокоить»", example: "switch.moi_dom_do_not_disturb" },
  "switch.YOUR_PLACE_dnd_intercom_calls": {
    label: "Выключатель «Без звонков с домофона»",
    example: "switch.moi_dom_mute_intercom_calls",
  },
};

/** Тип объекта по домену — как в ошибке «Это камера (camera)». */
export const DOMAIN_NAMES: Readonly<Record<string, string>> = {
  event: "событие",
  sensor: "датчик",
  binary_sensor: "бинарный датчик",
  lock: "замок",
  camera: "камера",
  media_player: "медиаплеер",
  notify: "уведомление",
  light: "свет",
  switch: "выключатель",
};

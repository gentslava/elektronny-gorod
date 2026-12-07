// Библиотека автоматизаций. Только реальные сущности и сервисы проекта:
// плейсхолдеры YOUR_INTERCOM / YOUR_PHONE — в стиле README.
// Категории: "ring" — сценарии на событии звонка, "standalone" — самостоятельные.
// Каждая запись проверяется тестом (test/automations.test.ts).

export type Difficulty = "easy" | "medium";
export type RecipeCategory = "ring" | "standalone";

export interface AutomationRecipe {
  id: string;
  category: RecipeCategory;
  /** dashboard — рецепт вкладки Lovelace, а не автоматизации. */
  kind?: "automation" | "dashboard";
  /** Короткое название сценария. */
  tab?: string;
  title: string;
  /**
   * Заголовок отдельной страницы сценария (H1 и начало title) — так, как
   * сценарий ищут: «домофон», «звонок», устройство. Уникален.
   */
  seo: string;
  /** Человеческое объяснение — зачем это в жизни. */
  story: string;
  /** Цепочка «триггер → действия» для визуальной подачи. */
  chain: string[];
  difficulty: Difficulty;
  entities: string[];
  /** Дополнительные компоненты, без которых сценарий не заработает. */
  requires: string[];
  yaml: string;
}

export const AUTOMATIONS: AutomationRecipe[] = [
  /* ---------- Сценарии на событии звонка (event: ring / ended) ---------- */
  {
    id: "push-with-camera",
    category: "ring",
    tab: "Пуш с кадром и кнопкой",
    title: "Уведомление с кадром и кнопкой «Открыть»",
    seo: "Пуш о звонке в домофон с кадром и кнопкой «Открыть»",
    story:
      "В уведомлении видно, кто пришёл и к какой двери. Нажмите «Открыть дверь» — откроется именно она, заходить в приложение не нужно.",
    chain: ["event: ring любой двери", "кадр её камеры", "push с кнопкой", "lock.unlock её замка"],
    difficulty: "medium",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "notify.mobile_app_YOUR_PHONE"],
    requires: ["Приложение Home Assistant Companion"],
    yaml: `automation:
  - alias: "Домофон: пуш с камерой и открытием"
    mode: parallel
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      # Камера и замок звонившей двери лежат на одном устройстве с её
      # событием звонка: берём их оттуда, а не вписываем
      - variables:
          door_camera: >-
            {{ device_entities(device_id(trigger.entity_id))
               | select('match', 'camera\\.') | first }}
          door_lock: >-
            {{ device_entities(device_id(trigger.entity_id))
               | select('match', 'lock\\.') | first }}
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }}"
          data:
            image: "/api/camera_proxy/{{ door_camera }}"
            tag: "doorbell"
            actions:
              # в имени кнопки — замок этой двери
              - action: "OPEN_DOOR_{{ door_lock }}"
                title: "🔓 Открыть дверь"

  - alias: "Домофон: открыть дверь по кнопке пуша"
    triggers:
      - trigger: event
        event_type: mobile_app_notification_action
    conditions:
      # нажата «Открыть дверь», и в ней замок этой интеграции
      - "{{ (trigger.event.data.action | default('')).startswith('OPEN_DOOR_') }}"
      - "{{ trigger.event.data.action[10:] in integration_entities('elektronny_gorod') }}"
    actions:
      - action: lock.unlock
        target:
          entity_id: "{{ trigger.event.data.action[10:] }}"`,
  },
  {
    id: "push-on-ring",
    category: "ring",
    tab: "Просто пуш",
    title: "Простое уведомление",
    seo: "Уведомление о звонке в домофон на телефон",
    story:
      "Когда кто-то звонит, на телефон приходит название подъезда и номер квартиры. Работает и вне дома.",
    chain: ["event: ring", "notify → телефон"],
    difficulty: "easy",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "notify.mobile_app_YOUR_PHONE"],
    requires: ["Приложение Home Assistant Companion"],
    yaml: `automation:
  - alias: "Домофон: уведомление о звонке"
    mode: parallel
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }} · кв. {{ trigger.to_state.attributes.apartment }}"`,
  },
  {
    id: "missed-call",
    category: "ring",
    tab: "Пропущенный вызов",
    title: "Уведомление о пропущенном звонке",
    seo: "Уведомление о пропущенном звонке в домофон",
    story:
      "Если никто не ответил, придёт отдельное уведомление. Так вы узнаете, что кто-то приходил.",
    chain: ["event: ended", "reason: timeout", "notify → телефон"],
    difficulty: "easy",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "notify.mobile_app_YOUR_PHONE"],
    requires: ["Приложение Home Assistant Companion"],
    yaml: `automation:
  - alias: "Домофон: пропущенный звонок"
    mode: queued
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ended' }}"
      - "{{ trigger.to_state.attributes.reason == 'timeout' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "📵 Пропущенный звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }} — никто не ответил"`,
  },
  {
    id: "hallway-light",
    category: "ring",
    tab: "Свет в прихожей",
    title: "Свет в прихожей вечером",
    seo: "Свет в прихожей при звонке в домофон",
    story:
      "Если гость звонит после заката, в прихожей включается свет. Выключатель искать не нужно.",
    chain: ["event: ring", "после заката", "light.turn_on"],
    difficulty: "easy",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "light.YOUR_HALLWAY"],
    requires: [],
    yaml: `automation:
  - alias: "Домофон: свет в прихожей вечером"
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
      - condition: sun
        after: sunset
    actions:
      - action: light.turn_on
        target:
          entity_id: light.YOUR_HALLWAY`,
  },
  {
    id: "mute-media",
    category: "ring",
    tab: "Тише медиа",
    title: "Приглушить музыку и телевизор",
    seo: "Тише музыка и телевизор при звонке в домофон",
    story:
      "При звонке колонки и телевизор убавят громкость до 20%, чтобы вы услышали гостя.",
    chain: ["event: ring", "volume → 20%"],
    difficulty: "easy",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "media_player.YOUR_SPEAKER"],
    requires: [],
    yaml: `automation:
  - alias: "Домофон: приглушить медиа при звонке"
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: media_player.volume_set
        target:
          entity_id:
            - media_player.YOUR_SPEAKER
        data:
          volume_level: 0.2`,
  },
  {
    id: "yandex-station",
    category: "ring",
    tab: "Яндекс Станция",
    title: "Звонок на Яндекс Станции",
    seo: "Звонок домофона на Яндекс Станции и «Алиса, открой»",
    story:
      "Колонка назовёт звонящую дверь — любую из ваших — и включит мелодию до открытия. Скажите «Алиса, открой», чтобы открыть именно её. «Алиса, отбой» выключит мелодию и завершит звонок в Home Assistant. Команда работает во время звонка и две минуты после; если ответили в приложении оператора — две минуты от ответа.",
    chain: [
      "event: ring любой двери",
      "Алиса: «Звонок в домофон»",
      "мелодия до открытия",
      "«Алиса, открой» → замок звонившей двери",
    ],
    difficulty: "medium",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "media_player.YOUR_STATION"],
    requires: [
      "Интеграция Yandex.Station (из Marketplace), колонка в локальном режиме",
      "Мелодия вызова: mp3 с именем doorbell_ring.mp3 в «Мультимедиа» → «My media» → «Управление» → «Добавить медиа»",
      "Сценарии «Домофон открыть» и «Домофон отбой» в «Доме с Алисой»: фраза → колонка → «Выполнить команду: ничего не делай»",
      "События «Вызов домофона» всех ваших дверей — списком в первой автоматизации, замок звонившей двери сценарий найдёт сам",
    ],
    yaml: `timer:
  # Две минуты после конца звонка. После перезапуска Home Assistant таймер
  # не восстанавливается: без звонка голосом дверь не открыть
  doorbell_voice_open:
    duration: "00:02:00"

input_text:
  # Замок двери, что звонила последней: его записывает звонок, открывает
  # «Алиса, открой». Само поле дверь не открывает: нужен идущий звонок
  # или таймер выше
  doorbell_last_lock:
    name: "Домофон: замок звонившей двери"
    # ID бывает длиннее 100 символов — предела поля по умолчанию; такой
    # поле не примет и оставит замок прошлой двери
    max: 255

automation:
  # 1) Звонок с любой из ваших дверей: объявление и мелодия, пока вызов не
  # закончится. Список событий звонка ниже — единственное место, где
  # перечислены двери: всё остальное сценарий находит сам
  - alias: "Домофон: Алиса объявляет звонок"
    mode: restart
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
        # восстановление состояния после перезагрузки — не новый звонок
        not_from:
          - unavailable
          - unknown
    conditions:
      - "{{ trigger.from_state is not none and trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      # Замок звонившей двери — на том же устройстве, что и её событие звонка
      - variables:
          door_lock: >-
            {{ device_entities(device_id(trigger.entity_id))
               | select('match', 'lock\\.') | first }}
      # Запомнить его для «Алиса, открой»: дверь задаёт только звонок
      - action: input_text.set_value
        target:
          entity_id: input_text.doorbell_last_lock
        data:
          value: "{{ door_lock }}"
      - action: media_player.play_media
        target:
          entity_id:
            - media_player.YOUR_STATION
        data:
          media_content_type: text
          media_content_id: "Звонок в домофон. {{ trigger.to_state.attributes.gate_name }}"
      - delay: 3
      - action: media_player.play_media
        target:
          entity_id:
            - media_player.YOUR_STATION
        data:
          media_content_type: music
          # мелодия из «Мультимедиа» → «My media»: адрес Home Assistant
          # для колонки интеграция Yandex.Station подставит сама
          media_content_id: "media-source://media_source/local/doorbell_ring.mp3"
      # ждём состояния, а не события: дверь, открытую ещё во время объявления, тоже видно
      - wait_template: >-
          {{ not is_state(door_lock, 'locked')
             or state_attr(trigger.entity_id, 'event_type') != 'ring' }}
        timeout: 75
      - action: media_player.media_stop
        target:
          entity_id:
            - media_player.YOUR_STATION

  # 2) «Алиса, открой»: открывает дверь, которая звонила последней, пока идёт
  # звонок и ещё две минуты после его конца. Одновременно звонит только одна
  # дверь: пока идёт вызов, остальные получают «занято».
  # Ответ в приложении оператора Home Assistant видит как конец звонка:
  # тогда две минуты считаются от ответа
  - alias: "Домофон: Алиса, открой"
    triggers:
      - trigger: event
        event_type: yandex_scenario
        event_data:
          scenario_name: Домофон открыть
    actions:
      - variables:
          # Замок двери, что звонила последней, — его запомнила автоматизация 1
          # в момент звонка. По времени событий звонка или датчиков фазы дверь
          # не узнать: его сдвигают запоздавший конец прошлого звонка другой
          # двери и перезагрузка интеграции. Запомненный замок меняет только
          # новый звонок
          door_lock: "{{ states('input_text.doorbell_last_lock') }}"
          # Идёт ли звонок: фаза вызова у какой-нибудь двери интеграции
          calling: >-
            {{ integration_entities('elektronny_gorod') | select('match', 'sensor\\.')
               | expand | selectattr('state', 'in', ['ringing', 'connecting', 'active'])
               | list | count > 0 }}
      # Открываем только замок этой интеграции: поле можно поправить и вручную
      - if: >-
          {{ door_lock in integration_entities('elektronny_gorod')
             and door_lock.startswith('lock.')
             and (calling or is_state('timer.doorbell_voice_open', 'active')) }}
        then:
          - action: media_player.media_stop
            target:
              entity_id:
                - media_player.YOUR_STATION
          - action: lock.unlock
            target:
              entity_id: "{{ door_lock }}"
          - action: media_player.play_media
            target:
              entity_id: "{{ trigger.event.data.entity_id }}"
            data:
              media_content_type: text
              media_content_id: "Открываю"
        else:
          - action: media_player.play_media
            target:
              entity_id: "{{ trigger.event.data.entity_id }}"
            data:
              media_content_type: text
              media_content_id: "Сейчас никто не звонит в домофон"

  # 3) «Алиса, отбой»: выключить мелодию и снять вызов в Home Assistant
  - alias: "Домофон: Алиса, отбой"
    triggers:
      - trigger: event
        event_type: yandex_scenario
        event_data:
          scenario_name: Домофон отбой
    actions:
      - action: media_player.media_stop
        target:
          entity_id:
            - media_player.YOUR_STATION
      - action: elektronny_gorod.hangup
        continue_on_error: true

  # 4) Звонок закончился: ещё две минуты на «Алиса, открой». Двери не
  # перечисляем: срабатывает, когда ни у одной двери интеграции фаза вызова
  # больше не звонок, соединение или разговор
  - alias: "Домофон: конец звонка"
    triggers:
      - trigger: template
        value_template: >-
          {{ integration_entities('elektronny_gorod') | select('match', 'sensor\\.')
             | expand | selectattr('state', 'in', ['ringing', 'connecting', 'active'])
             | list | count == 0 }}
    actions:
      - action: timer.start
        target:
          entity_id: timer.doorbell_voice_open`,
  },
  {
    id: "family-notify",
    category: "ring",
    tab: "Вся семья",
    title: "Уведомление всей семье",
    seo: "Звонок в домофон — уведомление всей семье",
    story:
      "Уведомление приходит на телефоны всех членов семьи. Ответить может тот, кто свободен.",
    chain: ["event: ring", "notify × вся семья"],
    difficulty: "easy",
    entities: [
      "event.YOUR_INTERCOM_doorbell_call",
      "notify.mobile_app_YOUR_PHONE",
      "notify.mobile_app_FAMILY_PHONE",
    ],
    requires: ["Приложение Home Assistant Companion у каждого"],
    yaml: `automation:
  - alias: "Домофон: уведомить всю семью"
    mode: parallel
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - parallel:
          - action: notify.mobile_app_YOUR_PHONE
            data:
              title: "🔔 Звонок в домофон"
              message: "{{ trigger.to_state.attributes.gate_name }}"
          - action: notify.mobile_app_FAMILY_PHONE
            data:
              title: "🔔 Звонок в домофон"
              message: "{{ trigger.to_state.attributes.gate_name }}"`,
  },
  {
    id: "logbook-entry",
    category: "ring",
    tab: "Журнал",
    title: "Записывать звонки в журнал",
    seo: "Журнал звонков в домофон",
    story:
      "Каждый звонок сохраняется в журнале Home Assistant. Можно посмотреть, когда приходил курьер, пока вас не было.",
    chain: ["event: ring", "logbook.log"],
    difficulty: "easy",
    entities: ["event.YOUR_INTERCOM_doorbell_call"],
    requires: [],
    yaml: `automation:
  - alias: "Домофон: запись в журнал"
    mode: queued
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: logbook.log
        data:
          name: "Домофон"
          message: >-
            Звонок: {{ trigger.to_state.attributes.gate_name }},
            кв. {{ trigger.to_state.attributes.apartment }}`,
  },
  {
    id: "tablet-call-screen",
    category: "ring",
    tab: "Настенный планшет",
    title: "Экран звонка на планшете",
    seo: "Экран звонка домофона на планшете в прихожей",
    story:
      "При звонке планшет в прихожей сам откроет экран с видео и кнопками ответа и открытия двери.",
    chain: ["event: ring", "экран /doorbell-call/call"],
    difficulty: "medium",
    entities: ["event.YOUR_INTERCOM_doorbell_call", "notify.mobile_app_YOUR_TABLET"],
    requires: [
      "Готовые blueprint-ы интеграции (doorbell_screen_controller)",
      "Дашборд /doorbell-call/call из инструкции по экрану вызова",
    ],
    yaml: `# Рекомендуемый способ — готовый blueprint doorbell_screen_controller:
# он сам ведёт экран вызова по состоянию звонка и обрабатывает открытие
# двери из пуша. Импорт и настройка — в docs/features/intercom-two-way-audio/
# call-screen-setup.md. Вариант вручную (Companion-приложение планшета):
automation:
  - alias: "Домофон: экран вызова на планшете"
    triggers:
      - trigger: state
        # события звонка всех ваших дверей, по одному на дверь
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_TABLET
        data:
          message: "command_webview"
          data:
            command: "/doorbell-call/call"`,
  },

  /* ---------- Самостоятельные сценарии ---------- */
  {
    id: "camera-panel",
    category: "standalone",
    kind: "dashboard",
    title: "Все камеры на одном экране",
    seo: "Камеры домофона и двора на одном экране",
    story:
      "Калитки, подъезд, двор и лифты — на одной вкладке панели. Дверь калитки или подъезда можно открыть прямо с её превью.",
    chain: ["камеры интеграции", "вкладка «Камеры»", "замок прямо на превью"],
    difficulty: "easy",
    entities: [
      "camera.YOUR_GATE_CAMERA",
      "lock.YOUR_GATE",
      "camera.YOUR_INTERCOM",
      "lock.YOUR_INTERCOM",
      "camera.YOUR_YARD_CAMERA",
      "camera.YOUR_ELEVATOR_CAMERA",
    ],
    requires: [],
    yaml: `# Это вкладка дашборда, а не автоматизация: Настройки → Панели →
# карандаш → «Добавить вкладку» → ⋮ → «Редактировать в YAML».
title: Камеры
path: cameras
icon: mdi:cctv
cards:
  - type: picture-glance
    title: Внешняя калитка
    camera_image: camera.YOUR_GATE_CAMERA
    camera_view: auto
    entities:
      - lock.YOUR_GATE
  - type: picture-glance
    title: Подъезд
    camera_image: camera.YOUR_INTERCOM
    camera_view: auto
    entities:
      - lock.YOUR_INTERCOM
  - type: picture-entity
    entity: camera.YOUR_YARD_CAMERA
    name: Двор
    camera_view: auto
  - type: picture-entity
    entity: camera.YOUR_ELEVATOR_CAMERA
    name: Лифт
    camera_view: auto`,
  },
  {
    id: "locks-panel",
    category: "standalone",
    kind: "dashboard",
    title: "Все двери на одном экране",
    seo: "Все двери домофона на одном экране",
    story:
      "Калитки и дверь подъезда — на одной панели. Каждую дверь можно открыть нажатием, после открытия карточка несколько секунд показывает, что дверь открыта.",
    chain: ["замки интеграции", "tile-карточки", "открытие одним нажатием"],
    difficulty: "easy",
    entities: ["lock.YOUR_GATE", "lock.YOUR_INNER_GATE", "lock.YOUR_INTERCOM"],
    requires: [],
    yaml: `# Вкладка или секция дашборда: Настройки → Панели → «Добавить вкладку»
# → ⋮ → «Редактировать в YAML».
title: Безопасность
path: security
icon: mdi:shield-home
cards:
  - type: tile
    entity: lock.YOUR_GATE
    name: Внешняя калитка
    features:
      - type: lock-commands
  - type: tile
    entity: lock.YOUR_INNER_GATE
    name: Внутренняя калитка
    features:
      - type: lock-commands
  - type: tile
    entity: lock.YOUR_INTERCOM
    name: Подъезд
    features:
      - type: lock-commands`,
  },
  {
    id: "face-known",
    category: "standalone",
    title: "Узнавать своих у подъезда",
    seo: "Распознавание лиц у подъезда через Frigate",
    story:
      "Frigate и Double Take получают видео через RTSP, узнают знакомое лицо и присылают уведомление с именем. Можно добавить свет или экран звонка. С автоматическим открытием двери будьте осторожны: камеру можно обмануть фотографией.",
    chain: ["RTSP → Frigate", "лицо: свои", "notify → телефон"],
    difficulty: "medium",
    entities: ["notify.mobile_app_YOUR_PHONE"],
    requires: [
      "Включённая публикация внешнего RTSP (настройки интеграции)",
      "Frigate + Double Take (или другой распознаватель) и MQTT",
    ],
    yaml: `automation:
  - alias: "Подъезд: знакомое лицо у двери"
    mode: queued
    triggers:
      - trigger: mqtt
        # любое знакомое лицо: Double Take шлёт его в топик со своим именем
        topic: double-take/matches/+
    conditions:
      # незнакомые лица приходят в double-take/matches/unknown без match
      - "{{ trigger.payload_json.match is defined }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "👋 У подъезда — свои"
          message: "Камера подъезда узнала: {{ trigger.payload_json.match.name }}"`,
  },
  {
    id: "night-dnd",
    category: "standalone",
    title: "Тишина ночью",
    seo: "«Не беспокоить» для домофона по расписанию",
    story:
      "С 23:00 до 7:00 включены «Не беспокоить» и «Без звонков с домофона»: звонки не приходят ни в приложение, ни в Home Assistant. Утром режим выключится сам.",
    chain: ["23:00", "«Не беспокоить» → «Без звонков с домофона»", "07:00 → выключить"],
    difficulty: "easy",
    entities: [
      "switch.YOUR_PLACE_dnd_root",
      "switch.YOUR_PLACE_dnd_intercom_calls",
    ],
    requires: [
      "Переключатели адреса «Не беспокоить» и «Без звонков с домофона»: второй доступен, только пока включён первый",
    ],
    yaml: `automation:
  - alias: "Домофон: тихие часы включить"
    triggers:
      - trigger: time
        at: "23:00:00"
    actions:
      # «Без звонков с домофона» доступен только при включённом «Не беспокоить»
      - action: switch.turn_on
        target:
          entity_id: switch.YOUR_PLACE_dnd_root
      - action: switch.turn_on
        target:
          entity_id: switch.YOUR_PLACE_dnd_intercom_calls

  - alias: "Домофон: тихие часы выключить"
    triggers:
      - trigger: time
        at: "07:00:00"
    actions:
      - action: switch.turn_off
        target:
          entity_id: switch.YOUR_PLACE_dnd_intercom_calls
      - action: switch.turn_off
        target:
          entity_id: switch.YOUR_PLACE_dnd_root`,
  },
  {
    id: "bedside-button",
    category: "standalone",
    title: "Кнопка у кровати открывает дверь",
    seo: "Открыть домофон кнопкой у кровати",
    story:
      "Нажмите кнопку умного дома, чтобы открыть подъезд. Удобно, если курьер пришёл рано утром, а телефон далеко.",
    chain: ["кнопка: нажата", "lock.unlock"],
    difficulty: "easy",
    entities: ["binary_sensor.YOUR_BUTTON", "lock.YOUR_INTERCOM"],
    requires: ["Любая кнопка или выключатель, добавленные в Home Assistant"],
    yaml: `automation:
  - alias: "Домофон: открыть дверь кнопкой"
    triggers:
      - trigger: state
        entity_id: binary_sensor.YOUR_BUTTON
        to: "on"
    actions:
      - action: lock.unlock
        target:
          entity_id: lock.YOUR_INTERCOM`,
  },
  {
    id: "low-balance",
    category: "standalone",
    title: "Мало денег на счёте",
    seo: "Напоминание о низком балансе договора",
    story:
      "Когда баланс станет ниже 100 ₽, придёт напоминание пополнить счёт. Домофон и камеры не отключатся неожиданно.",
    chain: ["balance < 100 ₽", "notify → телефон"],
    difficulty: "easy",
    entities: ["sensor.elektronny_gorod_balance", "notify.mobile_app_YOUR_PHONE"],
    requires: [],
    yaml: `automation:
  - alias: "Уведомление о низком балансе"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.elektronny_gorod_balance
        below: 100
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "💳 Электронный город"
          message: "Баланс ниже 100 ₽ — пора пополнить счёт."`,
  },
  {
    id: "days-to-block",
    category: "standalone",
    title: "За три дня до отключения",
    seo: "Напоминание за три дня до отключения договора",
    story:
      "Когда до отключения договора останется меньше трёх дней, придёт напоминание пополнить счёт.",
    chain: ["days_to_block < 3", "notify → телефон"],
    difficulty: "easy",
    entities: ["sensor.YOUR_PLACE_days_to_block", "notify.mobile_app_YOUR_PHONE"],
    requires: [],
    yaml: `automation:
  - alias: "Электронный город: скоро блокировка"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.YOUR_PLACE_days_to_block
        below: 3
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "⚠️ Договор скоро заблокируют"
          message: "Осталось {{ states('sensor.YOUR_PLACE_days_to_block') }} дн. — пополните счёт."`,
  },
  {
    id: "evening-snapshot",
    category: "standalone",
    title: "Снимок двора каждый вечер",
    seo: "Снимок двора с камеры каждый вечер",
    story:
      "Каждый вечер в 21:00 снимок дворовой камеры сохраняется в медиатеку Home Assistant. Позже можно посмотреть, что менялось у дома.",
    chain: ["21:00", "camera.snapshot → /media"],
    difficulty: "easy",
    entities: ["camera.YOUR_YARD_CAMERA"],
    requires: ["Папка /media, доступная Home Assistant для записи"],
    yaml: `automation:
  - alias: "Двор: вечерний снимок в медиатеку"
    triggers:
      - trigger: time
        at: "21:00:00"
    actions:
      - action: camera.snapshot
        target:
          entity_id: camera.YOUR_YARD_CAMERA
        data:
          filename: "/media/yard/{{ now().strftime('%Y-%m-%d') }}.jpg"`,
  },
];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "просто",
  medium: "сложнее",
};

import{d as L,e as H,g as P}from"./code-block-BHF1IkTc.js";const S=[{id:"push-with-camera",category:"ring",tab:"Пуш с кадром и кнопкой",title:"Уведомление с кадром и кнопкой «Открыть»",seo:"Пуш о звонке в домофон с кадром и кнопкой «Открыть»",story:"В уведомлении видно, кто пришёл и к какой двери. Нажмите «Открыть дверь» — откроется именно она, заходить в приложение не нужно.",chain:["event: ring любой двери","кадр её камеры","push с кнопкой","lock.unlock её замка"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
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
          entity_id: "{{ trigger.event.data.action[10:] }}"`},{id:"push-on-ring",category:"ring",tab:"Просто пуш",title:"Простое уведомление",seo:"Уведомление о звонке в домофон на телефон",story:"Когда кто-то звонит, на телефон приходит название подъезда и номер квартиры. Работает и вне дома.",chain:["event: ring","notify → телефон"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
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
          message: "{{ trigger.to_state.attributes.gate_name }} · кв. {{ trigger.to_state.attributes.apartment }}"`},{id:"missed-call",category:"ring",tab:"Пропущенный вызов",title:"Уведомление о пропущенном звонке",seo:"Уведомление о пропущенном звонке в домофон",story:"Если никто не ответил, придёт отдельное уведомление. Так вы узнаете, что кто-то приходил.",chain:["event: ended","reason: timeout","notify → телефон"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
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
          message: "{{ trigger.to_state.attributes.gate_name }} — никто не ответил"`},{id:"hallway-light",category:"ring",tab:"Свет в прихожей",title:"Свет в прихожей вечером",seo:"Свет в прихожей при звонке в домофон",story:"Если гость звонит после заката, в прихожей включается свет. Выключатель искать не нужно.",chain:["event: ring","после заката","light.turn_on"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","light.YOUR_HALLWAY"],requires:[],yaml:`automation:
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
          entity_id: light.YOUR_HALLWAY`},{id:"mute-media",category:"ring",tab:"Тише медиа",title:"Приглушить музыку и телевизор",seo:"Тише музыка и телевизор при звонке в домофон",story:"При звонке колонки и телевизор убавят громкость до 20%, чтобы вы услышали гостя.",chain:["event: ring","volume → 20%"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","media_player.YOUR_SPEAKER"],requires:[],yaml:`automation:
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
          volume_level: 0.2`},{id:"yandex-station",category:"ring",tab:"Яндекс Станция",title:"Звонок на Яндекс Станции",seo:"Звонок домофона на Яндекс Станции и «Алиса, открой»",story:"Колонка назовёт звонящую дверь — любую из ваших — и включит мелодию до открытия. Скажите «Алиса, открой», чтобы открыть именно её. «Алиса, отбой» выключит мелодию и завершит звонок в Home Assistant. Команда работает во время звонка и две минуты после; если ответили в приложении оператора — две минуты от ответа.",chain:["event: ring любой двери","Алиса: «Звонок в домофон»","мелодия до открытия","«Алиса, открой» → замок звонившей двери"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call","media_player.YOUR_STATION"],requires:["Интеграция Yandex.Station (из Marketplace), колонка в локальном режиме","Мелодия вызова: mp3 с именем doorbell_ring.mp3 в «Мультимедиа» → «My media» → «Управление» → «Добавить медиа»","Сценарии «Домофон открыть» и «Домофон отбой» в «Доме с Алисой»: фраза → колонка → «Выполнить команду: ничего не делай»","События «Вызов домофона» всех ваших дверей — списком в первой автоматизации, замок звонившей двери сценарий найдёт сам"],yaml:`timer:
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
          entity_id: timer.doorbell_voice_open`},{id:"family-notify",category:"ring",tab:"Вся семья",title:"Уведомление всей семье",seo:"Звонок в домофон — уведомление всей семье",story:"Уведомление приходит на телефоны всех членов семьи. Ответить может тот, кто свободен.",chain:["event: ring","notify × вся семья"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE","notify.mobile_app_FAMILY_PHONE"],requires:["Приложение Home Assistant Companion у каждого"],yaml:`automation:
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
              message: "{{ trigger.to_state.attributes.gate_name }}"`},{id:"logbook-entry",category:"ring",tab:"Журнал",title:"Записывать звонки в журнал",seo:"Журнал звонков в домофон",story:"Каждый звонок сохраняется в журнале Home Assistant. Можно посмотреть, когда приходил курьер, пока вас не было.",chain:["event: ring","logbook.log"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call"],requires:[],yaml:`automation:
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
            кв. {{ trigger.to_state.attributes.apartment }}`},{id:"tablet-call-screen",category:"ring",tab:"Настенный планшет",title:"Экран звонка на планшете",seo:"Экран звонка домофона на планшете в прихожей",story:"При звонке планшет в прихожей сам откроет экран с видео и кнопками ответа и открытия двери.",chain:["event: ring","экран /doorbell-call/call"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_TABLET"],requires:["Готовые blueprint-ы интеграции (doorbell_screen_controller)","Дашборд /doorbell-call/call из инструкции по экрану вызова"],yaml:`# Рекомендуемый способ — готовый blueprint doorbell_screen_controller:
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
            command: "/doorbell-call/call"`},{id:"camera-panel",category:"standalone",kind:"dashboard",title:"Все камеры на одном экране",seo:"Камеры домофона и двора на одном экране",story:"Калитки, подъезд, двор и лифты — на одной вкладке панели. Дверь калитки или подъезда можно открыть прямо с её превью.",chain:["камеры интеграции","вкладка «Камеры»","замок прямо на превью"],difficulty:"easy",entities:["camera.YOUR_GATE_CAMERA","lock.YOUR_GATE","camera.YOUR_INTERCOM","lock.YOUR_INTERCOM","camera.YOUR_YARD_CAMERA","camera.YOUR_ELEVATOR_CAMERA"],requires:[],yaml:`# Это вкладка дашборда, а не автоматизация: Настройки → Панели →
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
    camera_view: auto`},{id:"locks-panel",category:"standalone",kind:"dashboard",title:"Все двери на одном экране",seo:"Все двери домофона на одном экране",story:"Калитки и дверь подъезда — на одной панели. Каждую дверь можно открыть нажатием, после открытия карточка несколько секунд показывает, что дверь открыта.",chain:["замки интеграции","tile-карточки","открытие одним нажатием"],difficulty:"easy",entities:["lock.YOUR_GATE","lock.YOUR_INNER_GATE","lock.YOUR_INTERCOM"],requires:[],yaml:`# Вкладка или секция дашборда: Настройки → Панели → «Добавить вкладку»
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
      - type: lock-commands`},{id:"face-known",category:"standalone",title:"Узнавать своих у подъезда",seo:"Распознавание лиц у подъезда через Frigate",story:"Frigate и Double Take получают видео через RTSP, узнают знакомое лицо и присылают уведомление с именем. Можно добавить свет или экран звонка. С автоматическим открытием двери будьте осторожны: камеру можно обмануть фотографией.",chain:["RTSP → Frigate","лицо: свои","notify → телефон"],difficulty:"medium",entities:["notify.mobile_app_YOUR_PHONE"],requires:["Включённая публикация внешнего RTSP (настройки интеграции)","Frigate + Double Take (или другой распознаватель) и MQTT"],yaml:`automation:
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
          message: "Камера подъезда узнала: {{ trigger.payload_json.match.name }}"`},{id:"night-dnd",category:"standalone",title:"Тишина ночью",seo:"«Не беспокоить» для домофона по расписанию",story:"С 23:00 до 7:00 включены «Не беспокоить» и «Без звонков с домофона»: звонки не приходят ни в приложение, ни в Home Assistant. Утром режим выключится сам.",chain:["23:00","«Не беспокоить» → «Без звонков с домофона»","07:00 → выключить"],difficulty:"easy",entities:["switch.YOUR_PLACE_dnd_root","switch.YOUR_PLACE_dnd_intercom_calls"],requires:["Переключатели адреса «Не беспокоить» и «Без звонков с домофона»: второй доступен, только пока включён первый"],yaml:`automation:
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
          entity_id: switch.YOUR_PLACE_dnd_root`},{id:"bedside-button",category:"standalone",title:"Кнопка у кровати открывает дверь",seo:"Открыть домофон кнопкой у кровати",story:"Нажмите кнопку умного дома, чтобы открыть подъезд. Удобно, если курьер пришёл рано утром, а телефон далеко.",chain:["кнопка: нажата","lock.unlock"],difficulty:"easy",entities:["binary_sensor.YOUR_BUTTON","lock.YOUR_INTERCOM"],requires:["Любая кнопка или выключатель, добавленные в Home Assistant"],yaml:`automation:
  - alias: "Домофон: открыть дверь кнопкой"
    triggers:
      - trigger: state
        entity_id: binary_sensor.YOUR_BUTTON
        to: "on"
    actions:
      - action: lock.unlock
        target:
          entity_id: lock.YOUR_INTERCOM`},{id:"low-balance",category:"standalone",title:"Мало денег на счёте",seo:"Напоминание о низком балансе договора",story:"Когда баланс станет ниже 100 ₽, придёт напоминание пополнить счёт. Домофон и камеры не отключатся неожиданно.",chain:["balance < 100 ₽","notify → телефон"],difficulty:"easy",entities:["sensor.elektronny_gorod_balance","notify.mobile_app_YOUR_PHONE"],requires:[],yaml:`automation:
  - alias: "Уведомление о низком балансе"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.elektronny_gorod_balance
        below: 100
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "💳 Электронный город"
          message: "Баланс ниже 100 ₽ — пора пополнить счёт."`},{id:"days-to-block",category:"standalone",title:"За три дня до отключения",seo:"Напоминание за три дня до отключения договора",story:"Когда до отключения договора останется меньше трёх дней, придёт напоминание пополнить счёт.",chain:["days_to_block < 3","notify → телефон"],difficulty:"easy",entities:["sensor.YOUR_PLACE_days_to_block","notify.mobile_app_YOUR_PHONE"],requires:[],yaml:`automation:
  - alias: "Электронный город: скоро блокировка"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.YOUR_PLACE_days_to_block
        below: 3
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "⚠️ Договор скоро заблокируют"
          message: "Осталось {{ states('sensor.YOUR_PLACE_days_to_block') }} дн. — пополните счёт."`},{id:"evening-snapshot",category:"standalone",title:"Снимок двора каждый вечер",seo:"Снимок двора с камеры каждый вечер",story:"Каждый вечер в 21:00 снимок дворовой камеры сохраняется в медиатеку Home Assistant. Позже можно посмотреть, что менялось у дома.",chain:["21:00","camera.snapshot → /media"],difficulty:"easy",entities:["camera.YOUR_YARD_CAMERA"],requires:["Папка /media, доступная Home Assistant для записи"],yaml:`automation:
  - alias: "Двор: вечерний снимок в медиатеку"
    triggers:
      - trigger: time
        at: "21:00:00"
    actions:
      - action: camera.snapshot
        target:
          entity_id: camera.YOUR_YARD_CAMERA
        data:
          filename: "/media/yard/{{ now().strftime('%Y-%m-%d') }}.jpg"`}],C={easy:"просто",medium:"сложнее"},t=(e,r=20,a=1.8)=>`<svg aria-hidden="true" width="${r}" height="${r}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${a}" stroke-linecap="round" stroke-linejoin="round">${e}</svg>`,q={moon:t('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),sun:t('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'),menu:t('<path d="M4 8h16M4 16h16"/>',22),close:t('<path d="M6 6l12 12M18 6 6 18"/>',22),chev:t('<path d="m6 9 6 6 6-6"/>',18),copy:t('<rect width="13" height="13" x="9" y="9" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',16),check:t('<path d="M20 6 9 17l-5-5"/>',16),down:t('<path d="M12 5v14M6 13l6 6 6-6"/>',16),homeS:t('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" stroke="none"/>',12),chevS:t('<path d="m6 9 6 6 6-6"/>',16),zap:t('<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',16),sliders:t('<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',16),video:t('<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>'),mic:t('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>'),key:t('<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>'),bell:t('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),door:t('<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>'),homes:t('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),volume:t('<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>'),wand:t('<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>'),wallet:t('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),moonI:t('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),bulb:t('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'),music:t('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),speaker:t('<rect width="16" height="20" x="4" y="2" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M12 6h.01"/>'),users:t('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),book:t('<path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M16 2v20"/>'),missed:t('<path d="m16 2 6 6"/><path d="m22 2-6 6"/><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>'),tablet:t('<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 18h.01"/>'),grid:t('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),lockI:t('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),unlock:t('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',38),smile:t('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>'),bed:t('<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>'),alert:t('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),image:t('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),code:t('<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'),shield:t('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>'),info:t('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),cloudoff:t('<path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/>'),bug:t('<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>'),intercom:t('<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="7" r="2"/><path d="M9.5 13h.01M12 13h.01M14.5 13h.01M9.5 16.5h.01M12 16.5h.01M14.5 16.5h.01"/>',24),cctv:t('<path d="M16.75 12h3.632a1 1 0 0 1 .894 1.447l-2.034 4.069a1 1 0 0 1-1.708.134l-2.124-2.97"/><path d="M17.106 9.053a1 1 0 0 1 .447 1.341l-3.106 6.211a1 1 0 0 1-1.342.447L3.61 12.3a2.92 2.92 0 0 1-1.3-3.91L3.69 5.6a2.92 2.92 0 0 1 3.92-1.3z"/><path d="M2 19h3.76a2 2 0 0 0 1.8-1.1L9 15"/><path d="M2 21v-4"/><path d="M7 9h.01"/>',24),gate:t('<path d="M4 3 2 5v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M6 8h4"/><path d="M6 18h4"/><path d="m12 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M14 8h4"/><path d="M14 18h4"/><path d="m20 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/>',24)};function w(e){return q[e]}const V={"push-with-camera":["image","var(--warn)"],"push-on-ring":["bell","var(--warn)"],"missed-call":["missed","var(--danger)"],"hallway-light":["bulb","var(--warn)"],"yandex-station":["speaker","var(--accent)"],"mute-media":["music","var(--accent)"],"family-notify":["users","var(--accent)"],"logbook-entry":["book","var(--ink-2)"],"tablet-call-screen":["tablet","var(--accent)"],"camera-panel":["grid","var(--accent)"],"locks-panel":["lockI","var(--success)"],"face-known":["smile","var(--accent)"],"night-dnd":["moonI","var(--ink-2)"],"bedside-button":["bed","var(--success)"],"low-balance":["wallet","var(--warn)"],"days-to-block":["alert","var(--danger)"],"evening-snapshot":["image","var(--ink-2)"]};function D(e){const[r,a]=V[e]??["wand","var(--accent)"];return{svg:w(r),color:a}}const B=new Map([["alice","yandex-station"]]),F="yandex-station",N=4;function $(e,r){let a;try{a=decodeURIComponent(e.replace(/^#/,"")).trim().toLowerCase()}catch{return null}const s=B.get(a)??(a.startsWith("recipe-")?a.slice(7):null);return s&&r.includes(s)?s:null}function z(e,r){const a=[...e],s=r?a.findIndex(n=>n.id===r):-1;if(s>=0)return a.unshift(...a.splice(s,1)),a;const i=a.findIndex(n=>n.id===F);return i>N&&a.splice(N,0,...a.splice(i,1)),a}const G="(min-width: 961px)",R=5,E=8;function Q(){const e=document.getElementById("auto-rows");if(!e)return;const r=z(S,e.dataset.first),a=r.map(o=>o.id);e.querySelector(".auto-static")?.remove();const s=e.dataset.scenarios,i=o=>Z(o,s),n=matchMedia(G),c=document.createElement("div");c.className="auto-split";const d=document.createElement("div");d.className="auto-list";const m=document.createElement("div");m.className="auto-view",m.setAttribute("aria-live","polite"),e.before(c),d.appendChild(e),c.append(d,m);const h=r.map(o=>W(o,i(o)));h.forEach(o=>e.appendChild(o));let y=0,u=!1;const p=document.createElement("button");p.type="button",p.className="more auto-more",p.setAttribute("aria-controls",e.id),d.appendChild(p);let A=-1;const k=o=>{y=o,h.forEach((_,g)=>{const f=_.querySelector("summary");g===o?f?.setAttribute("aria-current","true"):f?.removeAttribute("aria-current"),_.classList.toggle("current",g===o)});const l=r[o];l&&A!==o&&(m.replaceChildren(j(l,i(l))),A=o)},M=()=>{const o=n.matches?E:R;h.forEach((l,_)=>{l.hidden=!u&&_>=o,(l.hidden||n.matches)&&(l.open=!1)}),p.hidden=r.length<=o,p.setAttribute("aria-expanded",String(u)),p.textContent=u?"Показать меньше":`Все сценарии — ${r.length}`,c.classList.toggle("is-split",n.matches),n.matches&&k(y)};let v=!1;h.forEach((o,l)=>{o.querySelector("summary")?.addEventListener("click",_=>{v=!1,n.matches&&(_.preventDefault(),k(l))})}),p.addEventListener("click",()=>{v=!1,u=!u,!u&&y>=(n.matches?E:R)&&(y=0),M()}),n.addEventListener("change",M),M();const x=c.closest("section")?.querySelector("h2")??c,b=(o,l=!1)=>{const _=$(o,a);if(!_)return!1;const g=a.indexOf(_);g>=(n.matches?E:R)&&(u=!0),y=g,M();const f=h[g];n.matches||h.forEach((U,I)=>U.open=I===g);const O=n.matches||g===0?x:f;return O&&(L(O),O.scrollIntoView({block:"start"})),l&&(n.matches?m.querySelector(".auto-card h3"):f?.querySelector("summary"))?.focus({preventScroll:!0}),!0},Y=b(location.hash);Y&&document.readyState!=="complete"&&(v=!0,window.addEventListener("load",()=>{v&&b(location.hash),v=!1},{once:!0})),!Y&&e.dataset.first&&!n.matches&&h[0]&&(h[0].open=!0),window.addEventListener("hashchange",()=>b(location.hash,!0)),document.addEventListener("click",o=>{const l=o.target.closest("a[href^='#']");!l||l.hash!==location.hash||b(l.hash,!0)&&o.preventDefault()})}function T(e,r=!1){const{svg:a,color:s}=D(e.id),i=document.createElement("span");return i.className=r?"ic lg":"ic",i.style.setProperty("--c",s),i.innerHTML=a,i}function Z(e,r){const a=document.createElement("p");a.textContent=e.story;const s=[a];if(e.requires.length){const i=document.createElement("div");i.className="flow-req";const n=document.createElement("p");n.textContent="Понадобится:";const c=document.createElement("ul");for(const d of e.requires){const m=document.createElement("li");m.textContent=d,c.appendChild(m)}i.append(n,c),s.push(i)}if(e.kind==="dashboard"){const i=document.createElement("p");i.className="flow-req",i.textContent="Это код вкладки панели Home Assistant, а не автоматизации.",s.push(i)}if(e.entities.length){const i=document.createElement("details");i.className="ent-more";const n=document.createElement("summary");n.textContent="Подставить свои имена",i.append(n,H(e.entities)),s.push(i)}if(s.push(P(e.yaml,e.id,{fold:!0,entities:e.entities})),r!==void 0){const i=document.createElement("a");i.className="auto-page",i.href=`${r}${e.id}/`,i.textContent="Страница сценария →",s.push(i)}return s}function j(e,r){const a=document.createElement("article");a.className="auto-card";const s=document.createElement("div");s.className="auto-card-head";const i=document.createElement("h3");i.textContent=e.title,i.tabIndex=-1;const n=document.createElement("span");n.className=`badge diff-${e.difficulty}`,n.textContent=C[e.difficulty];const c=document.createElement("div");return c.append(i,n),s.append(T(e,!0),c),a.append(s,...r),a}function W(e,r){const a=document.createElement("details");a.className="row auto-row",a.name="automations",a.id=`recipe-${e.id}`;const s=document.createElement("summary"),i=document.createElement("span");i.className="auto-title",i.textContent=e.title;const n=document.createElement("span");n.className=`diff diff-${e.difficulty}`,n.textContent=C[e.difficulty];const c=document.createElement("span");c.className="chev",c.innerHTML=w("chev"),s.append(T(e),i,n,c);const d=document.createElement("div");return d.className="body",d.append(...r),a.append(s,d),a}export{w as a,Q as i};

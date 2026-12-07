import{s as T,f as Q,r as rt,a as ct,i as lt}from"./page-CZ6X2Fcu.js";const dt=[{id:"push-with-camera",category:"ring",tab:"Пуш с кадром и кнопкой",title:"Уведомление с кадром и кнопкой «Открыть»",story:"В уведомлении видно, кто пришёл. Нажмите «Открыть дверь» — заходить в приложение не нужно.",chain:["event: ring","кадр камеры","push с кнопкой","lock.unlock"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call","camera.YOUR_INTERCOM","lock.YOUR_INTERCOM","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
  - alias: "Домофон: пуш с камерой и открытием"
    mode: parallel
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }}"
          data:
            image: "/api/camera_proxy/camera.YOUR_INTERCOM"
            tag: "doorbell"
            actions:
              - action: "OPEN_DOOR"
                title: "🔓 Открыть дверь"

  - alias: "Домофон: открыть дверь по кнопке пуша"
    triggers:
      - trigger: event
        event_type: mobile_app_notification_action
        event_data:
          action: "OPEN_DOOR"
    actions:
      - action: lock.unlock
        target:
          entity_id: lock.YOUR_INTERCOM`},{id:"push-on-ring",category:"ring",tab:"Просто пуш",title:"Простое уведомление",story:"Когда кто-то звонит, на телефон приходит название подъезда и номер квартиры. Работает и вне дома.",chain:["event: ring","notify → телефон"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
  - alias: "Домофон: уведомление о звонке"
    mode: parallel
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }} · кв. {{ trigger.to_state.attributes.apartment }}"`},{id:"missed-call",category:"ring",tab:"Пропущенный вызов",title:"Уведомление о пропущенном звонке",story:"Если никто не ответил, придёт отдельное уведомление. Так вы узнаете, что кто-то приходил.",chain:["event: ended","reason: timeout","notify → телефон"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE"],requires:["Приложение Home Assistant Companion"],yaml:`automation:
  - alias: "Домофон: пропущенный звонок"
    mode: queued
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ended' }}"
      - "{{ trigger.to_state.attributes.reason == 'timeout' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "📵 Пропущенный звонок в домофон"
          message: "{{ trigger.to_state.attributes.gate_name }} — никто не ответил"`},{id:"hallway-light",category:"ring",tab:"Свет в прихожей",title:"Свет в прихожей вечером",story:"Если гость звонит после заката, в прихожей включается свет. Выключатель искать не нужно.",chain:["event: ring","после заката","light.turn_on"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","light.YOUR_HALLWAY"],requires:[],yaml:`automation:
  - alias: "Домофон: свет в прихожей вечером"
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
      - condition: sun
        after: sunset
    actions:
      - action: light.turn_on
        target:
          entity_id: light.YOUR_HALLWAY`},{id:"mute-media",category:"ring",tab:"Тише медиа",title:"Приглушить музыку и телевизор",story:"При звонке колонки и телевизор убавят громкость до 20%, чтобы вы услышали гостя.",chain:["event: ring","volume → 20%"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","media_player.YOUR_SPEAKER"],requires:[],yaml:`automation:
  - alias: "Домофон: приглушить медиа при звонке"
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: media_player.volume_set
        target:
          entity_id: media_player.YOUR_SPEAKER
        data:
          volume_level: 0.2`},{id:"yandex-station",category:"ring",tab:"Яндекс Станция",title:"Звонок на Яндекс Станции",story:"Колонка назовёт дверь и включит мелодию до открытия. Скажите «Алиса, открой», чтобы открыть звонившую дверь. «Алиса, отбой» выключит мелодию и завершит звонок в Home Assistant.",chain:["event: ring","Алиса: «Звонок в домофон»","мелодия до открытия","«Алиса, открой» → lock.unlock"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call","media_player.YOUR_STATION","lock.YOUR_INTERCOM"],requires:["Интеграция Yandex.Station (из Marketplace), колонка в локальном режиме","Мелодия вызова в /config/www/doorbell_ring.mp3","Сценарии «Домофон открыть» и «Домофон отбой» в «Доме с Алисой»: фраза → колонка → «Выполнить команду: ничего не делай»"],yaml:`automation:
  # 1) Звонок: объявление и мелодия, пока вызов не закончится
  - alias: "Домофон: Алиса объявляет звонок"
    mode: restart
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
        # восстановление состояния после перезагрузки — не новый звонок
        not_from:
          - unavailable
          - unknown
    conditions:
      - "{{ trigger.from_state is not none and trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: media_player.play_media
        target:
          entity_id: media_player.YOUR_STATION
        data:
          media_content_type: text
          media_content_id: "Звонок в домофон. {{ trigger.to_state.attributes.gate_name }}"
      - delay: 3
      - action: media_player.play_media
        target:
          entity_id: media_player.YOUR_STATION
        data:
          media_content_type: music
          media_content_id: "http://YOUR_HA_IP:8123/local/doorbell_ring.mp3"
      # ждём состояния, а не события: дверь, открытую ещё во время объявления, тоже видно
      - wait_template: >-
          {{ not is_state('lock.YOUR_INTERCOM', 'locked')
             or state_attr('event.YOUR_INTERCOM_doorbell_call', 'event_type') != 'ring' }}
        timeout: 75
      - action: media_player.media_stop
        target:
          entity_id: media_player.YOUR_STATION

  # 2) «Алиса, открой»: только пока звонят и ещё две минуты после
  - alias: "Домофон: Алиса, открой"
    triggers:
      - trigger: event
        event_type: yandex_scenario
        event_data:
          scenario_name: Домофон открыть
    actions:
      - if: "{{ as_timestamp(states('event.YOUR_INTERCOM_doorbell_call'), 0) > now().timestamp() - 120 }}"
        then:
          - action: media_player.media_stop
            target:
              entity_id: media_player.YOUR_STATION
          - action: lock.unlock
            target:
              entity_id: lock.YOUR_INTERCOM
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
          entity_id: media_player.YOUR_STATION
      - action: elektronny_gorod.hangup
        continue_on_error: true`},{id:"family-notify",category:"ring",tab:"Вся семья",title:"Уведомление всей семье",story:"Уведомление приходит на телефоны всех членов семьи. Ответить может тот, кто свободен.",chain:["event: ring","notify × вся семья"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call","notify.mobile_app_YOUR_PHONE","notify.mobile_app_FAMILY_PHONE"],requires:["Приложение Home Assistant Companion у каждого"],yaml:`automation:
  - alias: "Домофон: уведомить всю семью"
    mode: parallel
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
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
              message: "{{ trigger.to_state.attributes.gate_name }}"`},{id:"logbook-entry",category:"ring",tab:"Журнал",title:"Записывать звонки в журнал",story:"Каждый звонок сохраняется в журнале Home Assistant. Можно посмотреть, когда приходил курьер, пока вас не было.",chain:["event: ring","logbook.log"],difficulty:"easy",entities:["event.YOUR_INTERCOM_doorbell_call"],requires:[],yaml:`automation:
  - alias: "Домофон: запись в журнал"
    mode: queued
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: logbook.log
        data:
          name: "Домофон"
          message: >-
            Звонок: {{ trigger.to_state.attributes.gate_name }},
            кв. {{ trigger.to_state.attributes.apartment }}`},{id:"tablet-call-screen",category:"ring",tab:"Настенный планшет",title:"Экран звонка на планшете",story:"При звонке планшет в прихожей сам откроет экран с видео и кнопками ответа и открытия двери.",chain:["event: ring","экран /doorbell-call/call"],difficulty:"medium",entities:["event.YOUR_INTERCOM_doorbell_call"],requires:["Готовые blueprint-ы интеграции (doorbell_screen_controller)","Дашборд /doorbell-call/call из инструкции по экрану вызова"],yaml:`# Рекомендуемый способ — готовый blueprint doorbell_screen_controller:
# он сам ведёт экран вызова по состоянию звонка и обрабатывает открытие
# двери из пуша. Импорт и настройка — в docs/features/intercom-two-way-audio/
# call-screen-setup.md. Вариант вручную (Companion-приложение планшета):
automation:
  - alias: "Домофон: экран вызова на планшете"
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_TABLET
        data:
          message: "command_webview"
          data:
            command: "/doorbell-call/call"`},{id:"camera-panel",category:"standalone",kind:"dashboard",title:"Все камеры на одном экране",story:"Калитки, подъезд, двор и лифты — на одной вкладке панели. Дверь калитки или подъезда можно открыть прямо с её превью.",chain:["камеры интеграции","вкладка «Камеры»","замок прямо на превью"],difficulty:"easy",entities:["camera.YOUR_GATE_CAMERA","camera.YOUR_INTERCOM","camera.YOUR_ELEVATOR_CAMERA","lock.YOUR_INTERCOM"],requires:[],yaml:`# Это вкладка дашборда, а не автоматизация: Настройки → Панели →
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
    camera_view: auto`},{id:"locks-panel",category:"standalone",kind:"dashboard",title:"Все двери на одном экране",story:"Калитки и дверь подъезда — на одной панели. Видно, что закрыто. Каждую дверь можно открыть нажатием.",chain:["замки интеграции","tile-карточки","открытие одним нажатием"],difficulty:"easy",entities:["lock.YOUR_GATE","lock.YOUR_INNER_GATE","lock.YOUR_INTERCOM"],requires:[],yaml:`# Вкладка или секция дашборда: Настройки → Панели → «Добавить вкладку»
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
      - type: lock-commands`},{id:"face-known",category:"standalone",title:"Узнавать своих у подъезда",story:"Frigate и Double Take получают видео через RTSP, узнают знакомое лицо и присылают уведомление с именем. Можно добавить свет или экран звонка. С автоматическим открытием двери будьте осторожны: камеру можно обмануть фотографией.",chain:["RTSP → Frigate","лицо: свои","notify → телефон"],difficulty:"medium",entities:["notify.mobile_app_YOUR_PHONE","camera.YOUR_INTERCOM"],requires:["Включённая публикация внешнего RTSP (настройки интеграции)","Frigate + Double Take (или другой распознаватель) и MQTT"],yaml:`automation:
  - alias: "Подъезд: знакомое лицо у двери"
    mode: queued
    triggers:
      - trigger: mqtt
        topic: double-take/matches/YOUR_NAME
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "👋 У подъезда — свои"
          message: "Камера подъезда узнала: YOUR_NAME"`},{id:"night-dnd",category:"standalone",title:"Тишина ночью",story:"С 23:00 до 7:00 звонки в квартиру выключены. Утром они включатся сами. Уведомления продолжают приходить.",chain:["23:00 · 07:00","switch: не беспокоить"],difficulty:"easy",entities:["switch.YOUR_PLACE_dnd_intercom_calls"],requires:[],yaml:`automation:
  - alias: "Домофон: тихие часы включить"
    triggers:
      - trigger: time
        at: "23:00:00"
    actions:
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
          entity_id: switch.YOUR_PLACE_dnd_intercom_calls`},{id:"bedside-button",category:"standalone",title:"Кнопка у кровати открывает дверь",story:"Нажмите кнопку умного дома, чтобы открыть подъезд. Удобно, если курьер пришёл рано утром, а телефон далеко.",chain:["кнопка: нажата","lock.unlock"],difficulty:"easy",entities:["binary_sensor.YOUR_BUTTON","lock.YOUR_INTERCOM"],requires:["Любая кнопка или выключатель, добавленные в Home Assistant"],yaml:`automation:
  - alias: "Домофон: открыть дверь кнопкой"
    triggers:
      - trigger: state
        entity_id: binary_sensor.YOUR_BUTTON
        to: "on"
    actions:
      - action: lock.unlock
        target:
          entity_id: lock.YOUR_INTERCOM`},{id:"low-balance",category:"standalone",title:"Мало денег на счёте",story:"Когда баланс станет ниже 100 ₽, придёт напоминание пополнить счёт. Домофон и камеры не отключатся неожиданно.",chain:["balance < 100 ₽","notify → телефон"],difficulty:"easy",entities:["sensor.elektronny_gorod_balance","notify.mobile_app_YOUR_PHONE"],requires:[],yaml:`automation:
  - alias: "Уведомление о низком балансе"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.elektronny_gorod_balance
        below: 100
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "💳 Электронный город"
          message: "Баланс ниже 100 ₽ — пора пополнить счёт."`},{id:"days-to-block",category:"standalone",title:"За три дня до отключения",story:"Когда до отключения договора останется меньше трёх дней, придёт напоминание пополнить счёт.",chain:["days_to_block < 3","notify → телефон"],difficulty:"easy",entities:["sensor.YOUR_PLACE_days_to_block","notify.mobile_app_YOUR_PHONE"],requires:[],yaml:`automation:
  - alias: "Электронный город: скоро блокировка"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.YOUR_PLACE_days_to_block
        below: 3
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "⚠️ Договор скоро заблокируют"
          message: "Осталось {{ states('sensor.YOUR_PLACE_days_to_block') }} дн. — пополните счёт."`},{id:"evening-snapshot",category:"standalone",title:"Снимок двора каждый вечер",story:"Каждый вечер в 21:00 снимок дворовой камеры сохраняется в медиатеку Home Assistant. Позже можно посмотреть, что менялось у дома.",chain:["21:00","camera.snapshot → /media"],difficulty:"easy",entities:["camera.YOUR_YARD_CAMERA"],requires:["Папка /media, доступная Home Assistant для записи"],yaml:`automation:
  - alias: "Двор: вечерний снимок в медиатеку"
    triggers:
      - trigger: time
        at: "21:00:00"
    actions:
      - action: camera.snapshot
        target:
          entity_id: camera.YOUR_YARD_CAMERA
        data:
          filename: "/media/yard/{{ now().strftime('%Y-%m-%d') }}.jpg"`}],K={easy:"просто",medium:"сложнее"};async function mt(e){try{return await navigator.clipboard.writeText(e),!0}catch{return!1}}const J='<svg class="ic-copy" viewBox="0 0 16 16" aria-hidden="true"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',X='<svg class="ic-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>';function tt(e,t,a){e.addEventListener("click",async()=>{const n=await mt(t());e.classList.add(n?"ok":"fail"),e.setAttribute("aria-label",n?"Скопировано":"Не удалось скопировать"),setTimeout(()=>{e.classList.remove("ok","fail"),e.setAttribute("aria-label","Скопировать YAML")},1800)})}function ut(e,t){const a=document.createElement("div");a.className="code-wrap";const n=document.createElement("pre"),o=document.createElement("code");o.textContent=e,n.appendChild(o);const c=document.createElement("button");return c.type="button",c.className="code-copy",c.setAttribute("aria-label","Скопировать YAML"),c.title="Скопировать",c.innerHTML=J+X,tt(c,()=>e),a.append(n,c),a}const l=(e,t=20,a=1.8)=>`<svg aria-hidden="true" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${a}" stroke-linecap="round" stroke-linejoin="round">${e}</svg>`,ht={moon:l('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),sun:l('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'),menu:l('<path d="M4 8h16M4 16h16"/>',22),close:l('<path d="M6 6l12 12M18 6 6 18"/>',22),chev:l('<path d="m6 9 6 6 6-6"/>',18),copy:l('<rect width="13" height="13" x="9" y="9" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',16),check:l('<path d="M20 6 9 17l-5-5"/>',16),down:l('<path d="M12 5v14M6 13l6 6 6-6"/>',16),homeS:l('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" stroke="none"/>',12),chevS:l('<path d="m6 9 6 6 6-6"/>',16),zap:l('<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',16),sliders:l('<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',16),video:l('<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>'),mic:l('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>'),key:l('<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>'),bell:l('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),door:l('<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>'),homes:l('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),volume:l('<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>'),wand:l('<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>'),wallet:l('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),moonI:l('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),bulb:l('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'),music:l('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),speaker:l('<rect width="16" height="20" x="4" y="2" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M12 6h.01"/>'),users:l('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),book:l('<path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M16 2v20"/>'),missed:l('<path d="m16 2 6 6"/><path d="m22 2-6 6"/><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>'),tablet:l('<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 18h.01"/>'),grid:l('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),lockI:l('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),unlock:l('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',38),smile:l('<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>'),bed:l('<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>'),alert:l('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>'),image:l('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),code:l('<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>'),shield:l('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>'),info:l('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),cloudoff:l('<path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/>'),bug:l('<path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/>'),intercom:l('<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="7" r="2"/><path d="M9.5 13h.01M12 13h.01M14.5 13h.01M9.5 16.5h.01M12 16.5h.01M14.5 16.5h.01"/>',24),cctv:l('<path d="M16.75 12h3.632a1 1 0 0 1 .894 1.447l-2.034 4.069a1 1 0 0 1-1.708.134l-2.124-2.97"/><path d="M17.106 9.053a1 1 0 0 1 .447 1.341l-3.106 6.211a1 1 0 0 1-1.342.447L3.61 12.3a2.92 2.92 0 0 1-1.3-3.91L3.69 5.6a2.92 2.92 0 0 1 3.92-1.3z"/><path d="M2 19h3.76a2 2 0 0 0 1.8-1.1L9 15"/><path d="M2 21v-4"/><path d="M7 9h.01"/>',24),gate:l('<path d="M4 3 2 5v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M6 8h4"/><path d="M6 18h4"/><path d="m12 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/><path d="M14 8h4"/><path d="M14 18h4"/><path d="m20 3-2 2v15c0 .6.4 1 1 1h2c.6 0 1-.4 1-1V5Z"/>',24)};function S(e){return ht[e]}const pt={"push-with-camera":["image","var(--warn)"],"push-on-ring":["bell","var(--warn)"],"missed-call":["missed","var(--danger)"],"hallway-light":["bulb","var(--warn)"],"yandex-station":["speaker","var(--accent)"],"mute-media":["music","var(--accent)"],"family-notify":["users","var(--accent)"],"logbook-entry":["book","var(--ink-2)"],"tablet-call-screen":["tablet","var(--accent)"],"camera-panel":["grid","var(--accent)"],"locks-panel":["lockI","var(--success)"],"face-known":["smile","var(--accent)"],"night-dnd":["moonI","var(--ink-2)"],"bedside-button":["bed","var(--success)"],"low-balance":["wallet","var(--warn)"],"days-to-block":["alert","var(--danger)"],"evening-snapshot":["image","var(--ink-2)"]},gt="(min-width: 961px)",D=5,V=8;function yt(){const e=document.getElementById("auto-rows");if(!e)return;const t=[...dt],a=t.findIndex(i=>i.id==="yandex-station");a>4&&t.splice(4,0,...t.splice(a,1));const n=matchMedia(gt),o=document.createElement("div");o.className="auto-split";const c=document.createElement("div");c.className="auto-list";const g=document.createElement("div");g.className="auto-view",g.setAttribute("aria-live","polite"),e.before(o),c.appendChild(e),o.append(c,g);const y=t.map(vt);y.forEach(i=>e.appendChild(i));let f=0,h=!1;const s=document.createElement("button");s.type="button",s.className="more auto-more",s.setAttribute("aria-controls",e.id),c.appendChild(s);let u=-1;const _=i=>{f=i,y.forEach((p,m)=>{const r=p.querySelector("summary");m===i?r?.setAttribute("aria-current","true"):r?.removeAttribute("aria-current"),p.classList.toggle("current",m===i)});const d=t[i];d&&u!==i&&(g.replaceChildren(_t(d)),u=i)},v=()=>{const i=n.matches?V:D;y.forEach((d,p)=>{d.hidden=!h&&p>=i,(d.hidden||n.matches)&&(d.open=!1)}),s.hidden=t.length<=i,s.setAttribute("aria-expanded",String(h)),s.textContent=h?"Показать меньше":`Все сценарии — ${t.length}`,o.classList.toggle("is-split",n.matches),n.matches&&_(f)};y.forEach((i,d)=>{i.querySelector("summary")?.addEventListener("click",p=>{n.matches&&(p.preventDefault(),_(d))})}),s.addEventListener("click",()=>{h=!h,!h&&f>=(n.matches?V:D)&&(f=0),v()}),n.addEventListener("change",v),v()}function et(e,t=!1){const[a,n]=pt[e.id]??["wand","var(--accent)"],o=document.createElement("span");return o.className=t?"ic lg":"ic",o.style.setProperty("--c",n),o.innerHTML=S(a),o}function at(e){const t=document.createElement("p");t.textContent=e.story;const a=[t];if(e.requires.length){const n=document.createElement("p");n.className="flow-req",n.textContent=`Понадобится: ${e.requires.join("; ")}.`,a.push(n)}if(e.kind==="dashboard"){const n=document.createElement("p");n.className="flow-req",n.textContent="Это код вкладки панели Home Assistant, а не автоматизации.",a.push(n)}return a.push(ut(e.yaml,e.id)),a}function _t(e){const t=document.createElement("article");t.className="auto-card";const a=document.createElement("div");a.className="auto-card-head";const n=document.createElement("h3");n.textContent=e.title;const o=document.createElement("span");o.className=`badge diff-${e.difficulty}`,o.textContent=K[e.difficulty];const c=document.createElement("div");return c.append(n,o),a.append(et(e,!0),c),t.append(a,...at(e)),t}function vt(e){const t=document.createElement("details");t.className="row auto-row",t.name="automations",t.id=`recipe-${e.id}`;const a=document.createElement("summary"),n=document.createElement("span");n.className="auto-title",n.textContent=e.title;const o=document.createElement("span");o.className=`diff diff-${e.difficulty}`,o.textContent=K[e.difficulty];const c=document.createElement("span");c.className="chev",c.innerHTML=S("chev"),a.append(et(e),n,o,c);const g=document.createElement("div");return g.className="body",g.append(...at(e)),t.append(a,g),t}const ft="2026.12.0",bt={homeassistant:ft},N={minHomeAssistant:bt.homeassistant,callScreenDocs:"https://github.com/gentslava/domru-elektronny-gorod/blob/master/docs/features/intercom-two-way-audio/call-screen-setup.md",marketplaceDeepLink:"https://my.home-assistant.io/redirect/hacs_repository/?owner=gentslava&repository=domru-elektronny-gorod&category=integration",configFlowDeepLink:"https://my.home-assistant.io/redirect/config_flow_start/?domain=elektronny_gorod",haInstallDocs:"https://www.home-assistant.io/installation/",go2rtc:"https://github.com/AlexxIT/go2rtc"},q=[{id:"hasHA",title:"У вас уже есть Home Assistant?",hint:"Это бесплатная система умного дома. Интеграция работает внутри неё.",options:[{value:"yes",label:"Да"},{value:"no",label:"Нет"}],visible:()=>!0},{id:"wantAudio",title:"Нужен звук с камер?",hint:"С go2rtc появится звук, а видео будет меньше задерживаться.",options:[{value:"yes",label:"Да"},{value:"no",label:"Нет"}],visible:()=>!0},{id:"wantTalk",title:"Хотите разговаривать с гостем?",hint:"На экране звонка можно видеть и слышать гостя, ответить ему и открыть дверь.",options:[{value:"yes",label:"Да"},{value:"no",label:"Нет"}],visible:()=>!0},{id:"hasHTTPS",title:"Home Assistant открывается по https://?",hint:"Посмотрите на начало адреса. Для микрофона нужен https:// или localhost.",options:[{value:"yes",label:"Да"},{value:"no",label:"Нет"},{value:"dontknow",label:"Не знаю"}],visible:e=>e.wantTalk==="yes"},{id:"wantRtsp",title:"Нужно смотреть камеры в других программах?",hint:"Например, в видеорегистраторе или медиаплеере через RTSP.",options:[{value:"yes",label:"Да"},{value:"no",label:"Нет"}],visible:()=>!0}];function x(e){return q.filter(t=>t.visible(e))}function Et(e){return x({...e,wantTalk:e.wantTalk??"yes"})}function $(e){return x(e).every(t=>e[t.id]!==void 0)}function kt(e){const t=[],a=[],n=[],o=[];return e.hasHA==="no"&&t.push({title:"Установите Home Assistant",detail:"Подойдёт мини-ПК, Raspberry Pi или виртуальная машина. После установки вернитесь сюда — остальные шаги останутся теми же.",link:{href:N.haInstallDocs,label:"Официальная инструкция"}}),t.push({title:"Установите интеграцию из Marketplace",detail:"Marketplace — каталог дополнений внутри Home Assistant: Настройки → Marketplace, раздел виден администратору. Кнопка откроет в нём страницу интеграции. Установите её — перезапуск не нужен, сразу откроется настройка.",link:{href:N.marketplaceDeepLink,label:"Открыть в Marketplace"}}),t.push({title:"Войдите в аккаунт Дом.ру или Электронного города",detail:"В открывшейся настройке введите номер телефона или договора. Затем выберите договор и введите код из СМС. Если у вас задан пароль, вместо выбора договора и СМС понадобится он. Если окно закрылось, кнопка ниже откроет его снова. Логин и код вводятся только внутри вашего Home Assistant — сайт их не видит.",link:{href:N.configFlowDeepLink,label:"Открыть настройку"}}),e.wantAudio==="yes"||e.wantRtsp==="yes"?t.push({title:"Включите go2rtc",detail:"В Home Assistant 2024.11 и новее go2rtc уже встроен. В настройках интеграции выберите передачу потока через go2rtc. У камер появится звук, а видео будет меньше задерживаться.",link:{href:N.go2rtc,label:"Про go2rtc"}}):o.push("go2rtc — можно добавить позже, когда захочется звук с камер."),e.wantTalk==="yes"?(e.hasHTTPS!=="yes"&&t.push({title:"Настройте HTTPS-доступ",detail:e.hasHTTPS==="dontknow"?"Посмотрите на адрес Home Assistant: если он начинается с https://, всё готово. Если нет, подключите Home Assistant Cloud (Nabu Casa) или настройте свой прокси с сертификатом.":"Микрофону нужен защищённый адрес. Подойдёт Home Assistant Cloud (Nabu Casa) или свой прокси с сертификатом."}),t.push({title:"Добавьте экран звонка",detail:"Подключите файл карточки к панели Home Assistant и добавьте готовые сценарии из инструкции. Тогда уведомление будет открывать экран с видео, ответом, микрофоном и кнопкой двери.",link:{href:N.callScreenDocs,label:"Пошаговая инструкция"}}),a.push("Ответ на вызов и разговор с гостем из Home Assistant")):o.push("Экран звонка и микрофон можно настроить позже."),e.wantRtsp==="yes"&&(t.push({title:"Включите RTSP для камер",detail:"В настройках интеграции включите «Публиковать включённые камеры для внешнего RTSP». Адреса появятся в сущности «Опубликованные RTSP-потоки». Доступ из сети, firewall и VPN — зона вашей ответственности.",optional:!0}),a.push("Стабильные RTSP-адреса для NVR и медиаплееров")),t.push({title:"Настройте первый сценарий",detail:"Начните с уведомления о звонке с кадром камеры. Готовый код есть в разделе «Готовые сценарии» на этой странице.",link:{href:"#automations",label:"К готовым сценариям"}}),a.unshift("Видео домофона и камер в Home Assistant","Открытие двери из интерфейса и автоматизаций","Событие звонка в реальном времени","История принятых и пропущенных вызовов","Баланс и режим «Не беспокоить»"),e.wantAudio==="yes"&&a.push("Звук с камер через go2rtc"),n.push("Дом.ру и Электронный город работают одинаково — выбирать оператора не нужно. В один Home Assistant можно добавить несколько аккаунтов и договоров.","Обновления приходят через Marketplace и применяются после перезапуска Home Assistant. Перенастраивать интеграцию не нужно."),{steps:t,unlocks:a,notes:n,skipped:o}}function Mt(){const e=document.getElementById("wiz-questions"),t=document.getElementById("wiz-plan");if(!e||!t)return;e.classList.add("quiz"),e.setAttribute("aria-live","polite"),t.setAttribute("aria-live","polite");const a={};let n=0;const o=(y,f)=>{const h=document.createElement("button");return h.type="button",h.className="back",h.textContent=y,h.addEventListener("click",f),h},c=(y=!1)=>{const f=x(a),h=n>=f.length&&$(a);if(e.hidden=h,t.hidden=!h,e.replaceChildren(),t.replaceChildren(),h){g(),y&&t.querySelector("h3")?.focus();return}n=Math.min(n,f.length-1);const s=f[n];if(!s)return;const u=document.createElement("div");u.className="quiz-top";const _=Et(a),v=document.createElement("span");v.textContent=`Вопрос ${n+1} из ${_.length}`;const i=document.createElement("div");i.className="dots",i.setAttribute("aria-hidden","true"),_.forEach((m,r)=>{const R=document.createElement("i");R.classList.toggle("on",r<=n),i.appendChild(R)}),u.append(v,i);const d=document.createElement("h3");d.className="quiz-q",d.id="wizard-question",d.tabIndex=-1,d.textContent=s.title;const p=document.createElement("div");p.className="quiz-b",p.setAttribute("role","group"),p.setAttribute("aria-labelledby",d.id);for(const m of s.options){const r=document.createElement("button");r.type="button",m.value==="yes"&&(r.className="yes"),r.textContent=m.label,r.setAttribute("aria-pressed",String(a[s.id]===m.value)),r.addEventListener("click",()=>{a[s.id]=m.value;const R=new Set(x(a).map(O=>O.id));for(const O of q)R.has(O.id)||delete a[O.id];n+=1,n>=x(a).length&&$(a),c(!0)}),p.appendChild(r)}if(e.append(u,d),s.hint){const m=document.createElement("p");m.className="quiz-hint",m.textContent=s.hint,e.appendChild(m)}e.appendChild(p),n>0&&e.appendChild(o("← Назад",()=>{n-=1,c(!0)})),y&&d.focus()},g=()=>{const y=kt(a),f=document.createElement("h3");f.textContent="Что сделать",f.tabIndex=-1;const h=document.createElement("ol");h.className="plan-steps";for(const v of y.steps){const i=document.createElement("li"),d=document.createElement("div"),p=document.createElement("b");p.textContent=v.title;const m=document.createElement("p");if(m.textContent=v.detail,d.append(p,m),v.optional){const r=document.createElement("span");r.className="opt",r.textContent=" · по желанию",p.appendChild(r)}if(v.link){const r=document.createElement("a");r.href=v.link.href,r.textContent=`${v.link.label} →`,v.link.href.startsWith("http")&&(r.rel="noopener"),d.appendChild(r)}i.appendChild(d),h.appendChild(i)}t.append(f,h);const s=document.createElement("details");s.className="plan-extra row";const u=document.createElement("summary");u.textContent="Что станет доступно и что можно пропустить";const _=document.createElement("div");_.className="body";for(const[v,i]of[["Станет доступно",y.unlocks],["Можно пропустить",y.skipped],["Ещё полезно знать",y.notes]]){if(!i.length)continue;const d=document.createElement("h4");d.textContent=v;const p=document.createElement("ul");for(const m of i){const r=document.createElement("li");r.textContent=m,p.appendChild(r)}_.append(d,p)}s.append(u,_),t.append(s,o("← Назад",()=>{n=x(a).length-1,c(!0)}),o("Пройти заново",()=>{for(const v of q)delete a[v.id];n=0,c(!0)}))};c()}const z={intercom:"Домофон",camera:"Камера",lock:"Калитка"},Ot={intercom:["video","doorbell-event","open-door","history","audio","talk","rtsp"],camera:["video","audio","rtsp","motion-history"],lock:["open-door"]},nt={video:{label:"Видео",devices:["intercom","camera"]},audio:{label:"Звук",devices:["intercom","camera"]},"doorbell-event":{label:"Уведомление о звонке",devices:["intercom"]},talk:{label:"Разговор с гостем",devices:["intercom"]},"open-door":{label:"Открытие двери",devices:["intercom","lock"]},history:{label:"История звонков",devices:["intercom"]},rtsp:{label:"Камеры в других программах",devices:["intercom","camera"]},"motion-history":{label:"История движения камеры",devices:["camera"]}},F=N.minHomeAssistant;function Rt(e,t){const a=nt[e],n={feature:e,label:a.label};if(!a.devices.includes(t))return{...n,verdict:"unsupported",note:{"doorbell-event":"События звонка приходят от домофона, а не от камеры.",talk:"Разговор возможен только с домофоном.","open-door":"Открывать можно домофоны и замки; у камер нет замка.",history:"История вызовов ведётся по домофону.",video:"У замка нет видеопотока.",audio:"У замка нет аудиопотока.",rtsp:"RTSP публикуется для камер и домофонов.","motion-history":"История движения доступна для камер."}[e]};switch(e){case"video":return{...n,verdict:"ok",note:"Снимки и прямое видео работают сразу. Ссылка оператора живёт около 30 минут. Для долгого просмотра подключите go2rtc."};case"audio":return{...n,verdict:"ok-go2rtc",note:"Подключите поток через go2rtc — появится звук, видео будет меньше задерживаться. В Home Assistant 2024.11 и новее go2rtc уже встроен."};case"doorbell-event":return{...n,verdict:"ok",note:"Звонок приходит через FCM, как в приложении оператора. Проверять сервер по таймеру не нужно."};case"talk":return{...n,verdict:"needs-https",note:"Ответить и услышать гостя можно сразу. Чтобы гость услышал вас, откройте Home Assistant по https:// и разрешите микрофон. Эта функция требует дополнительной настройки."};case"open-door":return{...n,verdict:"ok",note:"Дверь можно открыть из карточки, уведомления или сценария. В Home Assistant за это отвечает lock."};case"history":return{...n,verdict:"ok",note:"Принятые и пропущенные звонки сохраняются в истории. Есть готовая карточка с фильтрами."};case"rtsp":return{...n,verdict:"ok-go2rtc",note:"Включите публикацию камер в настройках — у них появятся постоянные RTSP-адреса для плеера или видеорегистратора. По умолчанию она выключена. Доступ к сети и её защиту настраиваете вы."};case"motion-history":return{...n,verdict:"experimental",note:"Включается отдельно и по умолчанию скрыта. После включения Home Assistant регулярно проверяет историю выбранной камеры. У камер соседних подъездов этой функции нет."}}}function Ct(e){if(e.haVersion==="old")return{blocked:!0,summary:`Нужен Home Assistant ${F} или новее. Обновите Home Assistant — остальное совместимо.`,items:[]};const a=(e.features.length?e.features:Object.keys(nt)).map(g=>Rt(g,e.device)),n=a.filter(g=>g.verdict!=="unsupported").length,o=e.haVersion==="unknown"?` Версию Home Assistant проверьте в «Настройки → Система» (нужна ${F}+).`:"";return{blocked:!1,summary:n===0?`У этого устройства нет выбранных функций. Проверьте тип устройства. Если это ошибка, напишите на GitHub.${o}`:`Работает с Дом.ру и Электронным городом: у них одно API, выбирать оператора не нужно.${o}`,items:a}}const wt={ok:"","ok-go2rtc":"через go2rtc","needs-https":"по https://",experimental:"включить в настройках",unsupported:"",unknown:"пока не знаем"},P={ready:{title:"Работает сразу",verdicts:["ok"]},setup:{title:"Нужна настройка",verdicts:["ok-go2rtc","needs-https","experimental","unknown"]}};function At(e){return Object.keys(P).map(t=>({group:t,title:P[t].title,items:e.filter(a=>P[t].verdicts.includes(a.verdict))})).filter(t=>t.items.length>0)}const Nt={intercom:"intercom",camera:"cctv",lock:"gate"},Tt={video:["video","var(--accent)"],"doorbell-event":["bell","var(--warn)"],"open-door":["key","var(--success)"],history:["book","var(--ink-2)"],audio:["volume","var(--accent)"],talk:["mic","var(--success)"],rtsp:["grid","var(--ink-2)"],"motion-history":["image","var(--ink-2)"]},xt={ready:"zap",setup:"sliders"};function It(){const e=document.getElementById("compat-form"),t=document.getElementById("compat-result");if(!e||!t)return;let a="intercom";const n=document.createElement("div");n.className="devs",n.setAttribute("role","group"),n.setAttribute("aria-label","Ваше устройство");const o=new Map;for(const s of Object.keys(z)){const u=document.createElement("button");u.type="button",u.className="dev",u.innerHTML=`<span class="ic lg">${S(Nt[s])}</span>`,u.append(z[s]),u.addEventListener("click",()=>{a=s,h()}),o.set(s,u),n.appendChild(u)}e.appendChild(n);const c=document.createElement("details");c.className="compat-options";const g=document.createElement("summary");g.textContent="Проверить версию Home Assistant";const y=document.createElement("label");y.textContent="Версия Home Assistant ";const f=document.createElement("select");f.name="c-ha";for(const[s,u]of[["ok",`${N.minHomeAssistant} или новее`],["old","Старее"],["unknown","Не знаю"]]){const _=document.createElement("option");_.value=s,_.textContent=u??"",f.appendChild(_)}y.appendChild(f),c.append(g,y),e.appendChild(c),t.setAttribute("aria-live","polite");const h=()=>{o.forEach((_,v)=>{const i=v===a;_.classList.toggle("on",i),_.setAttribute("aria-pressed",String(i))});const s=Ct({device:a,haVersion:f.value,features:Ot[a]});t.replaceChildren();const u=document.createElement("p");u.className="compat-summary",u.textContent=s.summary,(s.blocked||f.value==="unknown")&&t.appendChild(u);for(const _ of At(s.items)){const v=document.createElement("div");v.className=`v-group v-group-${_.group}`;const i=document.createElement("h3");i.className="v-group-title",i.innerHTML=S(xt[_.group]),i.append(_.title);const d=document.createElement("div");d.className="verdicts";for(const p of _.items){const m=document.createElement("details");m.className=`v v-${p.verdict}`;const r=document.createElement("summary");r.className="v-head";const[R,O]=Tt[p.feature],C=document.createElement("span");C.className="ic v-ic",C.style.setProperty("--c",O),C.innerHTML=S(R);const b=document.createElement("span");b.className="v-label",b.textContent=p.label,r.append(C,b);const k=wt[p.verdict];if(k){const E=document.createElement("span");E.className="verdict",E.textContent=k,r.appendChild(E)}const M=document.createElement("p");M.className="note",M.textContent=p.note,m.append(r,M),d.appendChild(m)}v.append(i,d),t.appendChild(v)}};f.addEventListener("change",h),h()}const St="modulepreload",Yt=function(e,t){return new URL(e,t).href},j={},Ut=function(t,a,n){let o=Promise.resolve();if(a&&a.length>0){let g=function(s){return Promise.all(s.map(u=>Promise.resolve(u).then(_=>({status:"fulfilled",value:_}),_=>({status:"rejected",reason:_}))))};const y=document.getElementsByTagName("link"),f=document.querySelector("meta[property=csp-nonce]"),h=f?.nonce||f?.getAttribute("nonce");o=g(a.map(s=>{if(s=Yt(s,n),s in j)return;j[s]=!0;const u=s.endsWith(".css"),_=u?'[rel="stylesheet"]':"";if(!!n)for(let d=y.length-1;d>=0;d--){const p=y[d];if(p.href===s&&(!u||p.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${s}"]${_}`))return;const i=document.createElement("link");if(i.rel=u?"stylesheet":St,u||(i.as="script"),i.crossOrigin="",i.href=s,h&&i.setAttribute("nonce",h),document.head.appendChild(i),u)return new Promise((d,p)=>{i.addEventListener("load",d),i.addEventListener("error",()=>p(new Error(`Unable to preload CSS for ${s}`)))})}))}function c(g){const y=new Event("vite:preloadError",{cancelable:!0});if(y.payload=g,window.dispatchEvent(y),!y.defaultPrevented)throw g}return o.then(g=>{for(const y of g||[])y.status==="rejected"&&c(y.reason);return t().catch(c)})},Ht="./assets/guest.jpg";let G=!1;function Lt(){if(G)return;G=!0;const e=navigator.permissions,t=e?.query?.bind(e);e&&t&&(e.query=async o=>o?.name==="microphone"?{state:"granted",onchange:null,addEventListener(){},removeEventListener(){}}:t(o));class a extends HTMLElement{connectedCallback(){if(this.shadowRoot)return;const c=this.attachShadow({mode:"open"});c.innerHTML="<style>:host{display:block}</style><slot></slot>"}}customElements.get("ha-card")||customElements.define("ha-card",a);class n extends HTMLElement{connectedCallback(){if(this.shadowRoot)return;const c=this.attachShadow({mode:"open"});c.innerHTML=`<style>:host{display:block;width:100%;height:100%}img{width:100%;height:100%;object-fit:cover;display:block}</style><img src="${Ht}" alt="" />`}}customElements.get("ha-camera-stream")||customElements.define("ha-camera-stream",n)}async function Pt(){Lt(),await Ut(()=>import("./eg-intercom-call-card-rTByBpdy.js"),[],import.meta.url)}class U{root;opts;card=null;phase;lockState="locked";startedAt="";destroyed=!1;constructor(t,a={}){if(this.root=t,this.phase=a.phase??"idle",this.phase==="active"){const n=a.talkSec??0;this.startedAt=new Date(Date.now()-n*1e3).toISOString()}this.opts={layout:a.layout??"full",lang:a.lang??"ru",name:a.name??"Подъезд 2",address:a.address??"ул. Примерная, 1",onAction:a.onAction}}async mount(){await Pt(),!this.destroyed&&this.createCard()}createCard(){this.root.textContent="";const t=document.createElement("eg-intercom-call-card");t.setConfig({camera:"camera.intercom_call",layout:this.opts.layout,open_action:"slide",mic_autostart:!1,doorbells:[{call_state:"sensor.intercom_call_state",doorbell_camera:"camera.doorbell",lock:"lock.intercom",name:this.opts.name,address:this.opts.address}]});try{t._scheduleErrDismiss=()=>{},t._toggleMic=()=>{t._micActive=!t._micActive,t.requestUpdate?.()},t._mic.queryPermission=async()=>"granted"}catch{}this.card=t,this.quiet(),t.hass=this.buildHass(),this.root.appendChild(t),this.quietAfterRender()}setPhase(t,a={}){if(this.phase=t,t==="active"){const o=a.talkSec??0;this.startedAt=new Date(Date.now()-o*1e3).toISOString()}this.lockState=a.doorOpen?"unlocked":"locked";const n=this.card;if(t!=="ended"&&n?._endedEntity&&n._clearEnded?.(),this.pushHass(),n){const o=a.doorOpen?"opened":"idle";Promise.resolve(n.updateComplete).then(()=>{this.phase==="ended"&&n._endedHide&&(clearTimeout(n._endedHide),n._endedHide=void 0),n._openStatus=o,t==="ringing"&&(n._ringingSince=Date.now()-9e3),n.requestUpdate?.()}).catch(()=>{})}this.quietAfterRender()}getPhase(){return this.phase}rendered(){return Promise.resolve(this.card?.updateComplete).then(()=>{},()=>{})}setLang(t){this.opts.lang=t,this.opts.name=t==="en"?"Entrance 2":"Подъезд 2",this.opts.address=t==="en"?"1 Example St":"ул. Примерная, 1",this.createCard(),this.setPhase(this.phase)}setLayout(t){this.opts.layout=t,this.createCard(),this.setPhase(this.phase)}getLayout(){return this.opts.layout}destroy(){this.destroyed=!0,this.root.textContent="",this.card=null}buildHass(){const t=this.phase==="error"?"unavailable":"streaming";return{states:{"sensor.intercom_call_state":{state:this.phase,attributes:{intercom_name:this.opts.name,started_at:this.startedAt}},"camera.intercom_call":{state:t,attributes:{}},"camera.doorbell":{state:t,attributes:{}},"lock.intercom":{state:this.lockState,attributes:{}}},locale:{language:this.opts.lang},language:this.opts.lang,connection:{},callService:async(n,o)=>{this.opts.onAction?.({domain:n,service:o})}}}pushHass(){this.card&&(this.card.hass=this.buildHass())}quiet(){const t=this.card;if(t)try{t._audioBlocked=!1,t._micPerm="granted",t._micActive=!0}catch{}}quietAfterRender(){const t=this.card;t&&(this.quiet(),Promise.resolve(t.updateComplete).then(()=>{this.quiet(),t.requestUpdate?.()}).catch(()=>{}))}}async function qt(){const e=document.getElementById("hero-stage");if(!e)return;const t=matchMedia("(max-width: 720px)");let a;const n=async()=>{if(a?.destroy(),a=void 0,t.matches)return;const o=new U(e,{layout:"full",phase:"active",talkSec:24});a=o,await o.mount()};t.addEventListener("change",()=>void n().catch(()=>{})),await n()}const Bt="(max-width: 720px)",Dt=3,ot=31,Vt=ot;function B(e){const t=e.phase??"idle",a=e.open==="true";return{phase:t,doorOpen:a,talkSec:t==="active"?a?ot:Dt:0,push:e.push==="true"}}const $t=new Set(["ringing","connecting","active","ended"]);function zt(e,t){const a={phase:t.phase,doorOpen:t.doorOpen,talkSec:t.talkSec};return t.phase!=="ended"||$t.has(e)?[a]:[{phase:"active",doorOpen:!1,talkSec:Vt},a]}async function H(e,t,a=()=>!1){for(const[n,o]of zt(e.getPhase(),t).entries()){if(n>0&&(await e.rendered(),a()))return;e.setPhase(o.phase,{doorOpen:o.doorOpen,talkSec:o.talkSec})}}function Ft(e){return{mountStage:!e.mobile&&!0,trackScroll:!e.mobile}}async function jt(){const e=document.getElementById("sc-stage"),t=document.querySelector(".desktop-story"),a=[...document.querySelectorAll("#sc-steps .sc-step")];if(!e||!t||!a.length)return;const n=document.getElementById("sc-shell"),o=document.getElementById("sc-push"),c=matchMedia(Bt);let g,y=!1,f,h=0,s=!1,u=0;const _=m=>{if(!g||m===f)return;f=m,a.forEach(E=>E.classList.toggle("current",E===m));const r=B(m.dataset),R=++h,O=()=>R!==h,C=g,b=()=>{if(s=r.push,n?.classList.toggle("push-on",r.push),!o)return;if(r.push||o.hidden||!o.animate||rt()){o.hidden=!r.push;return}const E=o.animate({opacity:[1,0],transform:["none","translateY(-12px)"]},{duration:240,easing:"ease-in",fill:"forwards"}),w=()=>{E.cancel(),O()||(o.hidden=!0)};E.onfinish=w,setTimeout(w,320)},k=a.indexOf(m),M=t.querySelector(".wrap");if(M){const E=m.getBoundingClientRect().top-M.getBoundingClientRect().top;M.style.setProperty("--signal",`${Math.round(E+52)}px`)}if(a.forEach((E,w)=>E.classList.toggle("passed",w<k)),C.getPhase()==="idle"==(r.phase==="idle")){b(),H(C,r,O);return}(async()=>{if(await H(C,r,O),await C.rendered(),O())return;const E=s;b(),!E&&!r.push&&Q(e)})()},v=()=>{if(!y||c.matches)return;const m=innerHeight/2,r=a.reduce((R,O)=>{const C=b=>{const k=b.getBoundingClientRect();return Math.abs((k.top+k.bottom)/2-m)};return C(R)<C(O)?R:O});_(r)};let i=!1;const d=()=>{i||(i=!0,requestAnimationFrame(()=>{i=!1,v()}))},p=async()=>{const m=++u;y=!1,++h,window.removeEventListener("scroll",d),g?.destroy(),g=void 0,f=void 0;const r=Ft({mobile:c.matches});if(!r.mountStage)return;const R=new U(e,{phase:"idle"});g=R,await R.mount(),m===u&&(y=!0,r.trackScroll&&window.addEventListener("scroll",d,{passive:!0}),v())};c.addEventListener("change",()=>T("scenario layout",p)),await p()}const Gt=["ringing","active","door","ended"],Zt={ringing:["Гость звонит в домофон","Через секунду на телефоне и панели появляется видео с камеры домофона.","event: ring"],active:["Вы отвечаете","Нажмите «Принять» — и говорите с гостем, как по видеосвязи.","elektronny_gorod.answer"],door:["Открываете дверь","Сдвиньте ключ вправо. Отвечать не обязательно — например, если пришёл курьер.","lock.unlock"],ended:["Звонок закончился","Он сохранился в истории звонков. Если вы настроили сценарии, они уже сработали.","event: ended"]},Y={phone:390,tablet:820,panel:1280};function Z(e,t){return t>0?Math.min(1,t/Y[e]):1}function W(e){return["type: custom:eg-intercom-call-card",...e==="compact"?["layout: compact"]:[],"camera: camera.YOUR_INTERCOM_intercom_call","doorbells:","  - call_state: sensor.YOUR_INTERCOM_call_state","    doorbell_camera: camera.YOUR_INTERCOM","    lock: lock.YOUR_INTERCOM","    name: Подъезд"].join(`
`)}async function Wt(){const e=document.getElementById("pg-stage"),t=document.getElementById("pg-frame"),a=document.getElementById("pg-reserve"),n=document.querySelector(".pg-stage-zone"),o=document.getElementById("pg-status"),c=document.getElementById("pg-story"),g=document.getElementById("pg-controls"),y=document.getElementById("pg-yaml-code"),f=document.getElementById("pg-yaml-copy");if(!e||!t||!a||!n||!o||!c||!g||!y||!f)return;let h="full",s="phone";const u=matchMedia("(max-width: 720px)"),_=()=>{if(u.matches){t.style.width="",t.style.zoom="";return}t.style.width=`${Y[s]}px`,t.style.zoom=String(Z(s,a.clientWidth))};let v="ringing",i=0,d;const p=()=>{const[b,k,M]=Zt[v];c.replaceChildren();const E=document.createElement("h3");E.textContent=b;const w=document.createElement("p");w.textContent=k;const I=document.createElement("div");I.className="mono",I.textContent=M,c.append(E,w,I),o.textContent=M,g.querySelectorAll('input[name="pg-phase"]').forEach(A=>{A.checked=A.value===v}),g.querySelector('input[name="pg-phase"]')?.closest(".seg")?.dispatchEvent(new Event("segment-sync")),y.textContent=W(h)},m=async b=>{clearTimeout(d),v=b;const k=++i;p(),await H(r,B({phase:b==="door"?"active":b,open:String(b==="door")}),()=>k!==i)},r=new U(e,{layout:h,phase:"ringing",onAction:({domain:b,service:k})=>{clearTimeout(d),++i,k==="answer"?(r.setPhase("connecting"),d=window.setTimeout(()=>void m("active"),1100)):k==="hangup"?m("ended"):b==="lock"&&k==="unlock"&&m("door")}});f.innerHTML=J+X+"<span>Скопировать</span>",tt(f,()=>W(h)),ct(g),p();try{await r.mount()}catch{const b=document.createElement("img"),k=document.documentElement.dataset.theme==="light";b.src=`./assets/wall-panel${k?"-light":""}.jpg`,b.alt="Карточка звонка: живой пример не загрузился",e.replaceChildren(b),o.textContent="Не удалось загрузить пример — показан снимок карточки";return}await m("ringing");let R=0,O=0;const C=async()=>{const b=a.clientWidth;if(!b||b===R)return;R=b;const k=++O,M=document.createElement("div");M.className="stage",M.inert=!0,M.setAttribute("aria-hidden","true"),M.style.cssText="position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none",document.body.append(M);const E=new U(M,{phase:"ringing"});let w=0;try{await E.mount();const I=u.matches?[{w:b,zoom:1}]:Object.keys(Y).map(A=>({w:Y[A],zoom:Z(A,b)}));for(const{w:A,zoom:it}of I){M.style.width=`${A}px`,M.style.zoom=String(it);for(const st of["full","compact"]){E.setLayout(st);for(const L of Gt){if(k!==O)return;await H(E,B({phase:L==="door"?"active":L,open:String(L==="door")})),await E.rendered(),w=Math.max(w,M.getBoundingClientRect().height)}E.setPhase("connecting"),await E.rendered(),w=Math.max(w,M.getBoundingClientRect().height)}}k===O&&(a.style.minHeight=`${Math.ceil(w)}px`)}finally{E.destroy(),M.remove()}};g.addEventListener("change",b=>{const k=b.target;if(k.name==="pg-phase")m(k.value);else if(k.name==="pg-device")s=k.value,t.dataset.device=s,_(),Q(t);else if(k.name==="pg-layout"){h=k.value==="compact"?"compact":"full";const M=v,E=r.getPhase()==="connecting";M==="ended"&&r.setPhase("active"),r.setLayout(h);const w=++i;if(p(),E)return;r.rendered().then(()=>{if(w===i)return m(M)})}}),new ResizeObserver(()=>{_(),C()}).observe(a),u.addEventListener("change",_),await document.fonts.ready,await C()}lt();T("automations",yt);T("wizard",Mt);T("compat",It);queueMicrotask(()=>{T("hero",qt),T("scenario",jt),T("playground",Wt)});

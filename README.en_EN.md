[English](/README.en_EN.md) | [Русский](/README.md)

# Dom.ru and Elektronny Gorod Intercom for Home Assistant

A free, open-source integration that brings **intercoms, cameras and locks** from Dom.ru (ER-Telecom, the Umnyy Dom.ru app) and Elektronny Gorod (Novotelecom, the My Home app) into Home Assistant. When a guest rings the doorbell you instantly see the video, hear the audio, talk back and open the door with a single tap, even when you're away from home. Installs in a couple of clicks from the Home Assistant Marketplace; there is no need to pick the operator.

<p>
  <a href="https://www.home-assistant.io/integrations/marketplace/"><img src="https://img.shields.io/badge/Marketplace-Home%20Assistant-41BDF5" alt="Home Assistant Marketplace"/></a>
  <img src="https://img.shields.io/github/v/release/gentslava/domru-elektronny-gorod?label=release&color=blue" alt="Release"/>
  <img src="https://img.shields.io/badge/Home%20Assistant-2026.12%2B-blue?logo=home-assistant" alt="Home Assistant"/>
  <img src="https://img.shields.io/github/license/gentslava/domru-elektronny-gorod?color=green" alt="License"/>
  <img src="https://img.shields.io/badge/Custom%20Integration-orange" alt="Custom Integration"/>
  <img src="https://img.shields.io/badge/Elektronny%20Gorod-API-green" alt="Elektronny Gorod API"/>
  <img src="https://img.shields.io/badge/Dom.ru-API-red" alt="Dom.ru API"/>
  <img src="https://img.shields.io/badge/Intercoms,%20Cameras,%20Locks,%20Doorbell-lightgrey" alt="Devices"/>
  <img src="https://img.shields.io/badge/English-yes-blue" alt="English language"/>
  <a href="https://boosty.to/gentslava"><img src="https://img.shields.io/badge/Boosty-Support-FF6F31" alt="Support on Boosty"/></a>
  <a href="https://yoomoney.ru/to/410011558436973"><img src="https://img.shields.io/badge/YooMoney-Support-8B3FFD" alt="Support via YooMoney"/></a>
</p>

<table>
  <tr>
    <td align="center">
      <a href="https://2090000.ru/domofony/"><img src="https://raw.githubusercontent.com/gentslava/domru-elektronny-gorod/master/docs/assets/logos/elektronny-gorod.png" alt="Elektronny Gorod (Novotelecom) logo" height="120"/></a>
    </td>
    <td align="center">
      <a href="https://play.google.com/store/apps/details?id=ru.inetra.intercom"><img src="https://play-lh.googleusercontent.com/eCp35NcuGq1V0igXhGrPE6tprf7wGg00dY6TuVvRrqRSiEMTS6yQePuWxEIx3G0EMJ0l=w240-h480-rw" alt="My Home app logo" height="120"/></a>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://dom.ru/domofon"><img src="https://raw.githubusercontent.com/gentslava/domru-elektronny-gorod/master/docs/assets/logos/domru.png" alt="Dom.ru logo" height="120"/></a>
    </td>
    <td align="center">
      <a href="https://play.google.com/store/apps/details?id=com.ertelecom.smarthome"><img src="https://play-lh.googleusercontent.com/dN4M3FlqpX9a_HacE8jx4QQpnYH8u869U6_SaTaCSY-oZFeI17Zw4ZNlpWxRbe4DxSM=w240-h480-rw" alt="Umnyy Dom.ru app logo" height="120"/></a>
    </td>
  </tr>
</table>

The integration mirrors the APIs of the official My Home and Umnyy Dom.ru apps: watch cameras with sound, answer and end calls, browse answered and missed call history and build any Home Assistant automation on top. A live demo and a step-by-step install wizard are on the [project website](https://gentslava.github.io/domru-elektronny-gorod/) (in Russian).

## Contents

- [Installation](#installation)
- [Configuration](#configuration)
- [Removal](#removal)
- [What's new in 5.0.0](#whats-new-in-500)
- [What was in 4.1.0](#what-was-in-410)
- [Highlights of the 4.0 line](#highlights-of-the-40-line)
- [Features](#features)
- [Camera connection via go2rtc](#camera-connection-via-go2rtc)
- [🔔 Doorbell call event (FCM push)](#-doorbell-call-event-fcm-push)
- [📞 Call screen and two-way audio](#-call-screen-card)
- [🕘 Event history](#-event-history)
- [🎞 Camera archive in the media browser](#-camera-archive-in-the-media-browser)
- [👤 Home invitation](#-home-invitation)
- [🚪 Temporary access by link](#-temporary-access-by-link)
- [Automation example: balance](#automation-example-balance)
- [Issues and Contributions](#issues-and-contributions)
- [License](#license)

## What's new in 5.0.0

> ⚠️ **Major release.** It requires Home Assistant **2026.12.0** or newer, and some automations need a fix: the `answer` and `hangup` actions, `lock.unlock` and `lock.lock`, do-not-disturb switches, lock and balance attributes. The full list is in [`docs/releases/5.0.0.md`](docs/releases/5.0.0.md) (in Russian).

- **New name:** the integration is now called "Dom.ru and Elektronny Gorod". Devices, entities, automations and the `elektronny_gorod.*` actions stay the same.
- **Access for family and guests:** a home invitation and a temporary link to selected doors for 1–24 hours, right from Home Assistant.
- **Neighbouring entrance cameras:** the same ones as in the app's "Neighbouring entrances" section, as separate devices under the address.
- **The call stops on the panel:** opening the door or "Decline" stops the call on the panel itself, not only in Home Assistant — both before answering and during a conversation.
- **Cameras without waiting:** the last frame shows immediately, the integration loads noticeably faster, and new cameras appear without a reload.
- **Honest errors:** the lock, answering a call and do-not-disturb report failures, and a token revoked by the operator leads to a re-authentication prompt instead of removing the integration.
- **SMS sign-in like the app:** the form names the reason for a refusal — wrong code, rate limit, maintenance, operator refusal, no connection.

To upgrade: first update Home Assistant to 2026.12.0 or newer, then the integration through the Marketplace, and restart. Re-authentication is not required. All changes, breaking changes and what was verified are in [`docs/releases/5.0.0.md`](docs/releases/5.0.0.md).

## What was in 4.1.0

- **Camera archive in the media browser:** a new "Elektronny Gorod" source under Media — account → address → camera → day → motion events.
- **Playback right in the browser:** a clip opens on click, and seeking works.
- **Depth follows the operator's retention:** 14 days for intercoms, 7 days for other cameras. A request outside that window gives a clear message instead of a generic camera failure.
- **Hidden cameras stay hidden:** cameras switched off via "Visible on dashboard" never appear in the archive, neither in the tree nor on playback.
- **The operator's signed link never leaves the server:** Home Assistant fetches the file itself and serves it over its own short-lived link, so the signed URL reaches neither the browser nor the log.

Details and slice limitations are in [`docs/releases/4.1.0.md`](docs/releases/4.1.0.md); the 4.0.1 fixes are in [`docs/releases/4.0.1.md`](docs/releases/4.0.1.md).

## Highlights of the 4.0 line

- **Calls without polling:** incoming calls arrive through FCM and are immediately available to Home Assistant automations.
- **Answer and talk:** SIP answer/hangup, guest video and audio, browser microphone uplink, and `elektronny_gorod.answer` / `hangup` services.
- **Ready-to-use call screen:** `custom:eg-intercom-call-card` combines video, answer controls, microphone, sound and protected door opening across phones, desktops and wall panels.
- **Event history:** `custom:eg-event-history-card` displays answered and missed calls, groups them by date/device and merges multiple places or accounts.
- **Automation events:** new answered/missed calls are exposed as HA `event` entities. Camera-motion history is a separate disabled-by-default entity; enabling it starts polling for that camera.
- **Stable external RTSP:** enabled cameras can be published through go2rtc for an NVR, media player or another local system. Publishing is off by default; hidden cameras require a separate option.
- **No reconfiguration:** existing Home Assistant entries do not need to be recreated.
- **Reliability:** FCM reconnect/watchdog, caller replacement, concurrent call-video access and SIP/go2rtc lifecycle handling were hardened.

The full overview of features introduced in 4.0.0, their limitations, and initial setup is available in [`docs/releases/4.0.0.md`](docs/releases/4.0.0.md).

## Installation

### Via the Marketplace

<a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=gentslava&repository=domru-elektronny-gorod&category=integration" target="_blank"><img src="https://my.home-assistant.io/badges/hacs_repository.svg" alt="Open your Home Assistant instance and open a repository inside the Marketplace." /></a>

Since Home Assistant 2026.11, HACS is built into Home Assistant as the **Marketplace**: go to **Settings → Marketplace**, search for "Дом.ру и Электронный город" (Dom.ru and Elektronny Gorod) and install it. The integration setup opens right away, no restart needed; updates still apply after a restart.

### Manually

Copy the `custom_components/elektronny_gorod` directory to your Home Assistant `config/custom_components` directory.

```bash
git clone https://github.com/gentslava/domru-elektronny-gorod.git
cp -r domru-elektronny-gorod/custom_components/elektronny_gorod YOUR_HASS_CONFIG_DIR/custom_components/
```

Restart Home Assistant.

### Before you start

A phone or contract number registered with the operator, and access to SMS on that number. If the operator has a password set for your account, the SMS step is skipped and the password is asked instead.

go2rtc is optional. Without it cameras work but have no audio; see [Camera connection via go2rtc](#camera-connection-via-go2rtc).

## Configuration
<a href="https://my.home-assistant.io/redirect/config_flow_start/?domain=elektronny_gorod" target="_blank"><img src="https://my.home-assistant.io/badges/config_flow_start.svg" alt="Open your Home Assistant instance and start setting up a new integration." /></a>

or manually:

1. Go to the Home Assistant UI.
2. Navigate to Configuration -> Integrations.
3. Click the "+" button to add a new integration.
4. Search for "Elektronny" (or "Дом.ру") and select «Дом.ру и Электронный город» — the list shows the Russian name in every UI language.
5. Follow the on-screen instructions to complete the integration setup.

### What the setup asks for

| Step | Field | What to enter |
|---|---|---|
| Sign in | Phone or contract number | The number registered with the operator |
| Sign in → Advanced | Access token | Optional. With a token on hand the SMS step is skipped — the field sits in a collapsed section |
| Contract | Contract | Picked from the ones found for the number; address and account number are shown |
| SMS code | Code | Four digits from the operator's message |
| Password | Password | Asked instead of SMS when the operator has a password set |
| go2rtc | — | A menu: configure go2rtc now, or skip and add it later |

The same account can be added more than once — one entry per contract.

### go2rtc parameters

Set during setup and changed later via "Configure" on the integration entry.

| Parameter | Default | What it does |
|---|---|---|
| Use go2rtc | off | Adds audio to camera streams. Without it video works, audio does not |
| go2rtc API URL | `http://127.0.0.1:1984` | Where the integration fetches streams from. Validated on save |
| go2rtc username | empty | Only if authentication is enabled on go2rtc |
| go2rtc password | empty | Only if authentication is enabled on go2rtc |
| Publish enabled cameras for external RTSP | off | Keeps streams up so they can be pulled from outside — Frigate, for example |
| Also publish hidden cameras | off | Works only together with the previous one. Entities disabled in Home Assistant are never published |

External publishing is opt-in and off by default: permanently running streams load both the operator and go2rtc.

## Removal

1. Configuration → Devices & Services → "Dom.ru and Elektronny Gorod".
2. On the entry, open the "⋮" menu → "Delete".

What happens on removal:

- entities, devices and their state history are removed along with the entry;
- the push token is unbound at the operator, so intercom calls stop reaching this Home Assistant;
- streams named `eg_<camera id>` **stay in the go2rtc configuration** — the integration does not delete them. If go2rtc is used for this integration only, those entries can be removed from `go2rtc.yaml` by hand.

To remove the integration itself rather than one account: open "Дом.ру и Электронный город" (Dom.ru and Elektronny Gorod) in the Marketplace and remove it, or delete the `custom_components/elektronny_gorod` directory for a manual install. Restart Home Assistant afterwards.

## Features

- Integration with Elektronny Gorod and Dom.ru services (works with My Home and Umnyy Dom.ru apps).
- View available contracts and add as much as you need.
- Request and enter an SMS code or password for authentication.
- Add available intercoms, cameras and locks.
- Get previews and streams from intercoms and cameras.
- **Neighbouring-entrance cameras** — the ones the app shows in its "Neighbouring entrances" («Соседние подъезды») section. Each is a separate device under the address device, with no lock and no doorbell. Only cameras whose video the app actually shows are added: if the operator asks you to subscribe to a plan or the camera is unavailable, there is no entity. A neighbour hidden in the app is hidden in Home Assistant too after the integration is reloaded or Home Assistant restarts.
- Manage the opening of locks in real time.
- **Real-time doorbell call events** (FCM push) — an `event` entity for notifications and automations (show the camera, open the door).
- **Two-way intercom audio** — answer/hang up, guest video and sound in one card, and talk through the browser microphone.
- **Answered and missed call history** — one entity per place plus a combined Lovelace card with filters and pagination.
- **Camera recordings archive in the media browser** — browse motion events by day and play clips with seeking (see [the section below](#-camera-archive-in-the-media-browser)).
- **Home invitation** — the `create_home_invite` action returns a link that makes a family member or a guest a user of the address (see [below](#-home-invitation)).
- **Temporary access by link** — `create_temporary_access` / `list_temporary_access` / `revoke_temporary_access`: one-off access to selected doors with a lifetime (see [below](#-temporary-access-by-link)).
- Account health: balance, days until blocking and blocked status.
- Do-not-disturb controls for intercom and management-company calls.

Entity types created: `camera` (regular and active-call video), `lock` (open the door), `event` (calls and history), `sensor` (balance, days-to-block and call state), `binary_sensor`, and `switch`.

> **go2rtc:** The integration can use an existing
> [go2rtc](https://github.com/AlexxIT/go2rtc) instance. If you do not have one,
> the easiest option is to install
> [WebRTC Camera](https://github.com/AlexxIT/WebRTC) through the Marketplace: the component
> downloads and runs go2rtc inside Home Assistant automatically.

## Camera connection via go2rtc

The integration supports [go2rtc](https://github.com/AlexxIT/go2rtc) for both Elektronny Gorod and Dom.ru cameras. It provides:

- Audio from camera streams.
- Faster and more stable video (low latency and fewer disconnects).
- Optionally publish ready-to-use streams at stable RTSP addresses for NVRs, media players and other local clients.

### How to connect

The integration needs access to a go2rtc instance with an HTTP API and RTSP port. You do not need to add the cameras to `go2rtc.yaml` manually: streams are created and refreshed automatically.

#### If go2rtc is already installed

You can use an existing go2rtc instance, such as an add-on, container or server on your local network:

1. Make sure Home Assistant can reach the go2rtc HTTP API (usually `http://HOST:1984`) and RTSP port `8554`.
2. Select **Configure go2rtc** while adding the integration and enter the API URL.
3. If go2rtc uses Basic Auth, enter its username and password in the same form.

For a separate container or server, use a hostname or local IP address that is reachable from Home Assistant. Use `127.0.0.1` only when go2rtc runs in the same environment as Home Assistant Core.

#### If you do not have go2rtc: install WebRTC Camera through the Marketplace

[WebRTC Camera](https://github.com/AlexxIT/WebRTC) downloads and runs its own go2rtc automatically, so you do not need a separate add-on or a manually installed binary:

1. Open **Settings → Marketplace**, search for **WebRTC**, and install the component.
2. Restart Home Assistant.
3. Open **Settings → Devices & services → Add integration → WebRTC**.
4. Enable go2rtc in the integration settings for your operator account and keep the default address `http://127.0.0.1:1984`.

The component also provides a low-latency Lovelace card with audio:

```yaml
type: custom:webrtc-camera
entity: camera.YOUR_INTERCOM
```

Replace `camera.YOUR_INTERCOM` with the entity ID of the camera you want to display. If you manage Lovelace resources in YAML mode, follow the [additional installation step in the WebRTC Camera documentation](https://github.com/AlexxIT/WebRTC#installation).

#### If the integration is already configured

Open its options and enable go2rtc. You do not need to add the account or its devices again.

**Note:** Use current versions of go2rtc, WebRTC Camera and Home Assistant for audio and low-latency streaming.

### External RTSP in the 4.0 line

The go2rtc integration settings now contain two separate options:

- **“Publish enabled cameras for external RTSP”** creates stable streams only for camera entities that are enabled in Home Assistant.
- **“Also publish hidden cameras”** additionally includes hidden entities and works only with the main publishing option. Disabled camera entities are never published.

Both options are off by default. For every published camera, the integration immediately starts a background go2rtc consumer so the operator's one-time source cannot expire before the first viewer connects. The source is refreshed every 28 minutes 30 seconds without disconnecting an active viewer. The diagnostic **“Published RTSP streams”** entity exposes ready stream addresses and their actual state without putting go2rtc credentials in its attributes.

Publishing settings control background keep-warm only. Explicitly opening an enabled hidden camera in Home Assistant still works without a persistent preload. The integration does not expose the RTSP port to the Internet; network access, firewall/VPN policy and go2rtc security remain the user's responsibility.

## 🔔 Doorbell call event (FCM push)

The integration receives **doorbell calls in real time** via FCM push — exactly like the mobile app, without cloud polling. For every intercom an `event` entity with device class `doorbell` is created:

- **`event.<intercom>_doorbell_call`** — fires `ring` on an incoming call and `ended` when the call finishes (answered on another device or the answer window timed out).
- Event attributes: `event_type` (`ring`/`ended`), `gate_name` (intercom), `apartment`, `call_id`, `allow_open`, `reason`.

Build automations on top of it: a push with a camera snapshot and an "Open door" button, show the video, unlock the door.

> The channel is private FCM reception (the `firebase-messaging` dependency is installed automatically). The whole FCM flow runs under graceful degradation: if it fails, the rest of the integration (cameras, locks, balance) keeps working.
>
> In the examples, replace `YOUR_INTERCOM` / `YOUR_PHONE` with your own entities (Developer Tools → States, filters `event.` / `notify.mobile_app`). The snapshot and action buttons require the **Home Assistant Companion** app (Android/iOS).

### Example 1. Push on call

```yaml
automation:
  - alias: "Doorbell: call notification"
    mode: parallel
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Doorbell call"
          message: "{{ trigger.to_state.attributes.gate_name }} · apt. {{ trigger.to_state.attributes.apartment }}"
```

### Example 2. Push with a camera snapshot and an "Open door" button

```yaml
automation:
  # 1) Notification with a camera preview and an action button
  - alias: "Doorbell: push with camera and open"
    mode: parallel
    triggers:
      - trigger: state
        entity_id: event.YOUR_INTERCOM_doorbell_call
    conditions:
      - "{{ trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      - action: notify.mobile_app_YOUR_PHONE
        data:
          title: "🔔 Doorbell call"
          message: "{{ trigger.to_state.attributes.gate_name }}"
          data:
            image: "/api/camera_proxy/camera.YOUR_INTERCOM"
            tag: "doorbell"
            actions:
              - action: "OPEN_DOOR"
                title: "🔓 Open door"

  # 2) Button handler: unlock the intercom door
  - alias: "Doorbell: open door from push button"
    triggers:
      - trigger: event
        event_type: mobile_app_notification_action
        event_data:
          action: "OPEN_DOOR"
    actions:
      - action: lock.unlock
        target:
          entity_id: lock.YOUR_INTERCOM
```

> **Push reaches only some phones?** Check the device names in Companion. Two phones of the same model register under the same default name, for example `A065`. Home Assistant addresses pushes by that name, so both share one `notify.mobile_app_a065` and only the phone that registered last gets the notification. A `mobile_app` device action does not help either: the second phone drops out of the target list entirely. Rename one of them in Companion: Settings → Companion app → Servers & devices → your server → Device name.

### Example 3. Yandex Station: announcement, ringtone and "Alice, open"

Alice announces which of your doors is ringing and plays a ringtone until the door is opened, the call is dropped or it ends. While the call is ringing and for two minutes after, "Алиса, открой" ("Alice, open") opens exactly the door that rang. If the call was answered in the operator's app, Home Assistant cannot see when the conversation ended: the two minutes count from the answer. "Алиса, отбой" ("Alice, hang up") stops the ringtone and drops the call in Home Assistant: the call screen card goes away. It does not decline the call on the panel itself: if the call was not answered, the panel is not told and keeps ringing until its own timeout. You cannot talk to the visitor through the speaker either: its microphone is not accessible, so the conversation stays on the phone or in the [call screen card](#-call-screen-card).

Requirements:

1. The [Yandex.Station](https://github.com/AlexxIT/YandexStation) integration (from the Marketplace) with the speakers in local mode, so they can play a file from Home Assistant.
2. A ringtone: any mp3 about a minute long; the call ends earlier on its own. Upload it as `doorbell_ring.mp3`: Media → My media → Manage → Add media. The speaker gets it through Home Assistant, so there is no address to fill in.
3. Two scenarios in the "Дом с Алисой" app. For each one: Scenarios → +, "If" — "Phrase", "Then" — your speaker → "Run command" with the text `ничего не делай` ("do nothing"). The command then reaches Home Assistant silently as a `yandex_scenario` event. The answer to "Alice, open" comes from the speaker chosen in "Then". The scenario name must match the name in the automation:
   - «Домофон открыть» — phrases «открой», «открой дверь», «открывай»;
   - «Домофон отбой» — phrases «отбой», «сбрось», «отклони».

You can test the scenarios without a call: the `yandex_station.send_command` action with `command: sendText` and `text: открой` hands the phrase to the speaker as if it had been spoken, and Alice answers that nobody is ringing.

Several doors: list the doorbell events of all of them in the trigger of the first automation, one per line. Nothing else needs to be filled in: the automations take the ringing door's lock from its device and remember it at the moment of the call, and ask the integration whether a call is on. So "Alice, open" opens the door that rang last even if the integration was reloaded after the call.

Several speakers: list them the same way, one per line in place of `media_player.YOUR_STATION`. All of them announce the call and play the ringtone, and "Alice, open" and "Alice, hang up" stop it everywhere.

```yaml
timer:
  # Two minutes after the call ends. The timer is not restored after a Home
  # Assistant restart: without a call the door does not open by voice
  doorbell_voice_open:
    duration: "00:02:00"

input_text:
  # The lock of the door that rang last: a call writes it, "Alice, open"
  # opens it. The field alone does not open the door: a call must be on
  # or the timer above must be running
  doorbell_last_lock:
    name: "Doorbell: lock of the ringing door"
    # An ID can be longer than 100 characters, the field's default limit;
    # the field would reject it and keep the previous door's lock
    max: 255

automation:
  # 1) A call from any of your doors: announcement and ringtone until the
  # call is over. The list of doorbell events below is the only place where
  # the doors are listed: the automations find everything else themselves
  - alias: "Doorbell: Alice announces the call"
    mode: restart
    triggers:
      - trigger: state
        # doorbell events of all your doors, one per door
        entity_id:
          - event.YOUR_INTERCOM_doorbell_call
        # a state restored after a reload is not a new call
        not_from:
          - unavailable
          - unknown
    conditions:
      - "{{ trigger.from_state is not none and trigger.to_state.attributes.event_type == 'ring' }}"
    actions:
      # The lock of the ringing door is on the same device as its doorbell event
      - variables:
          door_lock: >-
            {{ device_entities(device_id(trigger.entity_id))
               | select('match', 'lock\.') | first }}
      # Remember it for "Alice, open": only a call sets the door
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
          # the ringtone from Media → My media: the Yandex.Station
          # integration fills in the Home Assistant address for the speaker
          media_content_id: "media-source://media_source/local/doorbell_ring.mp3"
      # wait for a state, not an event: a door opened during the announcement is caught too
      - wait_template: >-
          {{ not is_state(door_lock, 'locked')
             or state_attr(trigger.entity_id, 'event_type') != 'ring' }}
        timeout: 75
      - action: media_player.media_stop
        target:
          entity_id:
            - media_player.YOUR_STATION

  # 2) "Alice, open": opens the door that rang last, while the call is on and
  # for two minutes after it ends. Only one door rings at a time: while a
  # call is on, the others get "busy".
  # Home Assistant sees an answer in the operator's app as the end of the call:
  # then the two minutes count from the answer
  - alias: "Doorbell: Alice, open"
    triggers:
      - trigger: event
        event_type: yandex_scenario
        event_data:
          scenario_name: Домофон открыть
    actions:
      - variables:
          # The lock of the door that rang last, remembered by automation 1
          # at the moment of the call. The time of doorbell events or of call
          # phase sensors cannot tell the door: a late end of an earlier call
          # of another door and a reload of the integration move it. Only a
          # new call changes the remembered lock
          door_lock: "{{ states('input_text.doorbell_last_lock') }}"
          # Is a call on: the call phase of any of the integration's doors
          calling: >-
            {{ integration_entities('elektronny_gorod') | select('match', 'sensor\.')
               | expand | selectattr('state', 'in', ['ringing', 'connecting', 'active'])
               | list | count > 0 }}
      # Open only a lock of this integration: the field can be edited by hand too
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

  # 3) "Alice, hang up": stop the ringtone and drop the call in Home Assistant
  - alias: "Doorbell: Alice, hang up"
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

  # 4) The call is over: two more minutes for "Alice, open". No list of
  # doors here: fires when none of the integration's doors is in the ringing,
  # connecting or active call phase any more
  - alias: "Doorbell: call ended"
    triggers:
      - trigger: template
        value_template: >-
          {{ integration_entities('elektronny_gorod') | select('match', 'sensor\.')
             | expand | selectattr('state', 'in', ['ringing', 'connecting', 'active'])
             | list | count == 0 }}
    actions:
      - action: timer.start
        target:
          entity_id: timer.doorbell_voice_open
```

The operator sends the full address in `gate_name`: Alice cannot read it within three seconds, and the ringtone cuts the announcement off, so use a longer `delay`. The speaker hears "Алиса, …" over the ringtone. A scenario with the phrase «открой» catches only that exact phrase, so "Алиса, открой YouTube" works as before.

> Anyone the speaker can hear can open the door by voice, a TV included, and so can any family member through the "Дом с Алисой" app, even away from home. That is why the window is limited to two minutes after a call; make it shorter if that is too long.

## 📞 Call screen card

Ready-to-use Lovelace card `custom:eg-intercom-call-card` — the whole call on one screen: guest video, "Open door" with a protected gesture, accept/hang up, microphone. Driven by `sensor.<intercom>_call_state`, styled with Home Assistant theme tokens (dark/light), responsive from phone to wall panel.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/incoming.png" alt="Incoming call" width="100%"/></td>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/active.png" alt="In call" width="100%"/></td>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/light-theme.png" alt="Light theme" width="100%"/></td>
  </tr>
  <tr>
    <td align="center"><b>Incoming call</b><br/><sub>video before answering, answer window, slide-to-open</sub></td>
    <td align="center"><b>In call</b><br/><sub>LIVE, timer, mic / sound / hang up</sub></td>
    <td align="center"><b>Light theme</b><br/><sub>out of the box, HA tokens</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/mic-permission.png" alt="No microphone access" width="100%"/></td>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/connection-lost.png" alt="Connection lost" width="100%"/></td>
    <td align="center" width="33%"><img src="docs/features/intercom-two-way-audio/screenshots/en/idle.png" alt="No active call" width="100%"/></td>
  </tr>
  <tr>
    <td align="center"><b>No microphone access</b><br/><sub>banner + “Allow”</sub></td>
    <td align="center"><b>Connection lost</b><br/><sub>placeholder + “Retry”</sub></td>
    <td align="center"><b>No active call</b><br/><sub>placeholder + access points</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/features/intercom-two-way-audio/screenshots/en/wall-panel.png" alt="Wall panel / desktop" width="760"/><br/><b>Wall panel / desktop</b> — two columns: video hero + controls (slider centered, buttons pinned to the bottom)</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/features/intercom-two-way-audio/screenshots/en/compact.png" alt="Compact card" width="440"/><br/><b>Compact card</b> (<code>layout: compact</code>) — single row: mini-preview + status + quick buttons</td>
  </tr>
</table>

Installation and HTTPS/go2rtc requirements: [`call-card-install.md`](docs/features/intercom-two-way-audio/call-card-install.md).

## 🕘 Event history

Browse answered and missed calls in a dedicated Home Assistant card and use new calls in automations.

<p align="center">
  <img src="docs/features/mobile-app-parity/screenshots/en/history.png" alt="Answered and missed intercom call history card" width="860"/>
</p>

The history card is included in the same JavaScript bundle as the call screen. Add the resource once:

```text
/elektronny_gorod_static/eg-intercom-call-card.js
```

Then select the generated place-history entity:

```yaml
type: custom:eg-event-history-card
entity: event.account_123456_place_7890_event_history
title: Events
```

Use `entities:` to merge multiple places or configured accounts into one timeline. Device filters remain account-aware, and operator text or personal data is not shown in the card.

Configuration and limitations: [`history-card.md`](docs/features/mobile-app-parity/history-card.md).

## 🎞 Camera archive in the media browser

Motion-event recordings live under **Media → Дом.ру и Электронный город**. The tree mirrors the mobile app: account → address → camera → day → events. Every event is labelled with its time and recording length; entries that cannot be played are marked and stay closed.

Depth follows the operator's retention: **14 days** for intercoms and **7 days** for other cameras. A request outside that window produces a clear message rather than a generic camera error.

A clip opens on click and supports seeking. The operator renders the mp4 on demand, so the first click on a fresh event takes a few seconds — the integration waits for it instead of failing.

**What to know about access.** The link the browser receives points at Home Assistant itself, is valid for a limited time and **opens without signing in again**. This is the same approach Home Assistant uses for its built-in camera and TTS proxies: a `<video>` tag cannot attach a session, so access is proven by the signature in the link. The practical consequence: do not forward such a link to anyone else. The operator's own signed URL never leaves the server and is never logged.

Cameras hidden via the "Visible on dashboard" toggle are excluded from the archive entirely.

Recordings of neighbouring-entrance cameras are listed only when the operator allows downloading video from that camera.

**Current slice limitations:** motion-event clips only (no continuous timeline scrubbing), event thumbnails are not exposed, and personal cameras are not supported.

## 👤 Home invitation

This is how you invite a family member or a guest: whoever accepts the link becomes a user of the chosen address in the operator's app, with everything that follows from it there. In the app this is People → selected address → Add guest; an address can be used by the contract owner and up to four invited people.

> **This is not temporary access.** Time-limited access to selected doors is a separate set of actions, [below](#-temporary-access-by-link).

The `elektronny_gorod.create_home_invite` action returns the link and a ready-made share message:

```yaml
action: elektronny_gorod.create_home_invite
data:
  device_id: <place device>
response_variable: invite
```

`{{ invite.link }}` and `{{ invite.message }}` can then go to a messenger, a notification or a QR code.

**What to know about access.**

- The link is good for 30 minutes, and anyone who sees it can walk in. Send it to one person.
- Only a Home Assistant **administrator** can issue it. Automations deliberately cannot call the action — otherwise any household member could mint an invitation. A script run by an administrator does work.
- The integration neither stores nor logs the link. It does land in the script trace if you capture the response in `response_variable`, and in `home-assistant.log` if debug logging is on.
- The integration cannot revoke an invitation once issued.
- Only Electronic City is supported for now: the brand code for Dom.ru is known from the app but unconfirmed by a live request, and the integration does not guess it.

## 🚪 Temporary access by link

Unlike a home invitation (permanent membership), this is **one-off access** to selected doors with a lifetime: whoever accepts the link opens the chosen objects until it expires. Three actions:

- `elektronny_gorod.create_temporary_access` — pick an address, a lifetime and, optionally, specific objects; returns a link with text.
- `elektronny_gorod.list_temporary_access` — see issued links (id, status, expiry, objects) and the address objects with their ids — that is where `access_control_ids` values come from. The link itself is not shown in the list.
- `elektronny_gorod.revoke_temporary_access` — revoke a link by id; the integration confirms access is closed.

```yaml
action: elektronny_gorod.create_temporary_access
data:
  device_id: <place device>
  ttl: 3600                 # lifetime in seconds: 3600 / 14400 / 43200 / 86400 (1/4/12/24 h)
  # access_control_ids: [11, 22]   # optional; without it — every available object
response_variable: pass
```

Then `{{ pass.message }}` can be forwarded to the guest and `{{ pass.expires_at }}` shows the expiry.

**What to know.**

- The lifetime is set by the operator: only values from `time-to-life` are allowed (typically 1, 4, 12 and 24 hours). A different lifetime is rejected with the allowed values.
- All three actions are **administrator-only**: they open physical doors. Not callable from automations; a script run by an administrator works.
- The integration neither stores nor logs the link, and it is not in entity state or the list either. It does land in the script trace if you capture the response in `response_variable`, and in `home-assistant.log` if debug logging is on.
- **The operator provisions the "Temporary access" service on the address.** Until then, create returns a clear "service not connected" refusal. Reads and revoke are confirmed by a live request; create itself is taken from the app code and will be confirmed by the first user who has the service.

## Automation example: balance
Here is an example of automation for low balance notification:

```yaml
automation:
  - alias: "Low balance notification"
    trigger:
      - platform: numeric_state
        entity_id: sensor.elektronny_gorod_balance
        below: 100
    action:
      - service: notify.notify
        data:
          message: "Your account balance in Elektronny Gorod is below 100 rubles."
```

## Issues and Contributions

If you encounter any issues or have suggestions for improvements, please [open an issue](https://github.com/gentslava/domru-elektronny-gorod/issues) on GitHub.

Feel free to contribute to the project by forking the repository and creating pull requests.

## Credits

❤️ **Thank you to all the donors** who supported the integration with a donation — your support motivates further development.

Support development: [![Boosty](https://img.shields.io/badge/Boosty-Support%20the%20project-FF6F31)](https://boosty.to/gentslava) [![YooMoney](https://img.shields.io/badge/YooMoney-Donate-8B3FFD)](https://yoomoney.ru/to/410011558436973)

Apple device types https://gist.github.com/adamawolf/3048717

[go2rtc](https://github.com/AlexxIT/go2rtc) — project for streaming video and audio

## License

This integration is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

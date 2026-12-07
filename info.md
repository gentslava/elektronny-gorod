[![version](https://img.shields.io/github/manifest-json/v/gentslava/domru-elektronny-gorod/master?filename=custom_components%2Felektronny_gorod%2Fmanifest.json&color=slateblue )](https://github.com/gentslava/domru-elektronny-gorod/releases/latest) ![GitHub all releases](https://img.shields.io/github/downloads/gentslava/domru-elektronny-gorod/total) ![GitHub issues](https://img.shields.io/github/issues/gentslava/domru-elektronny-gorod) [![HACS](https://img.shields.io/badge/HACS-Default-orange.svg?logo=HomeAssistantCommunityStore&logoColor=white)](https://github.com/hacs/integration)

![Logo](https://brands.home-assistant.io/elektronny_gorod/icon.png)

# Dom.ru and Elektronny Gorod Intercom for Home Assistant

Free, open-source integration for Dom.ru (ER-Telecom, the Umnyy Dom.ru app) and Elektronny Gorod (Novotelecom, the My Home app) intercoms, cameras and locks. Both operators share one API, so there is no need to pick the operator: sign in with the phone or contract number of your account.

## Features

- Add multiple available contracts using SMS or password authentication.
- View intercom/private/public camera previews and live streams with optional go2rtc audio and lower latency.
- Get the neighbouring-entrance cameras the app shows in its "Neighbouring entrances" section, each as its own device; only those whose video the app actually shows, and a neighbour hidden in the app is hidden in Home Assistant after a reload.
- Open intercom doors from Home Assistant.
- Receive real-time doorbell events through FCM for notifications and automations.
- Answer and hang up SIP calls, watch and hear the visitor, and talk through a browser microphone using the ready-to-use `eg-intercom-call-card`.
- Browse answered and missed call history with date/device filters, pagination, and combined timelines for multiple places or accounts.
- Use new accepted/missed-call events in automations. Camera-motion history is available through a disabled-by-default entity that polls only when enabled.
- Browse camera motion-event recordings in the Home Assistant media browser and play them with seeking.
- Monitor balance, blocked status and days until blocking.
- Control do-not-disturb settings for intercom and management-company calls.

What changed in each version and how to upgrade: [latest release notes](https://github.com/gentslava/domru-elektronny-gorod/releases/latest) and the full [release list](https://github.com/gentslava/domru-elektronny-gorod/releases). Updates install through the Home Assistant Marketplace (formerly HACS) and take effect after a Home Assistant restart. Setup, go2rtc, two-way audio and automation examples are in the full [README](https://github.com/gentslava/domru-elektronny-gorod/blob/master/README.en_EN.md).

## Configuration
- Use this button:<br>
<a href="https://my.home-assistant.io/redirect/config_flow_start/?domain=elektronny_gorod" target="_blank"><img src="https://my.home-assistant.io/badges/config_flow_start.svg" alt="Open your Home Assistant instance and start setting up a new integration." /></a>
<br>or:
  - Open Settings -> Devices & Services -> Add Integration and search for **Elektronny** (or **Дом.ру**)
  - Select **Дом.ру и Электронный город** from the list
  - Confirm form submission

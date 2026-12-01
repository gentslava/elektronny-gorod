import json
import voluptuous as vol

from collections.abc import Mapping

from typing import Any, cast

from homeassistant.data_entry_flow import SectionConfig, section
from homeassistant.config_entries import (
    SOURCE_REAUTH,
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.const import CONF_NAME
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import (
    DOMAIN,
    LOGGER,
    CONF_ACCESS_TOKEN,
    CONF_ADVANCED,
    CONF_REFRESH_TOKEN,
    CONF_PHONE,
    CONF_PASSWORD,
    CONF_CONTRACT,
    CONF_SMS,
    CONF_OPERATOR_ID,
    CONF_ACCOUNT_ID,
    CONF_SUBSCRIBER_ID,
    CONF_USER_AGENT,
    # --- go2rtc ---
    CONF_USE_GO2RTC,
    CONF_GO2RTC_BASE_URL,
    CONF_GO2RTC_RTSP_HOST,
    CONF_GO2RTC_USERNAME,
    CONF_GO2RTC_PASSWORD,
    CONF_GO2RTC_KEEP_WARM,
    CONF_GO2RTC_KEEP_WARM_HIDDEN,
    DEFAULT_GO2RTC_BASE_URL,
    DEFAULT_GO2RTC_RTSP_HOST,
    DEFAULT_GO2RTC_KEEP_WARM,
    DEFAULT_GO2RTC_KEEP_WARM_HIDDEN,
)
from .api import ElektronnyGorodAPI, OperatorMessageError
from .helpers import find, hash_password, hash_password_timestamp, normalize_login
from .user_agent import UserAgent
from .time import Time
from .go2rtc import entry_option_or_data, normalize_base_url, validate_go2rtc


def _is_same_account(stored: Mapping[str, Any], fresh: Mapping[str, Any]) -> bool:
    """Вошли ли в тот же счёт и того же абонента, что сохранены в записи.

    Канон Home Assistant сверяет `unique_id`, но у записей интеграции его
    нет, поэтому сверяются сами номера. Сравнение строковое: профиль отдаёт
    `accountId` строкой, а `id` числом, и запись могла сохранить их иначе.
    Номер, которого в записи нет, не сверяется: самые первые версии их не
    сохраняли, миграции не дописывают, и отказ оставил бы такую запись без
    способа починки. Имя аккаунта не сверяется вовсе — оператор вправе его
    сменить.
    """
    return all(
        str(stored[key]) == str(fresh[key])
        for key in (CONF_ACCOUNT_ID, CONF_SUBSCRIBER_ID)
        if stored.get(key) is not None
    )


def _form_error(err: ValueError, placeholders: dict[str, str]) -> str:
    """Ключ ошибки формы; текст оператора, если он есть, — в подстановку."""
    if isinstance(err, OperatorMessageError):
        placeholders["message"] = err.message
    return str(err)


class ElektronnyGorodConfigFlow(ConfigFlow, domain=DOMAIN):
    """Elektronny Gorod config flow."""

    VERSION = 3

    def __init__(self) -> None:
        """Initialize the config flow state."""
        self.user_agent = UserAgent()
        # self.hass устанавливается framework-ом ConfigFlow до первого async_step_*
        # (через сеттер `hass`), но в момент __init__ ещё не инициализирован.
        # Поэтому API создаём лениво — при первом обращении (см. @property api ниже).
        self._api: ElektronnyGorodAPI | None = None

        self.entry: ConfigEntry | None = None
        self.access_token: str | None = None
        self.refresh_token: str | None = None
        self.operator_id: str = "null"

        self.phone: str | None = None
        self.contract: dict[str, Any] | None = None
        self.contracts: list[dict[str, Any]] | None = None

        # Prepared entry payload to be created after the final go2rtc decision
        self._entry_data: dict[str, Any] | None = None

    @property
    def api(self) -> ElektronnyGorodAPI:
        """Lazy-init API клиента после того, как HA установил self.hass.

        Создаётся при первом обращении в любом step (например, async_step_user).
        См. ADR-0008.
        """
        if self._api is None:
            self._api = ElektronnyGorodAPI(self.hass, self.user_agent)
        return self._api

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Collect phone or access token and start the authentication flow."""
        errors: dict[str, str] = {}
        placeholders: dict[str, str] = {}

        if user_input:
            advanced = user_input.get(CONF_ADVANCED) or {}
            token = str(advanced.get(CONF_ACCESS_TOKEN) or "").strip()
            phone = normalize_login(str(user_input.get(CONF_PHONE) or ""))

            # Токен вперёд: если человек его вставил, он знает, что делает, и
            # проходить SMS ему незачем.
            if token:
                self.access_token = token
                LOGGER.debug("Credentials captured (length=%d)", len(self.access_token))
                try:
                    return await self.get_account()
                except ValueError as e:
                    errors[CONF_PHONE] = _form_error(e, placeholders)
            elif not phone:
                errors[CONF_PHONE] = "invalid_phone"
            else:
                self.phone = phone
                LOGGER.debug("Phone captured (length=%d)", len(self.phone))

                # Fetch contracts for the phone number
                try:
                    res = await self.api.query_contracts(self.phone)

                    # If password is required, go to password step
                    if res.get("password"):
                        return await self.async_step_password()

                    # Otherwise user must choose a contract and confirm via SMS
                    contracts = res.get("contracts")
                    if not contracts:
                        errors[CONF_PHONE] = "no_contracts"
                    elif res.get("single"):
                        # Ответ 307: договор один, выбирать нечего — как в
                        # приложении, сразу SMS по нему.
                        self.contracts = contracts
                        await self.api.request_sms_code(contracts[0])
                        self.contract = contracts[0]
                        return await self.async_step_sms()
                    else:
                        self.contracts = contracts
                        return await self.async_step_contract()
                except ValueError as e:
                    errors[CONF_PHONE] = _form_error(e, placeholders)

        return self.async_show_form(
            step_id="user",
            data_schema=self._credentials_schema(),
            errors=errors,
            description_placeholders=placeholders,
        )

    @callback
    def _credentials_schema(self) -> vol.Schema:
        """Форма входа: телефон на виду, токен в свёрнутой секции.

        Раньше набор полей выбирался по `show_advanced_options` —
        переключателю «Расширенный режим» в профиле пользователя. Ядро
        объявило свойство устаревшим, на время депрекации возвращает из него
        `True` (то есть поле токена видели уже все) и удаляет его в HA 2027.6.
        Секция возвращает исходный замысел и от настроек аккаунта не зависит.
        """
        return vol.Schema({
            vol.Optional(CONF_PHONE): str,
            vol.Optional(CONF_ADVANCED): section(
                vol.Schema({vol.Optional(CONF_ACCESS_TOKEN): str}),
                SectionConfig(collapsed=True),
            ),
        })

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """Оператор отверг токен — Home Assistant просит войти заново.

        Вход идёт от имени того же «телефона», что и у записи (S-14): от
        `uuid` зависит идентификатор устройства для push, и новый `uuid`
        выглядел бы у оператора как вход с другого телефона. `from_json`
        меняет объект на месте, поэтому API, если он уже создан, видит то же
        устройство. Оператора тоже берём из записи: вход токеном его не
        сообщает, а вход паролем или по SMS перепишет его из ответа.
        """
        self.user_agent.from_json(json.loads(entry_data[CONF_USER_AGENT]))
        self.operator_id = str(entry_data[CONF_OPERATOR_ID])
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Повторный вход в ту же учётную запись.

        Отдельный шаг, а не «добавьте интеграцию ещё раз»: по нему ядро само
        показывает кнопку в уведомлении о проблеме, а по завершении обновляет
        существующую запись вместо создания второй.
        """
        if user_input is None:
            return self.async_show_form(
                step_id="reauth_confirm",
                data_schema=self._credentials_schema(),
                description_placeholders={"account": self._get_reauth_entry().title},
            )
        return await self.async_step_user(user_input)

    def _apply_auth_tokens(self, auth: dict[str, Any]) -> bool:
        """Store tokens and operator id from an auth response; return whether a token was present."""
        self.access_token = auth.get("accessToken")
        self.refresh_token = auth.get("refreshToken")
        operator_id = auth.get("operatorId")
        self.operator_id = str(operator_id) if operator_id is not None else "null"
        self.user_agent.operator_id = self.operator_id
        return bool(self.access_token)

    async def async_step_password(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for password and complete password-based authentication."""
        errors: dict[str, str] = {}
        placeholders: dict[str, str] = {}

        # Password authentication
        if user_input:
            password = user_input.get(CONF_PASSWORD)
            if not isinstance(password, str) or not password:
                errors[CONF_PASSWORD] = "invalid_password"
                return self.async_show_form(
                    step_id="password",
                    data_schema=vol.Schema({vol.Required(CONF_PASSWORD): str}),
                    errors=errors,
                )

            phone = self.phone
            if not phone:
                return self.async_abort(reason="missing_phone")

            time = Time()
            hash1 = hash_password(password)
            hash2 = hash_password_timestamp(phone, password, time.get_simpletime())

            try:
                auth = await self.api.verify_password(time.get_timestamp(), hash1, hash2)
                if self._apply_auth_tokens(auth):
                    return await self.get_account()

                # Authentication failed
                errors[CONF_PASSWORD] = "invalid_password"
            except ValueError as e:
                errors[CONF_PASSWORD] = _form_error(e, placeholders)

        return self.async_show_form(
            step_id="password",
            data_schema=vol.Schema({vol.Required(CONF_PASSWORD): str}),
            errors=errors,
            description_placeholders=placeholders,
        )

    async def async_step_contract(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask the user to select a contract and request an SMS code."""
        errors: dict[str, str] = {}
        placeholders: dict[str, str] = {}

        contracts = self.contracts
        if not contracts:
            return self.async_abort(reason="no_contracts")

        # Build contract choices for the UI
        contract_choices = {
            str(contract["subscriberId"]): f'{contract["address"]} (Account ID: {contract["accountId"]})'
            for contract in contracts
        }

        if user_input is not None:
            # Validate the selected contract id
            selected_id = user_input.get(CONF_CONTRACT)
            if not isinstance(selected_id, str) or not selected_id:
                errors[CONF_CONTRACT] = "invalid_contract"
            else:
                contract = find(
                    contracts,
                    lambda c: str(c["subscriberId"]) == selected_id,
                )

                if contract is None:
                    errors[CONF_CONTRACT] = "invalid_contract"
                else:
                    self.contract = contract
                    LOGGER.debug("Selected contract subscriberId=%s", selected_id)

                    # Request an SMS code for the selected contract
                    try:
                        await self.api.request_sms_code(contract)
                        return await self.async_step_sms()
                    except ValueError as e:
                        errors[CONF_CONTRACT] = _form_error(e, placeholders)

        return self.async_show_form(
            step_id="contract",
            data_schema=vol.Schema({vol.Required(CONF_CONTRACT): vol.In(contract_choices)}),
            errors=errors,
            description_placeholders=placeholders,
        )

    async def async_step_sms(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Ask for an SMS code and complete SMS-based authentication."""
        errors: dict[str, str] = {}
        placeholders: dict[str, str] = {}

        contract = self.contract
        if contract is None:
            return self.async_abort(reason="missing_contract")

        # Verify the SMS code
        if user_input:
            code = user_input.get(CONF_SMS)
            if not isinstance(code, str) or not code:
                errors[CONF_SMS] = "invalid_code"
                return self.async_show_form(
                    step_id="sms",
                    data_schema=vol.Schema({vol.Required(CONF_SMS): str}),
                    errors=errors,
                )

            try:
                auth = await self.api.verify_sms_code(contract, code)
                if self._apply_auth_tokens(auth):
                    return await self.get_account()

                # Authentication failed
                errors[CONF_SMS] = "invalid_code"
            except ValueError as e:
                errors[CONF_SMS] = _form_error(e, placeholders)

        return self.async_show_form(
            step_id="sms",
            data_schema=vol.Schema({vol.Required(CONF_SMS): str}),
            errors=errors,
            description_placeholders=placeholders,
        )

    def _known_subscriber(self) -> tuple[str, Any] | None:
        """Абонент, которого вход уже знает: `(id, accountId)` или `None`.

        Вход по SMS знает абонента и номер счёта выбранного договора (так и
        приложение — из `/auth/v2/login`). Повторный вход знает абонента
        записи. Вход паролем или токеном в новую запись не знает никого.
        """
        if self.contract is not None:
            return str(self.contract["subscriberId"]), self.contract.get("accountId")
        if self.source == SOURCE_REAUTH:
            stored = self._get_reauth_entry().data
            if stored.get(CONF_SUBSCRIBER_ID) is not None:
                return str(stored[CONF_SUBSCRIBER_ID]), stored.get(CONF_ACCOUNT_ID)
        return None

    async def _login_subscriber(self) -> dict[str, Any] | None:
        """`{id, name, accountId}` абонента входа; `None` — токен не его.

        «Первый в списке» не подставляется никогда: у токена могут быть места
        разных абонентов, и запись молча досталась бы чужому.
        """
        subscribers = await self.api.query_login_subscribers()
        if not subscribers:
            raise ValueError("no_contracts")
        known = self._known_subscriber()
        if known is None:
            return self._subscriber_by_contract(subscribers)
        subscriber_id, known_account = known
        found = next((s for s in subscribers if str(s.get("id")) == subscriber_id), None)
        if found is None:
            return None
        # SMS — номер счёта договора; повторный вход — из ответа, а если там
        # `null` (гость), то из записи.
        if self.contract is not None or not found.get("accountId"):
            found = {**found, "accountId": known_account}
        return found

    def _subscriber_by_contract(self, subscribers: list[dict[str, Any]]) -> dict[str, Any]:
        """Абонент входа паролем или токеном, когда его `id` не известен.

        Абонент один — он. Иначе его задаёт номер договора: вход паролем
        идёт по нему (HAR `login-password-flow`: логин равен
        `subscriber.accountId`), а старая запись могла сохранить только его.
        Профиль, который назвал бы абонента токена, приложение не запрашивает
        и не умеет запросить: GET `/rest/v1/subscribers/profiles` не объявлен
        ни в одном разобранном клиенте. Поэтому, если договор не известен
        или не совпал, — ошибка формы: по SMS абонента задаёт выбранный
        договор.
        """
        if len(subscribers) == 1:
            return subscribers[0]
        account = self.phone
        if self.source == SOURCE_REAUTH:
            account = self._get_reauth_entry().data.get(CONF_ACCOUNT_ID) or account
        matches = [
            s
            for s in subscribers
            if account is not None and str(s.get("accountId")) == str(account)
        ]
        if len(matches) != 1:
            raise ValueError("ambiguous_subscriber")
        return matches[0]

    def _abort_wrong_account(self) -> ConfigFlowResult:
        return self.async_abort(
            reason="wrong_account",
            description_placeholders={"account": self._get_reauth_entry().title},
        )

    async def get_account(self) -> ConfigFlowResult:
        """Fetch the subscriber and finalize entry data (entry is created after go2rtc choice)."""
        token = self.access_token
        if not token:
            return self.async_abort(reason="missing_access_token")

        self.api.http.access_token = token
        subscriber = await self._login_subscriber()
        if subscriber is None:
            if self.source == SOURCE_REAUTH:
                return self._abort_wrong_account()
            raise ValueError("no_contracts")
        name, account_id = subscriber.get("name"), subscriber.get("accountId")
        subscriber_id = subscriber.get("id")
        # Имя, номер счёта и абонент уходят в заголовок, данные записи и
        # User-Agent: `None` там становится строкой "None" и ломает историю и
        # проверку повторного входа, а без `id` запись не собрать вовсе.
        # Лучше понятная ошибка, чем тихая запись или «Unknown error».
        if (
            not isinstance(name, str)
            or not name
            or account_id in (None, "")
            or subscriber_id in (None, "")
        ):
            raise ValueError("unknown_account")
        self.user_agent.account_id = account_id

        data: dict[str, Any] = {
            CONF_NAME: f"{name} ({account_id})",
            CONF_ACCOUNT_ID: account_id,
            CONF_SUBSCRIBER_ID: subscriber_id,
            CONF_ACCESS_TOKEN: self.access_token,
            CONF_REFRESH_TOKEN: self.refresh_token,
            CONF_OPERATOR_ID: self.operator_id,
            CONF_USER_AGENT: json.dumps(self.user_agent.json()),
        }

        # Переавторизация: ядро знает, какую запись чинить, поэтому искать её
        # сравнением полей не нужно. `data_updates` дописывает поверх
        # существующих данных, так что настройки go2rtc сохраняются сами.
        # Но вошли ли в тот же аккаунт, ядро не знает (S-31): без проверки
        # запись под прежним именем молча переезжала на чужой счёт.
        if self.source == SOURCE_REAUTH:
            reauth_entry = self._get_reauth_entry()
            if not _is_same_account(reauth_entry.data, data):
                return self._abort_wrong_account()
            return self._async_update_and_reload(reauth_entry, data)

        return self._readd_or_continue(data) or await self.async_step_go2rtc_menu()

    def _readd_or_continue(self, data: dict[str, Any]) -> ConfigFlowResult | None:
        """Повторная настройка руками: ту же учётную запись добавляют ещё раз.

        Запись узнаётся по номерам счёта и абонента, а не по имени: имя
        приходит из списка мест и может отличаться от сохранённого, и тогда
        вместо обновления заводился бы дубль. `None` — записи нет, данные
        сохранены для шага go2rtc.
        """
        for entry in self._async_current_entries():
            if data[CONF_ACCESS_TOKEN] == entry.data.get(CONF_ACCESS_TOKEN):
                LOGGER.info("Entry %s already exists", entry.entry_id)
                return self.async_abort(reason="already_configured")

            if all(
                str(data[key]) == str(entry.data.get(key))
                for key in (CONF_ACCOUNT_ID, CONF_SUBSCRIBER_ID)
            ):
                LOGGER.info("Reauth entry %s", entry.entry_id)

                prev_use_go2rtc = entry_option_or_data(entry, CONF_USE_GO2RTC)
                prev_base_url = entry_option_or_data(entry, CONF_GO2RTC_BASE_URL)
                prev_rtsp_host = entry_option_or_data(entry, CONF_GO2RTC_RTSP_HOST)

                return self._async_update_and_reload(
                    entry,
                    {
                        **data,
                        CONF_USE_GO2RTC: bool(prev_use_go2rtc) if prev_use_go2rtc is not None else False,
                        CONF_GO2RTC_BASE_URL: prev_base_url if prev_base_url else DEFAULT_GO2RTC_BASE_URL,
                        CONF_GO2RTC_RTSP_HOST: prev_rtsp_host if prev_rtsp_host else DEFAULT_GO2RTC_RTSP_HOST,
                    },
                )

        self._entry_data = data
        return None

    @callback
    def _async_update_and_reload(
        self, entry: ConfigEntry, data_updates: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """Дописать данные записи, перезагрузить её ровно один раз и завершить flow.

        Загруженную запись с изменившимися данными перезагружает её update
        listener (`async_update_options`) — так требует ядро:
        `async_update_reload_and_abort` поверх слушателя ставил вторую
        перезагрузку и писал в журнал `has an update listener and should use it
        for scheduling a reload`. Сам flow перезагружает запись, только когда
        слушатель не сработает: запись не загружена (setup упал до его
        регистрации) или данные не изменились (ядро его не зовёт), а
        координатор после отказа в токене уже не опрашивает оператора.
        Решение о перезагрузке делят этот метод и `async_update_options` в
        `__init__.py` (там — координатор, остановленный отказом в токене):
        правка одного требует сверки с другим, иначе запись перезагрузится
        дважды или ни разу.

        Данные дописываются поверх прежних, поэтому настройки go2rtc, ключи
        FCM и отметка миграции видимости переживают повторный вход.
        """
        reload_here = (
            not entry.update_listeners
            or {**entry.data, **data_updates} == entry.data
        )
        result = self.async_update_and_abort(entry, data_updates=data_updates)
        if reload_here:
            self.hass.config_entries.async_schedule_reload(entry.entry_id)
        return result

    async def async_step_go2rtc_menu(self, user_input=None) -> ConfigFlowResult:
        """Small decision step: configure go2rtc or skip it."""
        return self.async_show_menu(
            step_id="go2rtc_menu",
            menu_options=["go2rtc", "skip_go2rtc"],
        )

    async def async_step_skip_go2rtc(self, user_input=None) -> ConfigFlowResult:
        """Create the entry without go2rtc configuration."""
        if self._entry_data is None:
            return self.async_abort(reason="missing_entry_data")

        data = {
            **self._entry_data,
            CONF_USE_GO2RTC: False,
            CONF_GO2RTC_KEEP_WARM: DEFAULT_GO2RTC_KEEP_WARM,
            CONF_GO2RTC_KEEP_WARM_HIDDEN: DEFAULT_GO2RTC_KEEP_WARM_HIDDEN,
        }
        return self.async_create_entry(title=data[CONF_NAME], data=data)

    async def async_step_go2rtc(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Configure go2rtc (single form + validation)."""
        if self._entry_data is None:
            return self.async_abort(reason="missing_entry_data")

        errors: dict[str, str] = {}

        username = None
        password = None

        if user_input is not None:
            base_url = normalize_base_url(user_input.get(CONF_GO2RTC_BASE_URL))
            username = user_input.get(CONF_GO2RTC_USERNAME)
            password = user_input.get(CONF_GO2RTC_PASSWORD)

            if not base_url:
                errors["base"] = "go2rtc_required_fields"
            else:
                session = async_get_clientsession(self.hass)
                result = await validate_go2rtc(base_url, session, username, password)
                if not result.ok:
                    errors["base"] = result.error

                # Внутри `else`: `result` существует только когда base_url задан.
                if not errors:
                    data = {
                        **self._entry_data,
                        CONF_USE_GO2RTC: True,
                        CONF_GO2RTC_BASE_URL: base_url,
                        CONF_GO2RTC_RTSP_HOST: result.rtsp_host,
                        CONF_GO2RTC_USERNAME: username,
                        CONF_GO2RTC_PASSWORD: password,
                        CONF_GO2RTC_KEEP_WARM: bool(
                            user_input.get(
                                CONF_GO2RTC_KEEP_WARM, DEFAULT_GO2RTC_KEEP_WARM
                            )
                        ),
                        CONF_GO2RTC_KEEP_WARM_HIDDEN: bool(
                            user_input.get(
                                CONF_GO2RTC_KEEP_WARM_HIDDEN,
                                DEFAULT_GO2RTC_KEEP_WARM_HIDDEN,
                            )
                        ),
                    }
                    return self.async_create_entry(title=data[CONF_NAME], data=data)

        schema = vol.Schema({
            vol.Required(CONF_GO2RTC_BASE_URL, default=DEFAULT_GO2RTC_BASE_URL): str,
            vol.Optional(CONF_GO2RTC_USERNAME, default=""): str,
            vol.Optional(CONF_GO2RTC_PASSWORD, default=""): str,
            vol.Optional(
                CONF_GO2RTC_KEEP_WARM, default=DEFAULT_GO2RTC_KEEP_WARM
            ): bool,
            vol.Optional(
                CONF_GO2RTC_KEEP_WARM_HIDDEN,
                default=DEFAULT_GO2RTC_KEEP_WARM_HIDDEN,
            ): bool,
        })

        return self.async_show_form(
            step_id="go2rtc",
            data_schema=schema,
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry):
        """Return the options flow handler."""
        return ElektronnyGorodOptionsFlowHandler(config_entry)


class ElektronnyGorodOptionsFlowHandler(OptionsFlow):
    """Options flow for Elektronny Gorod integration (go2rtc settings)."""

    def __init__(self, entry: ConfigEntry) -> None:
        """Initialize the options flow state."""
        self.entry = entry

    async def async_step_init(self, user_input=None) -> ConfigFlowResult:
        """Edit go2rtc settings after the integration has been set up."""
        errors: dict[str, str] = {}
        result = None

        if user_input is not None:
            use_go2rtc = bool(user_input.get(CONF_USE_GO2RTC, False))
            base_url = normalize_base_url(user_input.get(CONF_GO2RTC_BASE_URL))
            # Optional fields without schema default — empty submit stays empty
            # (not back-filled to previous value, see HA add_suggested_values_to_schema).
            username = user_input.get(CONF_GO2RTC_USERNAME) or ""
            password = user_input.get(CONF_GO2RTC_PASSWORD) or ""

            # If go2rtc is enabled, validate the URL
            if use_go2rtc:
                if not base_url:
                    errors["base"] = "go2rtc_required_fields"
                else:
                    session = async_get_clientsession(self.hass)
                    result = await validate_go2rtc(base_url, session, username, password)
                    if not result.ok:
                        errors["base"] = result.error

            if not errors:
                data = {
                    CONF_USE_GO2RTC: use_go2rtc,
                    CONF_GO2RTC_BASE_URL: base_url,
                    CONF_GO2RTC_RTSP_HOST: result.rtsp_host if (use_go2rtc and result) else None,
                    CONF_GO2RTC_USERNAME: username,
                    CONF_GO2RTC_PASSWORD: password,
                    CONF_GO2RTC_KEEP_WARM: bool(
                        user_input.get(
                            CONF_GO2RTC_KEEP_WARM, DEFAULT_GO2RTC_KEEP_WARM
                        )
                    ),
                    CONF_GO2RTC_KEEP_WARM_HIDDEN: bool(
                        user_input.get(
                            CONF_GO2RTC_KEEP_WARM_HIDDEN,
                            DEFAULT_GO2RTC_KEEP_WARM_HIDDEN,
                        )
                    ),
                }
                return self.async_create_entry(title="", data=data)

        use_go2rtc_default = entry_option_or_data(self.entry, CONF_USE_GO2RTC, False)
        go2rtc_host_default = entry_option_or_data(
            self.entry, CONF_GO2RTC_BASE_URL, "127.0.0.1"
        )
        go2rtc_username_default = entry_option_or_data(
            self.entry, CONF_GO2RTC_USERNAME, ""
        )
        go2rtc_password_default = entry_option_or_data(
            self.entry, CONF_GO2RTC_PASSWORD, ""
        )
        keep_warm_default = entry_option_or_data(
            self.entry, CONF_GO2RTC_KEEP_WARM, DEFAULT_GO2RTC_KEEP_WARM
        )
        keep_warm_hidden_default = entry_option_or_data(
            self.entry, CONF_GO2RTC_KEEP_WARM_HIDDEN, DEFAULT_GO2RTC_KEEP_WARM_HIDDEN
        )

        # NB: username/password — vol.Optional WITHOUT default. voluptuous
        # default would be back-filled into empty submit (HA frontend омит
        # пустые Optional поля) → юзер не мог бы очистить creds. Текущие
        # значения подаются через add_suggested_values_to_schema — это
        # «подсказка» в UI, но пустой submit остаётся пустым.
        schema = vol.Schema({
            vol.Optional(CONF_USE_GO2RTC, default=bool(use_go2rtc_default)): bool,
            vol.Optional(CONF_GO2RTC_BASE_URL, default=str(go2rtc_host_default)): str,
            vol.Optional(CONF_GO2RTC_USERNAME): str,
            vol.Optional(CONF_GO2RTC_PASSWORD): str,
            vol.Optional(
                CONF_GO2RTC_KEEP_WARM, default=bool(keep_warm_default)
            ): bool,
            vol.Optional(
                CONF_GO2RTC_KEEP_WARM_HIDDEN,
                default=bool(keep_warm_hidden_default),
            ): bool,
        })

        suggested_values = {
            CONF_GO2RTC_USERNAME: str(go2rtc_username_default or ""),
            CONF_GO2RTC_PASSWORD: str(go2rtc_password_default or ""),
        }

        return self.async_show_form(
            step_id="init",
            data_schema=self.add_suggested_values_to_schema(schema, suggested_values),
            errors=errors,
        )

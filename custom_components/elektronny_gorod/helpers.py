import base64
import hashlib
import math
import re
from collections.abc import Callable

# Ввод, который похож на телефон: цифры и то, чем их разделяют при записи.
_PHONE_INPUT_RE = re.compile(r"[\d\s()+\-]+")


def contains(items: list, condition: Callable) -> bool:
    return any(condition(item) for item in items)


def find(items: list, condition: Callable) -> dict | None:
    for item in items:
        if condition(item):
            return item
    return None


def append_unique(target_list, new_dict):
    existing_ids = [d['id'] for d in target_list]

    if new_dict['id'] not in existing_ids:
        target_list.append(new_dict)


def dedupe_by_id(
    items: list[dict], rank: Callable[[dict], int] | None = None
) -> list[dict]:
    """Keep one item per `id`, in the order of first appearance.

    Without `rank` the first item wins. With `rank` the item with the lowest
    rank wins and takes the place of the first one, so the winner does not
    depend on which source or place listed the `id` first.
    """
    best: dict[str, dict] = {}
    for item in items:
        item_id = str(item.get("id"))
        if not item_id:
            continue
        current = best.get(item_id)
        if current is None or (rank is not None and rank(item) < rank(current)):
            best[item_id] = item
    return list(best.values())


def normalize_login(typed: str) -> str:
    """Логин для оператора: телефон — десятью цифрами, договор — как введён.

    Так делает приложение (static 9.12.0): из телефона вырезается всё, кроме
    цифр; 10 цифр без ведущих 7/8 и 11 цифр с ведущей 7 или 8 — российский
    номер, в путь и тело уходят его последние 10 цифр (HAR:
    `/auth/v2/login/{10 цифр}`). Поле формы одно на телефон и номер договора,
    а договор входит паролем по своему номеру (HAR password-flow), поэтому
    всё, что телефоном не выглядит, уходит без изменений.
    """
    login = typed.strip()
    if not _PHONE_INPUT_RE.fullmatch(login):
        return login
    digits = re.sub(r"\D", "", login)
    if len(digits) == 10 and digits[0] not in "78":
        return digits
    if len(digits) == 11 and digits[0] in "78":
        return digits[1:]
    return login


def hash_password(password: str) -> str:
    password_bytes = password.encode("utf-8")
    sha1_hash = hashlib.sha1(password_bytes).digest()
    base64_encoded = base64.b64encode(sha1_hash).decode("utf-8")
    return base64_encoded


def hash_password_timestamp(login: str, password: str, time: str) -> str:
    prefix = "DigitalHomeNTKpassword"
    secret = "789sdgHJs678wertv34712376"
    raw_string = f"{prefix}{login}{password}{time}{secret}"
    md5_encoded = hashlib.md5(raw_string.encode()).hexdigest()
    return md5_encoded


def capped_exponential_backoff(
    step: int,
    initial: float,
    maximum: float,
    *,
    max_exponent: int | None = None,
) -> float:
    """Compute `min(initial * 2**step, maximum)` without float overflow."""
    cap = (
        max(0, math.ceil(math.log2(maximum / initial)))
        if max_exponent is None
        else max(0, max_exponent)
    )
    exponent = min(max(step, 0), cap)
    return min(initial * 2**exponent, maximum)

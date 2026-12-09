/** WS-команда подписки на звук: тип и параметры (например, `test_call_id` учебного вызова). */
export interface WsCommand {
  type: string;
  [param: string]: unknown;
}

/** Микрофон живого вызова. */
export const UPLINK_COMMAND: WsCommand = { type: "elektronny_gorod/intercom_uplink" };
/** Голос гостя живого вызова. */
export const DOWNLINK_COMMAND: WsCommand = { type: "elektronny_gorod/intercom_downlink" };

/** Равенство команд по содержимому, независимо от порядка ключей (значения — скаляры). */
export function sameCommand(a: WsCommand, b: WsCommand): boolean {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && Object.is(a[k], b[k]));
}

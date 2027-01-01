// 模拟仅引入 bot 和 core 的下游 TypeScript 项目，编译时没有 DOM 或 Node 类型。
import type {
  BotMode, KvStore, TelegramChatCfg, TelegramMeta, TelegramSendFn,
  TelegramTypesetReq, TelegramTypesetRes,
} from "../src/bot";
import { createTelegramHandler } from "../src/bot/service";
import { chatKey, createTelegramChatCfgStore } from "../src/bot/store";
import type { Option } from "../src/core";
import { defaultSettings } from "../src/core/models/default-setting";

export function createConsumer(send: TelegramSendFn) {
  const store: KvStore<TelegramChatCfg> = createTelegramChatCfgStore();
  const handle = createTelegramHandler(send, { maxChunkLen: 200 });

  return async (meta: TelegramMeta, text: string, mode?: BotMode): Promise<TelegramTypesetRes> => {
    const key = chatKey(meta);
    const saved = key ? store.get(key) : undefined;
    const opt: Partial<Option> = saved?.opt ?? { ...defaultSettings, insertIndent: false };
    const req: TelegramTypesetReq = { text, meta, mode: mode ?? saved?.mode, opt };
    const result = await handle(req);
    if (key && result.ok) {
      store.set(key, { mode: result.usedMode, opt: result.usedOpt, updatedAt: Date.now() });
    }
    return result;
  };
}

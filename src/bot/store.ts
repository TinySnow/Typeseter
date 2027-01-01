/**
 * Bot 侧状态存储工具：
 * - 提供有上限 + TTL 的内存存储，避免聊天会话无限增长导致内存泄漏；
 * - 与具体 Telegram 框架解耦，调用方可替换为 Redis/数据库实现。
 */

import type { Option } from "../core/models/option";
import type { BotMode, TelegramMeta } from "./types";

type LruTtlStoreOpt = {
  maxEntries?: number;
  ttlMs?: number;
  now?: () => number;
};

type StoreEntry<T> = {
  value: T;
  ts: number;
};

type KvStore<T> = {
  get: (key: string) => T | undefined;
  set: (key: string, value: T) => void;
  delete: (key: string) => void;
  clear: () => void;
  sweep: () => number;
  size: () => number;
};

type TelegramChatCfg = {
  mode?: BotMode;
  preview?: boolean;
  opt?: Partial<Option>;
  updatedAt: number;
};

const DEF_MAX = 5000;
const DEF_TTL = 30 * 24 * 60 * 60 * 1000;

function positiveInteger(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? Math.max(1, Math.floor(value)) : fallback;
}

function createLruTtlStore<T>(opt?: LruTtlStoreOpt): KvStore<T> {
  const maxEntries = positiveInteger(opt?.maxEntries, DEF_MAX);
  const ttlMs = positiveInteger(opt?.ttlMs, DEF_TTL);
  const now = opt?.now ?? Date.now;
  const map = new Map<string, StoreEntry<T>>();

  // 所有时间戳的下界。删除或刷新旧条目可能让下界偏早，只会多触发一次检查。
  let earliest = Infinity;

  function touch(key: string, value: T, ts: number) {
    map.delete(key);
    map.set(key, { value, ts });
    earliest = Math.min(earliest, ts);
  }

  function get(key: string): T | undefined {
    const item = map.get(key);
    if (!item) return undefined;

    const ts = now();
    if (ts - item.ts > ttlMs) {
      map.delete(key);
      return undefined;
    }

    touch(key, item.value, ts);
    return item.value;
  }

  function set(key: string, value: T): void {
    touch(key, value, now());
    sweep();
  }

  function sweep(): number {
    const before = map.size;
    const ts = now();
    // 不要求注入的时钟单调递增，也不假定 LRU 顺序就是时间戳顺序。
    if (ts - earliest > ttlMs) {
      earliest = Infinity;
      for (const [key, item] of map) {
        if (ts - item.ts > ttlMs) map.delete(key);
        else earliest = Math.min(earliest, item.ts);
      }
    }

    while (map.size > maxEntries) {
      const oldest = map.keys().next();
      if (oldest.done) break;
      map.delete(oldest.value);
    }
    return before - map.size;
  }

  return {
    get,
    set,
    delete(key) { map.delete(key); },
    clear() {
      map.clear();
      earliest = Infinity;
    },
    sweep,
    size: () => map.size,
  };
}

/**
 * 从 meta 生成 chat 级 key。
 * chatId 缺失时返回 null（调用方可降级为无状态模式）。
 */
function chatKey(meta?: TelegramMeta): string | null {
  if (meta?.chatId == null) {
    return null;
  }
  return `chat:${String(meta.chatId)}`;
}

function createTelegramChatCfgStore(opt?: LruTtlStoreOpt): KvStore<TelegramChatCfg> {
  return createLruTtlStore<TelegramChatCfg>(opt);
}

export type { KvStore, LruTtlStoreOpt, TelegramChatCfg };
export { createLruTtlStore, createTelegramChatCfgStore, chatKey };

/**
 * Telegram 适配层服务：
 * - 只负责请求归一化、调用 core 排版、返回统一结果；
 * - 不绑定 grammy 或任何传输层，便于后续迁移到 bot/CLI/可执行文件。
 */

import { defaultSettings } from "../core/models/default-setting";
import type { Option } from "../core/models/option";
import { typeset } from "../core/typeset";
import { typesetMarkdown } from "../core/markdown-typeset";
import { normalizeChunkLen, splitTelegramText } from "./text";
import type {
  TelegramHandlerOpt,
  TelegramSendFn,
  TelegramTypesetReq,
  TelegramTypesetRes,
} from "./types";

function typesetForTelegram(req: TelegramTypesetReq): TelegramTypesetRes {
  const usedMode = req.mode === "markdown" ? "markdown" : "plain";
  const meta = req.meta;
  const input = req.text.trim();
  if (!input) return { ok: false, error: "输入为空", usedMode, meta };

  try {
    const usedOpt = normalizeOpt(req.opt);
    const output = usedMode === "markdown"
      ? typesetMarkdown(input, usedOpt, req.preview === true)
      : typeset(input, usedOpt);
    return { ok: true, output, usedMode, usedOpt, meta };
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : "unknown error";
    return { ok: false, error, usedMode, meta };
  }
}

/**
 * 预留给 grammy/telegraf 等框架的薄适配器。
 * 调用方只需要提供“如何发送消息”，这里统一封装排版与错误文案。
 */
function createTelegramHandler(send: TelegramSendFn, opt?: TelegramHandlerOpt) {
  const splitLongText = opt?.splitLongText !== false;
  const chunkLen = normalizeChunkLen(opt?.maxChunkLen);

  return async (req: TelegramTypesetReq): Promise<TelegramTypesetRes> => {
    const res = typesetForTelegram(req);
    const text = res.ok ? res.output : `排版失败：${res.error}`;
    const chunks = splitLongText ? splitTelegramText(text, chunkLen) : [text];

    for (const chunk of chunks) {
      await send(req.meta, chunk);
    }

    return res;
  };
}

/** 保持历史校验范围，允许用 -1 选择自定义段落分隔符。 */
function normalizeOpt(opt?: Partial<Option>): Option {
  const next = { ...defaultSettings, ...opt };
  if (!Number.isFinite(next.lineGap) || next.lineGap < -1) {
    next.lineGap = defaultSettings.lineGap;
  }
  if (typeof next.customedLineBreaker !== "string") {
    next.customedLineBreaker = defaultSettings.customedLineBreaker;
  }
  return next;
}

export { typesetForTelegram, createTelegramHandler };

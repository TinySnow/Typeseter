/**
 * Telegram 文本工具：
 * - 处理单条消息长度上限（4096）；
 * - 优先在换行处分片，减少阅读割裂。
 */

const TG_TEXT_LIMIT = 4096;
const DEF_CHUNK_LEN = 3900;

function normalizeChunkLen(maxLen?: number): number {
  if (maxLen === undefined || !Number.isFinite(maxLen)) return DEF_CHUNK_LEN;
  return Math.min(TG_TEXT_LIMIT, Math.max(200, Math.floor(maxLen)));
}

function splitTelegramText(text: string, maxLen?: number): string[] {
  const limit = normalizeChunkLen(maxLen);
  const half = Math.floor(limit / 2);
  const chunks: string[] = [];
  let start = 0;

  while (start + limit < text.length) {
    // 仅在当前窗口的后半段找换行，避免长单行文本反复回扫到开头。
    const offset = text.slice(start + half, start + limit).lastIndexOf("\n");
    const end = start + (offset < 0 ? limit : half + offset + 1);
    chunks.push(text.slice(start, end));
    start = end;
  }
  chunks.push(text.slice(start));
  return chunks;
}

export { TG_TEXT_LIMIT, normalizeChunkLen, splitTelegramText };

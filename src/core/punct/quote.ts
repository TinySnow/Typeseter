/**
 * 引号转换：英文单双引号 -> 中文引号。
 *
 * 设计要点：
 * - 使用跨段状态，支持“长对话跨多段只在最后一段闭合”的中文写法；
 * - 对 ASCII 单词内部撇号（don't / rock'n'roll）保持不变；
 * - 结合前后文标点启发式判定开/闭引号。
 */

import { mapP } from "./shared";
import type { Paras } from "./types";

type QState = {
  dOpen: boolean;
  sOpen: boolean;
};

const OPEN_PREV = new Set<string>([
  "(",
  "[",
  "{",
  "<",
  "（",
  "【",
  "《",
  "「",
  "『",
  "“",
  "‘",
  ":",
  "：",
  ",",
  "，",
  ";",
  "；",
  "、",
  "-",
  "—",
]);

const CLOSE_NEXT = new Set<string>([
  ")",
  "]",
  "}",
  ">",
  "）",
  "】",
  "》",
  "」",
  "』",
  ",",
  "，",
  ".",
  "。",
  ";",
  "；",
  ":",
  "：",
  "!",
  "！",
  "?",
  "？",
  "、",
  "…",
  "—",
  "”",
  "’",
]);

function enQ2CnQ(on: boolean, paras: Paras): Paras {
  if (!on) return paras;

  const state: QState = { dOpen: false, sOpen: false };
  return mapP(paras, (line) => fixLineQuotes(line, state));
}

function fixLineQuotes(line: string, state: QState): string {
  let out = "";
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch !== '"' && ch !== "'") {
      out += ch;
      continue;
    }

    // 仅保留字母或数字之间的撇号。与中英文间距规则不同，下划线不算单词字符。
    if (ch === "'" && isAlphaNumeric(line[i - 1]) && isAlphaNumeric(line[i + 1])) {
      out += ch;
      continue;
    }

    const key = ch === '"' ? "dOpen" : "sOpen";
    const prev = adjacentChar(line, i, -1);
    const next = adjacentChar(line, i, 1);
    const opens = prev === null || OPEN_PREV.has(prev);
    const closes = next === null || CLOSE_NEXT.has(next);
    // 上下文有歧义时，沿用跨段落的开闭状态。
    const open = opens === closes ? !state[key] : opens;
    state[key] = open;
    if (ch === '"') {
      out += open ? "“" : "”";
    } else {
      out += open ? "‘" : "’";
    }
  }
  return out;
}

function isAlphaNumeric(ch: string | undefined): boolean {
  return ch !== undefined && /[a-zA-Z0-9]/.test(ch);
}

/** 引号上下文仅跳过半角空格、制表符和换行，保留全角缩进的语义。 */
function adjacentChar(line: string, index: number, step: 1 | -1): string | null {
  for (let i = index + step; i >= 0 && i < line.length; i += step) {
    if (!/[ \t\r\n]/.test(line[i])) return line[i];
  }
  return null;
}

export { enQ2CnQ };

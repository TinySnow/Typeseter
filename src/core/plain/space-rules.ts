import type { Option } from "../models/option";
import { isAsciiWord, isCnPunc, isDigit, isHan, isWs, skipWs } from "../chars";
import { mapP } from "./shared";
import type { Rule } from "./types";

/** 删除空段。 */
const rmBlankRule: Rule = {
  id: "deleteBlankLines",
  apply: (paras, opt) => {
    if (!opt.deleteBlankLines || opt.preserveBlankLines) {
      return paras;
    }
    return paras.filter((s) => s !== null);
  },
};

/** 段首缩进（两个全角空格）。 */
const insIndentRule: Rule = {
  id: "insertIndent",
  apply: (paras, opt) => {
    if (!opt.insertIndent) {
      return paras;
    }
    let firstSkipped = !opt.noIndentFirstLine;
    for (let i = 0; i < paras.length; i += 1) {
      const s = paras[i];
      if (s != null) {
        if (!firstSkipped) {
          firstSkipped = true;
          continue;
        }
        paras[i] = `　　${s}`;
      }
    }
    return paras;
  },
};

/**
 * 核心扫描规则：
 * - 删除中文相关空白（按开关）
 * - 拉丁标点按中文上下文转换（按开关）
 * - 中英文边界插入空格（按开关）
 * - 百分号后空格（按开关）
 */
const coreRule: Rule = {
  id: "coreNormalize",
  apply: (paras, opt) => mapP(paras, (line) => normalizeLine(line, opt)),
};

/** 按原文判断空白和标点上下文，避免刚插入或替换的字符影响后续规则。 */
function normalizeLine(line: string, opt: Option): string {
  let out = "";
  let previous: string | null = null;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (isWs(ch)) {
      const end = skipWs(line, i);
      if (!dropWhitespace(previous, line[end] ?? null, opt)) out += line.slice(i, end);
      i = end - 1;
      continue;
    }
    previous = ch;

    // 省略号优先于单个句点。
    if (opt.fixPunctuation && opt.dots2ellipsis && line.startsWith("...", i)) {
      out += "……";
      while (line[i + 1] === ".") i += 1;
      continue;
    }

    const replacement = opt.fixPunctuation && mapLatPunc(ch, opt);
    if (replacement && i > 0) {
      const end = skipWs(line, i + 1);
      if (isHan(line[i - 1]) || isHan(line[end] ?? null)) {
        out += replacement;
        i = end - 1;
        continue;
      }
    }

    out += ch;
    const next = line[i + 1] ?? null;
    if (opt.fixOthers && opt.insertSpaceAfterPercentSign && ch === "%" && isHan(next)) {
      out += " ";
    } else if (opt.insertSpaceInChineseAndEnglish && next && shouldInsCnEnSp(ch, next)) {
      out += " ";
    }
  }

  return opt.fixPunctuation && opt.dot ? recoverListDotPrefix(out) : out;
}

function dropWhitespace(left: string | null, right: string | null, opt: Option): boolean {
  if (!left || !right) return false;
  if (opt.deleteSpaceInChineseCharacter && isHan(left) && isHan(right)) return true;
  return opt.deleteSpaceBetweenChineseCharactersAndChinesePunctuations && (
    (isHan(left) && isCnPunc(right)) || (isCnPunc(left) && isHan(right))
  );
}

function mapLatPunc(ch: string, opt: Option): string | null {
  if (ch === "," && opt.comma) {
    return "，";
  }
  if (ch === "." && opt.dot) {
    return "。";
  }
  if (ch === ":" && opt.colon) {
    return "：";
  }
  if (ch === "?" && opt.questionMark) {
    return "？";
  }
  if (ch === "!" && opt.bang) {
    return "！";
  }
  if (ch === ";" && opt.semicolon) {
    return "；";
  }
  return null;
}

function shouldInsCnEnSp(left: string, right: string): boolean {
  return (
    (isHan(left) && isAsciiWord(right)) ||
    (isAsciiWord(left) && isHan(right))
  );
}

/** 恢复段首编号的句点，包括多级编号，如 1.2.3。 */
function recoverListDotPrefix(line: string): string {
  let p = skipWs(line, 0);
  if (!isDigit(line[p] ?? null)) {
    return line;
  }

  while (p < line.length && isDigit(line[p])) {
    p += 1;
  }

  while (p < line.length && line[p] === ".") {
    let q = p + 1;
    if (q >= line.length || !isDigit(line[q])) {
      break;
    }
    while (q < line.length && isDigit(line[q])) {
      q += 1;
    }
    p = q;
  }

  if (p < line.length && line[p] === "。") {
    return `${line.slice(0, p)}. ${line.slice(p + 1)}`;
  }

  return line;
}

export { rmBlankRule, insIndentRule, coreRule };

import { initGuard, type GuardState, type GuardReason } from "./shared";

type MarkdownLine = { raw: string; reason: GuardReason | null };
type BlockKind = "blank" | "protected" | "table" | "list" | "blockquote" | "standalone";

/** 同一次扫描记录保护原因和段落分隔。人工插入的空行不会改变围栏或注释状态。 */
function prepareLines(lines: string[], autoBlank: boolean): MarkdownLine[] {
  const result: MarkdownLine[] = [];
  const guard = initGuard();
  let previous: BlockKind = "blank";

  for (const [index, raw] of lines.entries()) {
    const reason = lineGuard(raw, guard);
    if (autoBlank) {
      const kind = blockKind(raw, reason, previous, lines[index + 1] ?? "");
      const sameBlock = previous === kind && kind !== "standalone";
      if (previous !== "blank" && kind !== "blank" && !sameBlock) {
        result.push({ raw: "", reason: null });
      }
      previous = kind;
    }
    result.push({ raw, reason });
  }
  return result;
}

function blockKind(
  line: string,
  reason: GuardReason | null,
  previous: BlockKind,
  next: string
): BlockKind {
  if (!line.trim()) return "blank";
  if (reason === "table-separator") return "table";
  if (reason) return "protected";
  if (line.includes("|") && (previous === "table" || isTableSep(next))) return "table";
  if (isList(line)) return "list";
  if (isBlockquote(line)) return "blockquote";
  return "standalone";
}

// 段首缩进要兼容已有全角空格，结构规范化阶段只识别标准的半角缩进。
function isHeading(line: string): boolean {
  return /^[ \t]{0,3}　*#{1,6}(?:\s|$)/.test(line);
}

function isList(line: string): boolean {
  return /^\s{0,3}(?:[-+*]|\d+[.)])\s+/.test(line);
}

function isBlockquote(line: string): boolean {
  return /^\s{0,3}>/.test(line);
}

function isStructuralLine(line: string, previous = "", next = ""): boolean {
  if (isList(line) || isBlockquote(line)) return true;
  const trimmed = line.trim();
  if (/^([*_\-])\s*\1\s*\1(?:\s*\1)*$/.test(trimmed)) return true;

  // 判定缩进时还要保护无表头的连续表格行。
  return trimmed.includes("|") && (
    trimmed.startsWith("|") || isTableSep(trimmed) || previous.includes("|") || next.includes("|")
  );
}

function lineGuard(line: string, state: GuardState): GuardReason | null {
  if (state.fence.inFence) {
    if (isFenceClose(line, state.fence.fenceChar, state.fence.fenceLen)) {
      state.fence.inFence = false;
      state.fence.fenceChar = "";
      state.fence.fenceLen = 0;
      return "fence-close";
    }
    return "fence-body";
  }

  if (state.comment.inComment) {
    if (line.includes("-->")) {
      state.comment.inComment = false;
      return "html-comment-close";
    }
    return "html-comment-body";
  }

  const opener = getFenceOpen(line);
  if (opener) {
    state.fence.inFence = true;
    state.fence.fenceChar = opener.char;
    state.fence.fenceLen = opener.len;
    return "fence-open";
  }

  if (line.includes("<!--")) {
    if (!line.includes("-->")) {
      state.comment.inComment = true;
    }
    return "html-comment";
  }

  if (isTableSep(line)) {
    return "table-separator";
  }

  return null;
}

function getFenceOpen(line: string): { char: "`" | "~"; len: number } | null {
  const m = line.match(/^\s*([`~]{3,})/);
  if (!m) {
    return null;
  }

  const token = m[1];
  const char = token[0] as "`" | "~";
  return { char, len: token.length };
}

function isFenceClose(line: string, char: "`" | "~" | "", len: number): boolean {
  if (!char || len <= 0) {
    return false;
  }

  const escaped = char === "`" ? "`" : "~";
  return new RegExp(`^\\s*${escaped}{${len},}\\s*$`).test(line);
}

function isTableSep(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) {
    return false;
  }

  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(trimmed);
}

export { lineGuard, prepareLines, isHeading, isStructuralLine };

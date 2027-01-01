import { lineGuard } from "./line-guard";
import { initGuard } from "./shared";

type MarkdownNormalizeSwitches = {
  trimTrailingSpaces: boolean;
  headingSpaceAfterHash: boolean;
  headingSingleSpaceAfterHash: boolean;
  blankLineAroundHeadings: boolean;
  listMarkerSpace: boolean;
  blankLineAroundFences: boolean;
  blankLineAroundLists: boolean;
  ensureSingleTrailingNewline: boolean;
  collapseBlankLines: boolean;
};

/** 行内修正完成后再决定结构空行，避免漏掉刚补上空格的标题和列表。 */
function applyMarkdownNormalizeRules(text: string, opt: MarkdownNormalizeSwitches): string {
  const guard = initGuard();
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const protectedLines = lines.map((line) => lineGuard(line, guard) !== null);

  for (let i = 0; i < lines.length; i += 1) {
    if (protectedLines[i]) continue;
    let line = normalizeHeading(lines[i], opt);
    if (opt.listMarkerSpace) line = normalizeListMarker(line);
    if (opt.trimTrailingSpaces) line = line.replace(/[ \t]+$/, "");
    lines[i] = line;
  }

  const spaced = fixStructuralBlankLines(lines, protectedLines, opt);
  const result = (opt.collapseBlankLines ? collapseConsecutiveBlankLines(spaced) : spaced).join("\n");
  return opt.ensureSingleTrailingNewline ? result.replace(/\n*$/, "\n") : result;
}

function normalizeHeading(line: string, opt: MarkdownNormalizeSwitches): string {
  if (opt.headingSpaceAfterHash) {
    const match = line.match(/^(\s{0,3}#{1,6})([^#\s].*)$/);
    if (match) return `${match[1]} ${match[2]}`;
  }
  return opt.headingSingleSpaceAfterHash
    ? line.replace(/^(\s{0,3}#{1,6})[ \t]{2,}(\S.*)$/, "$1 $2")
    : line;
}

function normalizeListMarker(line: string): string {
  const match = line.match(/^([ \t]{0,3})([-+*]|\d+[.)])(\S.*)$/);
  if (!match) {
    return line.replace(/^([ \t]{0,3}(?:[-+*]|\d+[.)]))[ \t]{2,}(\S.*)$/, "$1 $2");
  }

  const [, indent, marker, content] = match;
  // *斜体* 和 **加粗** 的第一个词里也有星号。
  if (marker === "*" && /^\S*\*/.test(content)) return line;
  return `${indent}${marker} ${content}`;
}

function fixStructuralBlankLines(
  lines: string[],
  protectedLines: boolean[],
  opt: MarkdownNormalizeSwitches
): string[] {
  const out: string[] = [];
  for (const [index, line] of lines.entries()) {
    // 围栏标记本身受保护，仍参与既有的空行规则。
    const aroundFence = opt.blankLineAroundFences && /^\s*([`~])\1{2,}/.test(line);
    const aroundHeading = opt.blankLineAroundHeadings && !protectedLines[index]
      && /^[ \t]{0,3}#{1,6}(?:\s|$)/.test(line);
    const aroundList = opt.blankLineAroundLists && !protectedLines[index] && isListLine(line);

    function needsBlank(neighbor: string | undefined): boolean {
      if (!neighbor?.trim()) return false;
      return aroundHeading || aroundFence ||
        (aroundList && !isListLine(neighbor) && !/^\s{2,}\S/.test(neighbor));
    }

    if (needsBlank(out[out.length - 1])) out.push("");
    out.push(line);
    if (needsBlank(lines[index + 1])) out.push("");
  }
  return out;
}

function isListLine(line: string): boolean {
  return /^[ \t]{0,3}(?:[-+*]|\d+[.)])\s+/.test(line);
}

function collapseConsecutiveBlankLines(lines: string[]): string[] {
  let previousBlank = false;
  return lines.map((line) => {
    const blank = !line.trim();
    const result = blank ? (previousBlank ? "<br />" : "") : line;
    previousBlank = blank;
    return result;
  });
}

export { applyMarkdownNormalizeRules };
export type { MarkdownNormalizeSwitches };

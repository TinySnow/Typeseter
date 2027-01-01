import type { Option } from "./models/option";
import { fmtMdLine } from "./markdown/inline";
import { isHeading, isStructuralLine, prepareLines } from "./markdown/line-guard";
import { applyMarkdownNormalizeRules, type MarkdownNormalizeSwitches } from "./markdown/normalize";
import { keepWrap, safeMdOpt, stripKeep } from "./markdown/shared";

/** 先识别受保护的行，再做行内排版。预览保留 KEEP 标记并跳过结构规范化。 */
function typesetMarkdown(text: string, opt: Option, preview = false): string {
  const autoBlank = opt.mdAutoBlankLines && !opt.preserveBlankLines;
  const lines = prepareLines(stripKeep(text).split("\n"), autoBlank);
  const inlineOpt = safeMdOpt(opt);
  const out: string[] = [];
  let skipFirstIndent = opt.noIndentFirstLine;

  for (const [index, { raw, reason }] of lines.entries()) {
    if (reason) {
      out.push(keepWrap(raw, reason, preview));
      continue;
    }

    let formatted = fmtMdLine(raw, inlineOpt, preview);
    if (isHeading(raw)) {
      if (opt.mdIndentParagraphs) formatted = formatted.replace(/^([ \t]{0,3})　+/, "$1");
    } else if (raw.trim() && !isStructuralLine(raw, out[index - 1], lines[index + 1]?.raw)) {
      // 保留缩进代码的原有空白。只有普通正文段落才消耗首段免缩进机会。
      if (!/^(?: {4}|\t)/.test(raw)) formatted = formatted.replace(/^[ \t\u3000]+/, "");
      if (opt.mdIndentParagraphs && !skipFirstIndent && !formatted.startsWith("　　")) {
        formatted = "　　" + formatted;
      }
      if (formatted.trim()) skipFirstIndent = false;
    }
    out.push(formatted);
  }

  const result = out.join("\n");
  if (preview) return result;

  const switches = normalizeSwitches(opt);
  return Object.values(switches).some(Boolean)
    ? applyMarkdownNormalizeRules(result, switches)
    : result;
}

function normalizeSwitches(opt: Option): MarkdownNormalizeSwitches {
  return {
    trimTrailingSpaces: opt.mdTrimTrailingSpaces,
    headingSpaceAfterHash: opt.mdHeadingSpaceAfterHash,
    headingSingleSpaceAfterHash: opt.mdHeadingSingleSpaceAfterHash,
    blankLineAroundHeadings: opt.mdBlankLineAroundHeadings,
    listMarkerSpace: opt.mdListMarkerSpace,
    blankLineAroundFences: opt.mdBlankLineAroundFences,
    blankLineAroundLists: opt.mdBlankLineAroundLists,
    ensureSingleTrailingNewline: opt.mdEnsureSingleTrailingNewline,
    collapseBlankLines: opt.mdCollapseBlankLines,
  };
}

export { typesetMarkdown };


import type { Paras, Rule } from "./types";

const titleAuthorRule: Rule = {
  id: "insertTitleAuthorBlanks",
  apply: (paras, opt) => {
    if (!opt.insertBlankAfterTitle && !opt.insertBlankAfterAuthor) {
      return paras;
    }

    const out: Paras = [];
    let position = 0;
    for (const line of paras) {
      out.push(line);
      if (line == null) continue;
      position += 1;
      if ((position === 1 && opt.insertBlankAfterTitle) ||
          (position === 2 && opt.insertBlankAfterAuthor)) {
        out.push(null);
      }
    }

    return out;
  },
};

const lineGapRule: Rule = {
  id: "insertLineGap",
  apply: (paras, opt) => {
    const gap = opt.lineGap;
    if (gap === 0 || paras.length === 0 || opt.preserveBlankLines) {
      return paras;
    }

    const useCustom = gap === -1;
    const fillVal = useCustom ? opt.customedLineBreaker : "";
    const fillCnt = useCustom ? 1 : gap;
    const out: Paras = [];

    for (let i = 0; i < paras.length; i += 1) {
      out.push(paras[i]);
      if (i === paras.length - 1) {
        continue;
      }
      for (let j = 0; j < fillCnt; j += 1) {
        out.push(fillVal);
      }
    }

    return out;
  },
};

export { titleAuthorRule, lineGapRule };

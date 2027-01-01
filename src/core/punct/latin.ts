import { isHan } from "../chars";
import { mapP } from "./shared";
import type { Paras } from "./types";

/** 记录最近一个汉字的位置，嵌套括号闭合时无需重复扫描内部文本。 */
function enBr2CnBr(on: boolean, paras: Paras): Paras {
  if (!on) return paras;

  return mapP(paras, (line) => {
    if (!line.includes("(")) return line;
    const chars = Array.from(line);
    const stack: number[] = [];
    let lastHan = -1;

    for (let i = 0; i < chars.length; i += 1) {
      const ch = chars[i];
      if (ch === "(") {
        stack.push(i);
      } else if (ch === ")") {
        const open = stack.pop();
        if (open !== undefined && open < lastHan) {
          chars[open] = "（";
          chars[i] = "）";
        }
      } else if (isHan(ch)) {
        lastHan = i;
      }
    }
    return chars.join("");
  });
}

export { enBr2CnBr };

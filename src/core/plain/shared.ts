import type { Paras } from "./types";

/** 原地变换非空段落，空行占位符保持原样。 */
function mapP(paras: Paras, fn: (s: string) => string): Paras {
  for (let i = 0; i < paras.length; i += 1) {
    const s = paras[i];
    if (s != null) {
      paras[i] = fn(s);
    }
  }
  return paras;
}

function toParas(text: string): Paras {
  return text.split("\n").map((line) => line.trim() || null);
}

function fromParas(paras: Paras): string {
  return paras.join("\n");
}

export { mapP, toParas, fromParas };

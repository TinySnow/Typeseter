import type { Option } from "./models/option";
import { fromPs, runPlain, toPs } from "./flow";

/** 纯文本排版入口，规则顺序由 runPlain 维护。 */
const typeset = (text: string, opt: Option): string => fromPs(runPlain(toPs(text), opt));

export { typeset };

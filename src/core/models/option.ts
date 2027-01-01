/**
 * 排版配置结构定义。
 */

interface Option {
  insertIndent: boolean;

  lineGap: number;
  customedLineBreaker: string;

  deleteBlankLines: boolean;

  deleteSpaceBetweenChineseCharactersAndChinesePunctuations: boolean;

  deleteSpaceInChineseCharacter: boolean;

  insertSpaceInChineseAndEnglish: boolean;

  fixPunctuation: boolean;
  comma: boolean;
  dots2ellipsis: boolean;
  dot: boolean;
  colon: boolean;
  bang: boolean;
  questionMark: boolean;
  semicolon: boolean;
  enQuotes2CnQuotes: boolean;
  guillemet: boolean;
  chineseDash: boolean;
  chineseCommasFold: boolean;
  chineseDotsFold: boolean;
  chineseEllipsisesFold: boolean;
  englishBrackets2ChineseBrackets: boolean;

  mdIndentParagraphs: boolean;
  mdStyleSpacing: boolean;
  mdAutoBlankLines: boolean;
  mdTrimTrailingSpaces: boolean;
  mdHeadingSpaceAfterHash: boolean;
  mdHeadingSingleSpaceAfterHash: boolean;
  mdBlankLineAroundHeadings: boolean;
  mdListMarkerSpace: boolean;
  mdBlankLineAroundFences: boolean;
  mdBlankLineAroundLists: boolean;
  mdEnsureSingleTrailingNewline: boolean;

  fixOthers: boolean;
  insertSpaceAfterPercentSign: boolean;
  preserveBlankLines: boolean;
  noIndentFirstLine: boolean;
  insertBlankAfterTitle: boolean;
  insertBlankAfterAuthor: boolean;
  mdCollapseBlankLines: boolean;
}

export type { Option };

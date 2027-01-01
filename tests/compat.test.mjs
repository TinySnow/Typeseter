import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSources } from "../scripts/compile.mjs";

const { bot, core, cli, service, store, text, plain, markdown, consumer } = loadSources({
  bot: "src/bot/index",
  core: "src/core/index",
  cli: "src/bin/entry",
  service: "src/bot/service",
  store: "src/bot/store",
  text: "src/bot/text",
  plain: "src/core/typeset",
  markdown: "src/core/markdown-typeset",
  consumer: "tests/telegram-consumer",
});
const meta = { chatId: 0, userId: 42, messageId: "test" };

test("目录入口和直接导入提供相同的函数", () => {
  for (const exported of [service, store, text]) {
    for (const [key, value] of Object.entries(exported)) assert.equal(bot[key], value);
  }
  assert.equal(core.typeset, plain.typeset);
  assert.equal(core.typesetMarkdown, markdown.typesetMarkdown);
  assert.deepEqual(core.defaultSettings, { ...core.defaultPlainSettings, ...core.defaultMarkdownSettings });
});

test("Telegram 合并选项、去掉首尾空白，并保留原始请求和默认配置", () => {
  const opt = Object.freeze({ insertIndent: false, lineGap: -1, customedLineBreaker: "--" });
  const defaults = { ...core.defaultSettings };
  const result = bot.typesetForTelegram({ text: "  中文ABC,测试.\n第二行  ", opt, meta });
  assert.deepEqual(result, {
    ok: true, output: "中文 ABC，测试。\n--\n第二行", usedMode: "plain",
    usedOpt: { ...defaults, ...opt }, meta,
  });
  assert.equal(result.meta, meta);
  assert.deepEqual(core.defaultSettings, defaults);
});

test("无效的模式、段间距和分隔符回退到默认值", () => {
  for (const lineGap of [-2, NaN, Infinity]) {
    const result = bot.typesetForTelegram({
      text: "中文ABC", mode: "invalid", opt: { lineGap, customedLineBreaker: null },
    });
    assert.equal(result.usedMode, "plain");
    assert.deepEqual(result.usedOpt, core.defaultSettings);
    assert.notEqual(result.usedOpt, core.defaultSettings);
    assert.equal(result.output, "　　中文 ABC");
  }
});

test("空输入的错误结构和发送文案保持一致", async () => {
  const sent = [];
  const handle = bot.createTelegramHandler((...args) => sent.push(args));
  const result = await handle({ text: "　\n  ", mode: "markdown", meta });
  assert.deepEqual(result, { ok: false, error: "输入为空", usedMode: "markdown", meta });
  assert.deepEqual(sent, [[meta, "排版失败：输入为空"]]);
});

test("Markdown 首段、保护预览与 CLI 的排版结果一致", () => {
  const input = "# 标题\n- 项目\n正文\n\n第二段";
  const opt = { ...core.defaultSettings, noIndentFirstLine: true };
  assert.equal(core.typesetMarkdown(input, opt), "# 标题\n\n- 项目\n\n正文\n\n　　第二段\n");
  const source = "正文ABC\n\n`raw中文`";
  const expected = "正文 ABC\n\n　　[[KEEP:inline-code]]`raw中文`[[/KEEP]]";
  const result = bot.typesetForTelegram({ text: source, mode: "markdown", opt, preview: true });
  assert.equal(result.output, expected);
  assert.equal(cli.runTypeset(source, opt, "markdown", true), expected);
  assert.equal(core.typesetMarkdown(expected, opt), "正文 ABC\n\n　　`raw中文`\n");
  assert.equal(cli.runTypeset(input, opt, "plain"), core.typeset(input, opt));
});

test("分片遵守长度上下限，优先在后半段的换行处切分", () => {
  assert.equal(bot.TG_TEXT_LIMIT, 4096);
  assert.equal(bot.normalizeChunkLen(), 3900);
  assert.equal(bot.normalizeChunkLen(42), 200);
  assert.equal(bot.normalizeChunkLen(5000), 4096);
  const a = "甲".repeat(150) + "\n";
  const b = "乙".repeat(200);
  assert.deepEqual(bot.splitTelegramText(a + b + "丙", 200), [a, b, "丙"]);
  assert.deepEqual(bot.splitTelegramText("", 200), [""]);
});

test("下游调用按顺序逐条 await 发送，同一聊天复用模式，不同聊天相互隔离", async () => {
  const sent = [];
  let sending = false;
  const handle = consumer.createConsumer(async (recipient, chunk) => {
    assert.equal(sending, false);
    sending = true;
    await Promise.resolve();
    sent.push([recipient, chunk]);
    sending = false;
  });
  const result = await handle(meta, "甲".repeat(450), "markdown");
  assert.equal(result.ok, true);
  assert.deepEqual(sent, bot.splitTelegramText(result.output, 200).map((chunk) => [meta, chunk]));
  assert.equal((await handle(meta, "同一聊天")).usedMode, "markdown");
  assert.equal((await handle({ chatId: "other" }, "不同聊天")).usedMode, "plain");
});

test("可以禁用分片，发送错误原样传递给调用者", async () => {
  const input = "甲".repeat(500);
  const sent = [];
  await bot.createTelegramHandler((_, value) => sent.push(value), {
    splitLongText: false, maxChunkLen: 200,
  })({ text: input });
  assert.deepEqual(sent, ["　　" + input]);
  const failure = new Error("send failed");
  const handle = bot.createTelegramHandler(async () => { throw failure; });
  await assert.rejects(handle({ text: input }), failure);
});

test("聊天键、LRU 淘汰、滑动 TTL 和显式清理", () => {
  assert.equal(bot.chatKey(meta), "chat:0");
  assert.equal(bot.chatKey(), null);
  let now = 0;
  const cache = bot.createLruTtlStore({ maxEntries: 2, ttlMs: 10, now: () => now });
  cache.set("a", 1);
  cache.set("b", 2);
  now = 5;
  assert.equal(cache.get("a"), 1);
  cache.set("c", 3);
  assert.equal(cache.get("b"), undefined);
  now = 15;
  assert.equal(cache.get("a"), 1);
  now = 16;
  assert.equal(cache.sweep(), 1);
  assert.equal(cache.size(), 1);
  now = 26;
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.size(), 0);
});

test("缓存上限适用于空字符串键，时钟回退时也能清理过期项", () => {
  let now = 100;
  const cache = bot.createLruTtlStore({ maxEntries: 2, ttlMs: 10, now: () => now });
  cache.set("", 0);
  cache.set("a", 1);
  now = 80;
  cache.set("b", 2);
  assert.equal(cache.size(), 2);
  assert.equal(cache.get(""), undefined);
  now = 95;
  assert.equal(cache.sweep(), 1);
  assert.equal(cache.get("a"), 1);
  assert.equal(cache.get("b"), undefined);
  cache.clear();
  assert.equal(cache.size(), 0);
});

test("嵌套括号、跨段引号、撇号与多级编号保留各自的上下文", () => {
  const input = "(ABC(汉)) (x(y)) (a(中文)b)\n\"开头\n中间\n结尾\"\ndon't\n1.2.3.中文50%完成...";
  assert.equal(core.typeset(input, core.defaultSettings),
    "　　（ABC（汉）） (x(y)) （a（中文）b）\n　　“开头\n　　中间\n　　结尾”\n　　don't\n　　1.2.3. 中文 50% 完成……");
});

test("预览模式区分围栏、表格分隔线和正文样式", () => {
  const input = "~~~js\n中文ABC\n~~~\n甲|乙\n---|---\n表|值\n*斜体*和**粗体**与<u>下划线</u>";
  assert.equal(core.typesetMarkdown(input, core.defaultSettings, true), [
    "[[KEEP:fence-open]]~~~js[[/KEEP]]",
    "[[KEEP:fence-body]]中文ABC[[/KEEP]]",
    "[[KEEP:fence-close]]~~~[[/KEEP]]",
    "",
    "甲|乙",
    "[[KEEP:table-separator]]---|---[[/KEEP]]",
    "表|值",
    "",
    "　　*斜体* 和 **粗体** 与 <u>下划线</u>",
  ].join("\n"));
});

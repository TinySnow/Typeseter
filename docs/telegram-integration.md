# Telegram 接入说明

把 `src/bot` 与 `src/core` 放在同一父目录下即可独立使用。这两个目录无需 Web、CLI、Vite 或 Telegram 框架。现有目录入口及文件导入路径均保留。本轮没有在这两个目录新增需要下游同步的文件。

## 选择入口

| 用途 | 入口 | 调用约定 |
| --- | --- | --- |
| 自行处理返回值 | `typesetForTelegram(req)` | 同步返回。先检查 `res.ok`，成功时读取 `output` 和 `usedOpt`，失败时读取 `error`。 |
| 交给适配层分片和发送 | `createTelegramHandler(send, options)` | 逐条等待 `send(meta, text)`。排版失败时发送错误文案，发送异常由调用方处理。 |
| 下游已有完整配置 | `typeset`、`typesetMarkdown` | 从 `src/core` 导入。调用方负责提供完整 `Option`，可从 `defaultSettings` 展开。 |

`typesetForTelegram` 会去掉消息首尾空白，默认按纯文本排版。传入 `mode: "markdown"` 可使用 Markdown 规则，`preview: true` 会在保护范围插入 KEEP 标记。`meta` 原样返回。部分配置通过 `opt` 传递，自定义段落分隔符仍使用 `lineGap: -1` 和 `customedLineBreaker`。

`splitTelegramText` 默认按 3900 个 UTF-16 代码单元分片，可设置 200 至 4096 的上限，优先在后半段换行处切分。它不解析 Telegram 实体或格式标签。使用处理器时无需再次发送返回值。

`createTelegramChatCfgStore` 默认最多保存 5000 个聊天配置，超过 30 天未访问的记录过期。读取会刷新有效期。重启进程后内存数据会丢失。

## 验证下游调用

在本仓库执行 `npm run test:compat`。其中 [模拟调用方](../tests/telegram-consumer.ts) 展示了按聊天保存配置、传递元数据和接收发送回调的方式。测试使用模拟发送函数，不访问 Telegram 服务。

## 示例（伪代码）

```ts
import { createTelegramHandler, chatKey, createTelegramChatCfgStore } from "./src/bot";

const store = createTelegramChatCfgStore({ maxEntries: 5000, ttlMs: 30 * 24 * 3600 * 1000 });

const handle = createTelegramHandler(async (meta, text) => {
  if (meta?.chatId == null) throw new Error("缺少 chatId");
  await botApi.sendMessage(meta.chatId, text);
});

async function onMessage(ctx: Ctx) {
  const key = chatKey({ chatId: ctx.chat.id });
  const cfg = key ? store.get(key) : undefined;

  const res = await handle({
    text: ctx.message.text,
    mode: cfg?.mode ?? "plain",
    preview: cfg?.preview ?? false,
    opt: cfg?.opt,
    meta: {
      chatId: ctx.chat.id,
      userId: ctx.from?.id,
      messageId: ctx.message.message_id,
    },
  });

  if (key && res.ok) {
    store.set(key, {
      mode: res.usedMode,
      preview: cfg?.preview ?? false,
      opt: res.usedOpt,
      updatedAt: Date.now(),
    });
  }
}
```

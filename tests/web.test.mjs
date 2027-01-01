import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSources } from "../scripts/compile.mjs";

const { ui, core } = loadSources({
  ui: "src/web/app/ui",
  core: "src/core/models/default-setting",
}, "ES2022,DOM,DOM.Iterable");

test("重置、切换模式和恢复配置时，勾选值与段落设置可用状态同步", (t) => {
  const inputs = new Map();
  const input = (key) => {
    if (!inputs.has(key)) inputs.set(key, {});
    return inputs.get(key);
  };
  // 只模拟设置同步函数读写的 DOM 属性。
  globalThis.document = {
    querySelector: (selector) => input(selector.match(/data-key="([^"]+)"/)[1]),
    querySelectorAll: () => [],
  };
  t.after(() => { delete globalThis.document; });
  const refs = {
    lineGapSel: {}, lineBrkInput: {}, modePreviewRow: { style: {} }, previewToggle: { style: {} },
  };
  const defaults = core.defaultSettings;
  const custom = { ...defaults, lineGap: -1, customedLineBreaker: "~" };
  const preserved = { ...custom, preserveBlankLines: true };
  const disabled = () => [
    refs.lineGapSel.disabled, refs.lineBrkInput.disabled,
    input("deleteBlankLines").disabled, input("insertIndent").disabled,
  ];

  ui.syncSettings(refs, preserved, "plain");
  assert.equal(input("preserveBlankLines").checked, true);
  assert.deepEqual(disabled(), [true, true, true, false]);
  ui.syncSettings(refs, defaults, "plain");
  assert.equal(input("preserveBlankLines").checked, false);
  assert.equal(input("deleteBlankLines").checked, true);
  assert.deepEqual(disabled(), [false, true, false, false]);

  ui.syncSettings(refs, custom, "markdown");
  ui.syncAvailability(refs, preserved, "markdown");
  ui.syncAvailability(refs, custom, "markdown");
  assert.deepEqual(disabled(), [true, true, true, true]);
  ui.syncSettings(refs, custom, "plain");
  assert.deepEqual(disabled(), [false, false, false, false]);
  assert.equal(refs.lineBrkInput.value, "~");
});

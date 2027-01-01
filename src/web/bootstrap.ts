import "./style.css";
import { defaultSettings } from "../core/models/default-setting";
import { supportsAdvancedRegex } from "../core/regex-support";
import { initRefs } from "./app/dom";
import { bindProfiles } from "./app/profiles";
import { loadCfg, saveCfg, loadMode, saveMode, loadPreview, savePreview } from "./app/storage";
import { renderSettings, syncSettings, syncAvailability } from "./app/ui";

function startWebApp() {
  const refs = initRefs();
  let cfg = loadCfg();
  let mode = loadMode();

  lockSummaryToggle(refs.modeSwitch);
  lockSummaryToggle(refs.profileToolbar);
  renderSettings((key, checked) => {
    cfg[key] = checked;
    saveCfg(cfg);
    if (key === "preserveBlankLines") syncAvailability(refs, cfg, mode);
  });
  refs.mdPreview.checked = loadPreview();
  syncSettings(refs, cfg, mode);

  bindProfiles(
    refs,
    () => ({ cfg, mode, preview: refs.mdPreview.checked }),
    (profile) => {
      cfg = { ...profile.cfg };
      mode = profile.mode;
      refs.mdPreview.checked = profile.preview;
      saveCfg(cfg);
      saveMode(mode);
      savePreview(profile.preview);
      syncSettings(refs, cfg, mode);
    }
  );

  if (!supportsAdvancedRegex()) {
    console.warn("Advanced regex is unsupported. Typeseter is running in compatibility mode.");
  }

  refs.modeSwitch.addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement | null;
    if (!target || target.name !== "typeset-mode") {
      return;
    }

    mode = target.value === "markdown" ? "markdown" : "plain";
    saveMode(mode);
    syncSettings(refs, cfg, mode);
  });

  refs.mdPreview.addEventListener("change", () => {
    savePreview(refs.mdPreview.checked);
  });

  refs.lineGapSel.addEventListener("change", () => {
    cfg.lineGap = Number(refs.lineGapSel.value);
    syncAvailability(refs, cfg, mode);
    saveCfg(cfg);
  });

  refs.lineBrkInput.addEventListener("input", () => {
    cfg.customedLineBreaker = refs.lineBrkInput.value;
    saveCfg(cfg);
  });

  refs.typesetBtn.addEventListener("click", async () => {
    const raw = refs.editor.value;
    try {
      if (mode === "plain") {
        const mod = await import("../core/typeset");
        refs.editor.value = mod.typeset(raw, cfg);
        return;
      }

      const mod = await import("../core/markdown-typeset");
      refs.editor.value = mod.typesetMarkdown(raw, cfg, refs.mdPreview.checked);
    } catch (error) {
      console.error(error);
      alert("排版失败，请打开控制台查看错误信息。\n这通常与浏览器或运行环境兼容性有关。");
    }
  });

  refs.resetBtn.addEventListener("click", () => {
    cfg = { ...defaultSettings };
    syncSettings(refs, cfg, mode);
    saveCfg(cfg);
  });

  refs.copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(refs.editor.value);
      refs.copyBtn.textContent = "已复制";
      setTimeout(() => {
        refs.copyBtn.textContent = "复制结果";
      }, 1200);
    } catch {
      refs.editor.select();
      document.execCommand("copy");
    }
  });
}

function lockSummaryToggle(node: HTMLElement) {
  const stop = (event: Event) => {
    event.stopPropagation();
  };
  node.addEventListener("click", stop);
  node.addEventListener("keydown", stop);
}

export { startWebApp };

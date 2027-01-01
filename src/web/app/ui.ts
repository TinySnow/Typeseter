/**
 * UI 渲染与状态同步：
 * - 渲染设置复选框；
 * - 同步配置、模式和段落分隔符输入框状态。
 */

import type { Option } from "../../core/models/option";
import { findSettingCheckbox, getModeRadios, mustGet } from "./dom";
import { defs, mdOffKeys } from "./defs";
import type { Mode, BoolKey, ConfigProfile } from "./types";
import type { Refs } from "./dom";

function renderSettings(onCheck: (key: BoolKey, checked: boolean) => void) {
  for (const def of defs) {
    const boxWrap = mustGet<HTMLDivElement>(def.containerId);
    const label = document.createElement("label");
    const ck = document.createElement("input");
    ck.type = "checkbox";
    ck.dataset.key = def.key;

    if (def.mdOnly) {
      label.dataset.mdOnly = "1";
      label.style.display = "none";
    }

    ck.addEventListener("change", () => {
      onCheck(def.key, ck.checked);
    });

    const parsed = parseInlineHint(def.label);
    const useInlineHint = def.containerId === "other-settings" && def.mdOnly && parsed !== null;
    const text = useInlineHint ? parsed.main : def.label;

    label.append(ck, document.createTextNode(text));
    if (useInlineHint) {
      const hint = document.createElement("span");
      hint.className = "inline-help";
      hint.textContent = "i";
      hint.title = parsed.hint;
      hint.setAttribute("aria-label", parsed.hint);
      hint.setAttribute("tabindex", "0");
      hint.addEventListener("click", (e) => {
        e.stopPropagation();
        showTooltip(hint, parsed.hint);
      });
      label.appendChild(hint);
    }
    boxWrap.appendChild(label);
  }
}

function syncSettings(refs: Refs, cfg: Option, mode: Mode) {
  for (const def of defs) {
    const ck = findSettingCheckbox(def.key);
    if (ck) ck.checked = cfg[def.key];
  }

  refs.lineGapSel.value = String(cfg.lineGap);
  refs.lineBrkInput.value = cfg.customedLineBreaker;

  for (const radio of getModeRadios()) {
    radio.checked = radio.value === mode;
  }

  const isMd = mode === "markdown";
  syncMdOnly(isMd);
  refs.modePreviewRow.style.display = isMd ? "flex" : "none";
  refs.previewToggle.style.display = isMd ? "inline-flex" : "none";
  syncAvailability(refs, cfg, mode);
}

/** 模式、保留空行和自定义间距共同决定控件是否可用。 */
function syncAvailability(refs: Refs, cfg: Option, mode: Mode) {
  const lockSpacing = mode === "markdown" || cfg.preserveBlankLines;
  refs.lineGapSel.disabled = lockSpacing;
  refs.lineBrkInput.disabled = lockSpacing || cfg.lineGap !== -1;
  for (const key of mdOffKeys) {
    const ck = findSettingCheckbox(key);
    if (ck) ck.disabled = mode === "markdown" || (key === "deleteBlankLines" && cfg.preserveBlankLines);
  }
}

function syncMdOnly(enabled: boolean) {
  const nodes = document.querySelectorAll<HTMLElement>("[data-md-only=\"1\"]");
  for (const node of nodes) {
    node.style.display = enabled ? "inline-flex" : "none";
    const ck = node.querySelector<HTMLInputElement>("input[type=\"checkbox\"]");
    if (ck) {
      ck.disabled = !enabled;
    }
  }
}

function syncProfileUi(
  profiles: ReadonlyArray<ConfigProfile>,
  selectedId: string | null,
  refs: Refs
) {
  refs.profilePanel.style.display = profiles.length > 0 ? "" : "none";

  refs.profileSelect.innerHTML = "";
  for (const profile of profiles) {
    const opt = document.createElement("option");
    opt.value = profile.id;
    opt.textContent = profile.name;
    refs.profileSelect.appendChild(opt);
  }

  const hasProfiles = profiles.length > 0;
  refs.profileApplyBtn.disabled = !hasProfiles;
  refs.profileOverwriteBtn.disabled = !hasProfiles;
  refs.profileDeleteBtn.disabled = !hasProfiles;
  refs.profileSelect.disabled = !hasProfiles;

  if (!hasProfiles) {
    refs.profileMeta.textContent = "";
    return;
  }

  const target = profiles.find((profile) => profile.id === selectedId) ?? profiles[0];
  refs.profileSelect.value = target.id;
  refs.profileMeta.textContent = `最近更新：${new Date(target.updatedAt).toLocaleString()}`;
}

function parseInlineHint(label: string): { main: string; hint: string } | null {
  const m = label.match(/^(.*?)[（(]([^）)]+)[）)]\s*$/);
  if (!m) {
    return null;
  }

  const main = m[1].trimEnd();
  const hint = m[2].trim();
  if (!main || !hint) {
    return null;
  }

  return { main, hint };
}

function showTooltip(anchor: HTMLElement, text: string) {
  const existing = document.querySelector<HTMLElement>(".inline-tooltip");
  if (existing) {
    existing.remove();
  }

  const tip = document.createElement("div");
  tip.className = "inline-tooltip";
  tip.textContent = text;

  document.body.appendChild(tip);

  const rect = anchor.getBoundingClientRect();
  const tipH = tip.offsetHeight;
  const spaceBelow = window.innerHeight - rect.bottom;
  const top = spaceBelow >= tipH + 6 ? rect.bottom + 6 : rect.top - tipH - 6;

  tip.style.position = "fixed";
  tip.style.left = `${Math.min(rect.left, window.innerWidth - tip.offsetWidth - 12)}px`;
  tip.style.top = `${Math.max(4, top)}px`;

  const dismiss = () => {
    tip.remove();
    document.removeEventListener("click", dismiss);
  };

  setTimeout(() => {
    document.addEventListener("click", dismiss);
  }, 0);

  setTimeout(() => {
    tip.remove();
    document.removeEventListener("click", dismiss);
  }, 3000);
}

export { renderSettings, syncSettings, syncAvailability, syncProfileUi };

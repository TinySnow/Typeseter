import type { Refs } from "./dom";
import { loadProfiles, saveProfiles } from "./storage";
import type { ConfigProfile, Mode } from "./types";
import { syncProfileUi } from "./ui";

type ProfileSettings = Pick<ConfigProfile, "cfg" | "mode" | "preview">;

/** 配置列表只在这里读写。当前选择由下拉框维护，保存的配置与正在编辑的配置相互独立。 */
function bindProfiles(
  refs: Refs,
  readSettings: () => ProfileSettings,
  applySettings: (settings: ProfileSettings) => void
) {
  let profiles = loadProfiles();
  syncProfileUi(profiles, null, refs);

  function selected() {
    return profiles.find((profile) => profile.id === refs.profileSelect.value);
  }

  function save(name: string, existing?: ConfigProfile) {
    const { cfg, mode, preview } = readSettings();
    const id = existing?.id ?? `cfg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const profile = { id, name, cfg: { ...cfg }, mode, preview, updatedAt: Date.now() };
    profiles = [profile, ...profiles.filter((item) => item.id !== id)];
    saveProfiles(profiles);
    syncProfileUi(profiles, id, refs);
    alert(`已${existing ? "覆盖" : "保存"}配置「${name}」。`);
  }

  refs.profileSaveBtn.addEventListener("click", () => {
    const suggested = suggestProfileName(readSettings().mode, profiles);
    const input = window.prompt("请输入配置文件名称", suggested);
    if (input === null) return;
    const name = input.trim();
    if (!name) {
      alert("配置文件名称不能为空。");
      return;
    }
    const existing = profiles.find((profile) => profile.name === name);
    if (existing && !window.confirm(`已存在同名配置「${name}」，是否覆盖？`)) return;
    save(name, existing);
  });

  refs.profileSelect.addEventListener("change", () => {
    syncProfileUi(profiles, refs.profileSelect.value, refs);
  });

  refs.profileApplyBtn.addEventListener("click", () => {
    const profile = selected();
    if (profile) applySettings(profile);
  });

  refs.profileOverwriteBtn.addEventListener("click", () => {
    const profile = selected();
    if (profile) save(profile.name, profile);
  });

  refs.profileDeleteBtn.addEventListener("click", () => {
    const profile = selected();
    if (!profile || !window.confirm(`确定删除配置「${profile.name}」吗？`)) return;
    profiles = profiles.filter((item) => item.id !== profile.id);
    saveProfiles(profiles);
    syncProfileUi(profiles, null, refs);
  });
}

function suggestProfileName(mode: Mode, profiles: ReadonlyArray<ConfigProfile>): string {
  const base = mode === "markdown" ? "md 配置" : "纯文本配置";
  const names = new Set(profiles.map((profile) => profile.name));
  if (!names.has(base)) return base;

  let i = 2;
  while (names.has(`${base} ${i}`)) i += 1;
  return `${base} ${i}`;
}

export { bindProfiles };

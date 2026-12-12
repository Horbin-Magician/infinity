/** Reload the isolated scene with identical controls when switching asset files. */
type Controls = Record<string, HTMLSelectElement>;

export function addCandidatePicker(host: HTMLElement, controls: Controls): void {
  picker(host, controls, 'candidate', '旅人模型', [
    ['候选 · 精细版', 'hd'],
    ['候选 · 轻量版', 'lite'],
  ]);
}
export function addCastPicker(host: HTMLElement, controls: Controls): void {
  picker(host, controls, 'cast', '异界角色', [
    ['候选 · 异界角色', 'stage'],
    ['原版 · 对照', 'legacy'],
  ]);
}
function picker(
  host: HTMLElement,
  controls: Controls,
  key: string,
  label: string,
  options: [string, string][]
): void {
  const url = new URL(location.href);
  for (const [key, control] of Object.entries(controls)) {
    const saved = url.searchParams.get(key);
    if (saved && Array.from(control.options).some((option) => option.value === saved)) control.value = saved;
  }
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', label);
  picker.add(new Option('游戏正式版', 'game'));
  for (const [text, value] of options) picker.add(new Option(text, value));
  const variant = url.searchParams.get(key);
  if (variant && options.some(([, value]) => value === variant)) picker.value = variant;
  picker.onchange = () => {
    if (picker.value === 'game') url.searchParams.delete(key);
    else url.searchParams.set(key, picker.value);
    for (const [key, control] of Object.entries(controls)) {
      if (control.value) url.searchParams.set(key, control.value);
    }
    location.assign(url);
  };
  host.prepend(picker);
}

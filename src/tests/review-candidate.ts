/** Reload the isolated scene with identical controls when switching asset files. */
export function addCandidatePicker(host: HTMLElement, controls: Record<string, HTMLSelectElement>): void {
  const url = new URL(location.href);
  for (const [key, control] of Object.entries(controls)) {
    const saved = url.searchParams.get(key);
    if (saved && Array.from(control.options).some((option) => option.value === saved)) control.value = saved;
  }
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', '旅人模型');
  picker.add(new Option('游戏正式版', 'game'));
  picker.add(new Option('候选 · 精细版', 'hd'));
  picker.add(new Option('候选 · 轻量版', 'lite'));
  const variant = url.searchParams.get('candidate');
  if (variant === 'hd' || variant === 'lite') picker.value = variant;
  picker.onchange = () => {
    if (picker.value === 'game') url.searchParams.delete('candidate');
    else url.searchParams.set('candidate', picker.value);
    for (const [key, control] of Object.entries(controls)) {
      if (control.value) url.searchParams.set(key, control.value);
    }
    location.assign(url);
  };
  host.prepend(picker);
}

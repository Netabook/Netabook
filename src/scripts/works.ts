/** Search, filter and paginate the MPLADS works table. Without JS the full table shows. */
export function initWorks(root: HTMLElement) {
  if (root.dataset.ready) return;
  root.dataset.ready = "1";
  const rows = [...root.querySelectorAll<HTMLElement>("[data-row]")], size = +(root.dataset.page ?? 20);
  const q = root.querySelector<HTMLInputElement>("[data-q]")!, sels = [...root.querySelectorAll<HTMLSelectElement>("select[data-f]")];
  const more = root.querySelector<HTMLButtonElement>("[data-more]")!, none = root.querySelector<HTMLElement>("[data-none]")!, count = root.querySelector<HTMLElement>(".count")!;
  let all = false;
  const apply = () => {
    const t = (q.value || "").trim().toLowerCase(); let m = 0;
    for (const r of rows) {
      let ok = !t || (r.dataset.q ?? "").includes(t);
      for (const s of sels) if (s.value && r.dataset[s.dataset.f!] !== s.value) ok = false;
      if (ok) m++;
      r.hidden = !(ok && (all || m <= size));
    }
    count.textContent = `${m} of ${rows.length} works`;
    none.hidden = m > 0; more.hidden = all || m <= size; more.textContent = `Show all ${m}`;
  };
  root.querySelector<HTMLElement>(".filters")!.hidden = false;
  q.addEventListener("input", apply); sels.forEach((s) => s.addEventListener("change", apply));
  more.addEventListener("click", () => { all = true; apply(); });
  apply();
}

/**
 * Calendar popups (date / datetime) reusable across editors and filters.
 * - UTC-based selection to avoid local timezone shifts
 * - i18n via resolveCalendarI18n (locale, weekdays, months, labels, firstDayOfWeek)
 * - Theming via CSS variables (tokens align with grid theme)
 *
 * Exports:
 * - ensureGlobalCalendarStyles()
 * - resolveCalendarI18n(grid, params)
 * - rotateWeekdays(weekdaysSunToSat, firstDayOfWeek)
 * - openDatePopup({ anchor, initialDate, i18n, onPick, onClear, grid })
 * - openDateTimePopup({ anchor, initialDate, format, i18n, onApply, onClear, grid })
 */

export function ensureGlobalCalendarStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('core-grid-calendar-styles')) return;
  const style = document.createElement('style');
  style.id = 'core-grid-calendar-styles';
  style.textContent = `
  .cg-date-popover{position:absolute;z-index:1000;background:var(--core-grid-popup-bg,var(--core-grid-filter-bg,#fff));color:inherit;border:1px solid var(--core-grid-popup-border,var(--core-grid-filter-border,#D0D5DD));border-radius:var(--core-grid-popup-radius,8px);box-shadow:var(--core-grid-popup-shadow,0 8px 24px rgba(16,24,40,0.18));padding:var(--core-grid-popup-padding,10px);min-width:232px}
  .cg-btn{background:var(--core-grid-button-bg,transparent);border:1px solid var(--core-grid-button-border,var(--core-grid-filter-border,#D0D5DD));border-radius:var(--core-grid-button-radius,6px);color:var(--core-grid-button-color,inherit);padding:4px 8px;cursor:pointer;transition:background .15s ease,box-shadow .15s ease,transform .05s ease}
  .cg-btn:hover{background:var(--core-grid-button-hover-bg,rgba(16,24,40,.06))}
  .cg-btn:active{background:var(--core-grid-button-active-bg,rgba(16,24,40,.12));transform:translateY(1px)}
  .cg-date-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
  .cg-date-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
  .cg-date-footer{display:flex;align-items:center;justify-content:space-between;margin-top:8px}
  .cg-date-actions{display:flex;gap:6px}
  .cg-time-wrap{display:flex;align-items:center;gap:6px}
  .cg-time-label{font-size:12px}
  .cg-day{background:transparent;border:1px solid transparent;border-radius:6px;padding:6px;cursor:pointer}
  .cg-day:hover{background:var(--core-grid-day-hover-bg,rgba(16,24,40,0.06))}
  .cg-day.is-today{border-color:var(--core-grid-accent,#3B82F6)}
  .cg-day.is-selected{background:rgba(59,130,246,0.18);border-color:var(--core-grid-accent,#3B82F6);box-shadow:0 0 0 1px var(--core-grid-accent,#3B82F6) inset}
  `;
  document.head.appendChild(style);
}

export function resolveCalendarI18n(grid, params) {
  const user = params?.i18n || {};
  let locale = (params?.locale || (grid?.configManager?.get?.() || {}).locale || (typeof navigator !== 'undefined' ? navigator.language : 'fr') || 'fr').toLowerCase();
  if (typeof user.locale === 'string') locale = user.locale.toLowerCase();
  const firstDayOfWeek = Number.isInteger(user.firstDayOfWeek) ? user.firstDayOfWeek : (/^en(-|$)/.test(locale) ? 0 : 1);
  const byIntl = (() => {
    try {
      const fmMonth = new Intl.DateTimeFormat(locale, { month: 'long' });
      const fmWeek = new Intl.DateTimeFormat(locale, { weekday: 'short' });
      const months = Array.from({ length: 12 }, (_, i) => fmMonth.format(new Date(2020, i, 1)));
      const weekSunToSat = Array.from({ length: 7 }, (_, i) => fmWeek.format(new Date(2020, 7, 2 + i)));
      return { months, weekdaysSunToSat: weekSunToSat };
    } catch { return null; }
  })();
  const months = Array.isArray(user.months) && user.months.length === 12
    ? user.months
    : (byIntl ? byIntl.months : (/^en(-|$)/.test(locale)
      ? ['January','February','March','April','May','June','July','August','September','October','November','December']
      : ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']));
  const weekdaysSunToSat = Array.isArray(user.weekdays) && user.weekdays.length === 7
    ? user.weekdays
    : (byIntl ? byIntl.weekdaysSunToSat : (/^en(-|$)/.test(locale)
      ? ['Su','Mo','Tu','We','Th','Fr','Sa']
      : ['Di','Lu','Ma','Me','Je','Ve','Sa']));
  const labels = {
    hour: user.labels?.hour || (/^en(-|$)/.test(locale) ? 'Hour' : 'Heure'),
    apply: user.labels?.apply || (/^en(-|$)/.test(locale) ? 'Apply' : 'Appliquer'),
    today: user.labels?.today || (/^en(-|$)/.test(locale) ? 'Today' : 'Aujourd’hui'),
    clear: user.labels?.clear || (/^en(-|$)/.test(locale) ? 'Clear' : 'Effacer'),
    prev: user.labels?.prev || (/^en(-|$)/.test(locale) ? 'Previous month' : 'Mois précédent'),
    next: user.labels?.next || (/^en(-|$)/.test(locale) ? 'Next month' : 'Mois suivant'),
  };
  return { locale, months, weekdaysSunToSat, labels, firstDayOfWeek };
}

export function rotateWeekdays(weekdaysSunToSat, firstDayOfWeek) {
  if (firstDayOfWeek === 0) return weekdaysSunToSat.slice();
  const monIndex = 1;
  return weekdaysSunToSat.slice(monIndex).concat(weekdaysSunToSat.slice(0, monIndex));
}

/**
 * Opens a date-only popup.
 */
export function openDatePopup({ anchor, initialDate, i18n, onPick, onClear, grid }) {
  ensureGlobalCalendarStyles();
  const i18 = i18n || resolveCalendarI18n(grid, {});
  const months = i18.months;
  const days = rotateWeekdays(i18.weekdaysSunToSat, i18.firstDayOfWeek);
  const pop = document.createElement('div');
  pop.className = 'cg-date-popover';
  pop.setAttribute('role', 'dialog');
  pop.addEventListener('mousedown', (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => e.stopPropagation());
  let current = initialDate instanceof Date && !Number.isNaN(initialDate.getTime())
    ? new Date(Date.UTC(initialDate.getUTCFullYear(), initialDate.getUTCMonth(), 1))
    : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const selectedInit = initialDate instanceof Date && !Number.isNaN(initialDate.getTime())
    ? new Date(Date.UTC(initialDate.getUTCFullYear(), initialDate.getUTCMonth(), initialDate.getUTCDate()))
    : null;
  const header = document.createElement('div');
  header.className = 'cg-date-header';
  const btnPrev = document.createElement('button'); btnPrev.type='button'; btnPrev.textContent='◀'; btnPrev.className='cg-btn';
  btnPrev.title = i18.labels.prev; btnPrev.setAttribute('aria-label', i18.labels.prev);
  const title = document.createElement('div'); title.style.fontWeight='600'; title.style.fontSize='14px';
  const btnNext = document.createElement('button'); btnNext.type='button'; btnNext.textContent='▶'; btnNext.className='cg-btn';
  btnNext.title = i18.labels.next; btnNext.setAttribute('aria-label', i18.labels.next);
  header.append(btnPrev, title, btnNext);
  const gridEl = document.createElement('div'); gridEl.className='cg-date-grid';
  const build = () => {
    gridEl.innerHTML = '';
    title.textContent = `${months[current.getUTCMonth()]} ${current.getUTCFullYear()}`;
    days.forEach((d) => {
      const hd = document.createElement('div'); hd.textContent=d; hd.style.textAlign='center'; hd.style.fontSize='12px'; hd.style.opacity='0.7'; gridEl.appendChild(hd);
    });
    const firstDay = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1));
    const startOffset = ((firstDay.getUTCDay() - i18.firstDayOfWeek) + 7) % 7;
    const daysInMonth = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()+1, 0)).getUTCDate();
    for (let i = 0; i < startOffset; i += 1) gridEl.appendChild(document.createElement('div'));
    for (let d = 1; d <= daysInMonth; d += 1) {
      const btn = document.createElement('button'); btn.type='button'; btn.textContent=String(d); btn.className='cg-day';
      const isToday = (() => { const now = new Date(); return now.getUTCFullYear()===current.getUTCFullYear() && now.getUTCMonth()===current.getUTCMonth() && now.getUTCDate()===d; })();
      if (isToday) btn.classList.add('is-today');
      const isSel = selectedInit
        && selectedInit.getUTCFullYear()===current.getUTCFullYear()
        && selectedInit.getUTCMonth()===current.getUTCMonth()
        && selectedInit.getUTCDate()===d;
      if (isSel) btn.classList.add('is-selected');
      btn.addEventListener('click', () => {
        const picked = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), d));
        onPick && onPick(picked);
        pop.remove();
      });
      gridEl.appendChild(btn);
    }
  };
  btnPrev.addEventListener('click', () => { current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()-1, 1)); build(); });
  btnNext.addEventListener('click', () => { current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()+1, 1)); build(); });
  build();
  const footer = document.createElement('div'); footer.className='cg-date-footer';
  const left = document.createElement('div'); left.className='cg-date-actions';
  const todayBtn = document.createElement('button'); todayBtn.type='button'; todayBtn.textContent=i18.labels.today; todayBtn.className='cg-btn';
  todayBtn.addEventListener('click', () => {
    const now = new Date();
    const picked = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    onPick && onPick(picked);
    pop.remove();
  });
  const clearBtn = document.createElement('button'); clearBtn.type='button'; clearBtn.textContent=i18.labels.clear; clearBtn.className='cg-btn';
  clearBtn.addEventListener('click', () => { onClear && onClear(); pop.remove(); });
  left.append(todayBtn, clearBtn);
  footer.append(left);
  pop.append(header, gridEl, footer);
  document.body.appendChild(pop);
  const rect = anchor.getBoundingClientRect();
  const leftPos = Math.max(0, Math.min(window.innerWidth - pop.offsetWidth - 8, rect.left));
  pop.style.left = `${leftPos}px`; pop.style.top = `${rect.bottom + 6}px`;
  const onDocClick = (ev) => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('mousedown', onDocClick, true); } };
  document.addEventListener('mousedown', onDocClick, true);
  return { el: pop };
}

/**
 * Opens a datetime popup (date grid + time input + Apply).
 * onApply receives a Date in UTC (composed from date + time).
 */
export function openDateTimePopup({ anchor, initialDate, format, i18n, onApply, onClear, grid }) {
  ensureGlobalCalendarStyles();
  const i18 = i18n || resolveCalendarI18n(grid, {});
  const months = i18.months.map((m) => (m.length > 4 ? m.slice(0,3) : m));
  const days = (() => {
    const rotated = rotateWeekdays(i18.weekdaysSunToSat, i18.firstDayOfWeek);
    return rotated.map((d) => d.length > 2 ? d.slice(0,2) : d);
  })();
  const pop = document.createElement('div');
  pop.className = 'cg-date-popover';
  pop.setAttribute('role', 'dialog');
  pop.addEventListener('mousedown', (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => e.stopPropagation());
  let current = initialDate instanceof Date && !Number.isNaN(initialDate.getTime())
    ? new Date(Date.UTC(initialDate.getUTCFullYear(), initialDate.getUTCMonth(), 1))
    : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  let selected = initialDate instanceof Date && !Number.isNaN(initialDate.getTime())
    ? new Date(Date.UTC(initialDate.getUTCFullYear(), initialDate.getUTCMonth(), initialDate.getUTCDate()))
    : null;
  const header = document.createElement('div'); header.className='cg-date-header';
  const btnPrev = document.createElement('button'); btnPrev.type='button'; btnPrev.textContent='◀'; btnPrev.className='cg-btn';
  btnPrev.title = i18.labels.prev; btnPrev.setAttribute('aria-label', i18.labels.prev);
  const title = document.createElement('div'); title.style.fontWeight='600'; title.style.fontSize='14px';
  const btnNext = document.createElement('button'); btnNext.type='button'; btnNext.textContent='▶'; btnNext.className='cg-btn';
  btnNext.title = i18.labels.next; btnNext.setAttribute('aria-label', i18.labels.next);
  header.append(btnPrev, title, btnNext);
  const gridEl = document.createElement('div'); gridEl.className='cg-date-grid';
  const build = () => {
    gridEl.innerHTML = '';
    title.textContent = `${months[current.getUTCMonth()]} ${current.getUTCFullYear()}`;
    days.forEach((d) => {
      const hd = document.createElement('div'); hd.textContent=d; hd.style.textAlign='center'; hd.style.fontSize='12px'; hd.style.opacity='0.7'; gridEl.appendChild(hd);
    });
    const firstDay = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), 1));
    const startOffset = ((firstDay.getUTCDay() - i18.firstDayOfWeek) + 7) % 7;
    const daysInMonth = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()+1, 0)).getUTCDate();
    for (let i = 0; i < startOffset; i += 1) gridEl.appendChild(document.createElement('div'));
    for (let d = 1; d <= daysInMonth; d += 1) {
      const btn = document.createElement('button'); btn.type='button'; btn.textContent=String(d); btn.className='cg-day';
      const isSel = selected
        && selected.getUTCFullYear()===current.getUTCFullYear()
        && selected.getUTCMonth()===current.getUTCMonth()
        && selected.getUTCDate()===d;
      if (isSel) btn.classList.add('is-selected');
      btn.addEventListener('click', () => {
        selected = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), d));
        delete pop.dataset.cleared;
        build();
      });
      gridEl.appendChild(btn);
    }
  };
  btnPrev.addEventListener('click', () => { current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()-1, 1)); build(); });
  btnNext.addEventListener('click', () => { current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth()+1, 1)); build(); });
  build();
  const footer = document.createElement('div'); footer.className='cg-date-footer';
  const left = document.createElement('div'); left.className='cg-date-actions';
  const todayBtn = document.createElement('button'); todayBtn.type='button'; todayBtn.textContent=i18.labels.today; todayBtn.className='cg-btn';
  todayBtn.addEventListener('click', () => {
    const now = new Date();
    selected = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    delete pop.dataset.cleared;
    build();
  });
  const clearBtn = document.createElement('button'); clearBtn.type='button'; clearBtn.textContent=i18.labels.clear; clearBtn.className='cg-btn';
  clearBtn.addEventListener('click', () => { selected = null; pop.dataset.cleared='1'; build(); });
  left.append(todayBtn, clearBtn);
  const timeWrap = document.createElement('div'); timeWrap.className='cg-time-wrap';
  const timeLabel = document.createElement('label'); timeLabel.textContent=i18.labels.hour; timeLabel.className='cg-time-label';
  const timeInput = document.createElement('input'); timeInput.type='time'; timeInput.step=/ss/.test(format||'')?'1':'60';
  // init time from initialDate
  const pad2 = (x) => String(x).padStart(2,'0');
  let hh='00', mi='00', ss='00';
  if (initialDate instanceof Date && !Number.isNaN(initialDate.getTime())) {
    hh = pad2(initialDate.getUTCHours()); mi = pad2(initialDate.getUTCMinutes()); ss = pad2(initialDate.getUTCSeconds());
  }
  timeInput.value = /ss/.test(format||'') ? `${hh}:${mi}:${ss}` : `${hh}:${mi}`;
  timeWrap.append(timeLabel, timeInput);
  const applyBtn = document.createElement('button'); applyBtn.type='button'; applyBtn.textContent=i18.labels.apply; applyBtn.className='cg-btn'; applyBtn.dataset.role='apply';
  applyBtn.addEventListener('click', () => {
    if (pop.dataset.cleared === '1') {
      onApply && onApply(null);
      pop.remove();
      return;
    }
    const base = selected || initialDate || new Date();
    const m = /^([0-1]\\d|2[0-3]):([0-5]\\d)(?::([0-5]\\d))?$/.exec(timeInput.value || '');
    let H=0,M=0,S=0;
    if (m) { H=Number(m[1]); M=Number(m[2]); S=Number(m[3]||0); }
    const composed = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), H, M, S));
    onApply && onApply(composed);
    pop.remove();
  });
  footer.append(left, timeWrap, applyBtn);
  pop.append(header, gridEl, footer);
  document.body.appendChild(pop);
  const rect = anchor.getBoundingClientRect();
  const leftPos = Math.max(0, Math.min(window.innerWidth - pop.offsetWidth - 8, rect.left));
  pop.style.left = `${leftPos}px`; pop.style.top = `${rect.bottom + 6}px`;
  const onDocClick = (ev) => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('mousedown', onDocClick, true); } };
  document.addEventListener('mousedown', onDocClick, true);
  return { el: pop, getTime: () => timeInput.value, getSelectedDate: () => selected, isCleared: () => pop.dataset.cleared === '1' };
}






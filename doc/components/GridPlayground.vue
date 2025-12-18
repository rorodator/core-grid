<template>
  <div class="playground-wrap">
    <div class="playground-card">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <button @click="toggleSelection" :title="'Selection: '+selectionMode"
          style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
          Selection: {{ selectionMode }}
        </button>
        <template v-if="controls.includes('grouping')">
        <button @click="toggleGrouping"
          style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
          Grouping: {{ groupingEnabled ? 'ON' : 'OFF' }}
        </button>
        </template>
        <button @click="togglePagination"
          style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
          Pagination: {{ paginationEnabled ? 'ON' : 'OFF' }}
        </button>
        <template v-if="controls.includes('pageSize') && paginationEnabled">
          <label style="font-size:12px;color:var(--site-muted);display:flex;align-items:center;gap:6px">
            Page size
            <input type="number" min="1" :value="pageSize" @input="(e:any)=>setPageSize(parseInt(e.target.value,10))"
              style="width:80px;border:1px solid var(--site-border);border-radius:6px;padding:4px 6px;background:var(--site-card)"/>
          </label>
        </template>
        <template v-if="controls.includes('filters')">
          <button @click="toggleFilters"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Toggle Filters
          </button>
        </template>
        <template v-if="controls.includes('checkboxes')">
          <button @click="toggleCheckboxes"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Row checkboxes: {{ showCheckboxes ? 'ON' : 'OFF' }}
          </button>
        </template>
        <template v-if="controls.includes('pin')">
          <button @click="togglePinRight"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Pin Price: {{ pricePinned ? 'right' : 'none' }}
          </button>
        </template>
        <template v-if="controls.includes('columns')">
          <button @click="toggleNameColumn"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Toggle “Name” column
          </button>
        </template>
        <template v-if="controls.includes('detail')">
          <button @click="openDetailRow1"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Open detail: row 1
          </button>
          <button @click="closeAllDetails"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Close all details
          </button>
        </template>
        <template v-if="controls.includes('status')">
          <button @click="toggleStatusVisible"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Status: {{ diagnosticsVisible ? 'ON' : 'OFF' }}
          </button>
          <button @click="toggleStatusCustom"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Status content: {{ diagnosticsCustom ? 'Custom' : 'Default' }}
          </button>
        </template>
        <button @click="openColumnManagerBtn"
          style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
          Column Manager
        </button>
        <!-- Theme and language buttons removed — controlled globally in site header -->
        <template v-if="controls.includes('edit')">
          <button @click="toggleEdit"
            style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
            Editing: {{ editingEnabled ? 'ON' : 'OFF' }}
          </button>
        </template>
      </div>
      <div ref="host" style="border:1px solid var(--site-border);border-radius:8px;overflow:hidden;min-height:0"></div>
      <div v-if="showCode" class="playground-card" style="margin-top:10px">
        <strong>Example code</strong>
        <pre style="font-size:12px;white-space:pre-wrap"><code>{{ codeSample }}</code></pre>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref, watch, computed } from 'vue';
import { useSiteState } from './siteState';
type ControlKey = 'filters'|'pin'|'theme'|'lang'|'edit'|'checkboxes'|'columns'|'detail'|'status';
type InitialConfig = {
  selectionMode?: 'single'|'multi',
  grouping?: { enabled?: boolean, columns?: string[] },
  pagination?: boolean,
  filters?: boolean,
  showCheckboxes?: boolean,
  toolbarVisible?: boolean,
  detail?: Record<string, any>
};
const props = defineProps<{ controls?: ControlKey[], showCode?: boolean, filterFields?: string[], initial?: InitialConfig, height?: string }>();
const controls = computed<ControlKey[]>(() => props.controls || []);
const showCode = computed(() => Boolean(props.showCode));
const host = ref<HTMLElement | null>(null);
const gridEl = ref<any>(null);
const { siteLanguage, siteThemePreset } = useSiteState();

const selectionMode = ref<'single'|'multi'>('single');
const groupingEnabled = ref(false);
const groupingColumns = ref<string[]>([]);
const paginationEnabled = ref(false);
const pageSize = ref(50);
const filtersEnabled = ref(false);
const pricePinned = ref(false);
const editingEnabled = ref(true);
const showCheckboxes = ref(false);
const diagnosticsVisible = ref(false);
const diagnosticsCustom = ref(false);

const columns = [
  { field: 'symbol', headerName: 'Symbol', width: 120, pinned: 'left', enablePinning: false },
  { field: 'name', headerName: 'Name', width: 220 },
  { field: 'sector', headerName: 'Sector', filterable: true, filterType: 'multi-select-advanced' },
  { field: 'price', headerName: 'Price', formatter: ({ value }: any) => `€${Number(value).toFixed(2)}`, filterable: true, filterType: 'number-range' },
  { field: 'change', headerName: 'Change', formatter: ({ value }: any) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`, filterable: true, filterType: 'number-range' },
  { field: 'country', headerName: 'Country', width: 140, filterable: true, filterType: 'options', filterParams: { options: ['France','USA','Germany','Spain','Japan'] } },
  { field: 'actions', headerName: 'Actions', width: 140, pinned: 'right', enablePinning: false,
    renderer: ({ row }: any) => {
      const wrapper = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'View';
      btn.addEventListener('click', () => alert(`Open ${row.symbol}`));
      wrapper.appendChild(btn);
      return wrapper;
    } }
];
function makeRows(n = 300) {
  const sectors = ['Tech', 'Finance', 'Energy', 'Health'];
  const countries = ['France', 'USA', 'Germany', 'Spain', 'Japan'];
  return Array.from({ length: n }).map((_, i) => {
    const price = Number((Math.random() * 200).toFixed(2));
    const change = Number(((Math.random() - 0.5) * 4).toFixed(2));
    return {
      id: i + 1,
      symbol: `SYM${String(i + 1).padStart(3, '0')}`,
      name: `Company ${i + 1}`,
      sector: sectors[i % sectors.length],
      price, change,
      country: countries[i % countries.length]
    };
  });
}
function log(_ev: string, _detail?: any) {}

function ensureCoreGrid() {
  if (customElements.get('core-grid')) return Promise.resolve();
  const candidates = [
    '/core-grid.js',                    // served from doc/public by docs scripts
    '/dist/core-grid.js',               // project root when served together
    '/@fs/opt/run/WWW/MyGRID/dist/core-grid.js' // vite dev fs fallback
  ];
  return new Promise<void>((resolve, reject) => {
    const tryNext = (idx: number) => {
      if (idx >= candidates.length) { reject(new Error('core-grid.js not found')); return; }
      const s = document.createElement('script');
      s.type = 'module';
      s.src = candidates[idx];
      s.onload = () => {
        if (customElements.get('core-grid')) {
          resolve();
        } else {
          customElements.whenDefined('core-grid').then(() => resolve()).catch(() => resolve());
        }
      };
      s.onerror = () => { s.remove(); tryNext(idx + 1); };
      document.head.appendChild(s);
    };
    tryNext(0);
  });
}

function mountGrid() {
  if (!host.value) return;
  host.value.innerHTML = '';
  const h = props.height || '50vh';
  host.value.innerHTML = `<core-grid style="display:block;width:100%;height:${h}"></core-grid>`;
  const el = host.value.querySelector('core-grid') as any;
  gridEl.value = el;
  // ensure upgrade happened before API calls
  const afterUpgrade = () => new Promise<void>((res) => requestAnimationFrame(() => res()));
  el.setConfig ? null : null;
  // prepare detail config with a sensible default renderer if enabled
  const detailInit = props.initial?.detail ? { ...(props.initial.detail as any) } : null as any;
  if (detailInit && detailInit.enabled) {
    if ((detailInit.renderer as any) === 'async' || (detailInit.rendererPreset as any) === 'async') {
      detailInit.renderer = async ({ row }: any) => {
        await new Promise(r => setTimeout(r, 200));
        const box = document.createElement('div');
        box.style.padding = '8px';
        box.innerHTML = `<strong>${row.symbol}</strong><br/>Sector: ${row.sector}<br/>Price: €${row.price}`;
        return box;
      };
    } else if (typeof detailInit.renderer !== 'function') {
      detailInit.renderer = ({ row }: any) => {
        const box = document.createElement('div');
        box.style.padding = '8px';
        box.innerHTML = `<strong>${row.symbol}</strong><br/>Sector: ${row.sector}<br/>Price: €${row.price}`;
        return box;
      };
    }
  }
  el.setConfig && el.setConfig({
    columns,
    data: makeRows(500),
    selection: { mode: selectionMode.value, showCheckboxes: showCheckboxes.value, primaryKey: 'id' },
    ...(typeof props.initial?.pagination === 'boolean'
      ? { pagination: { enabled: !!props.initial.pagination, page: 1, pageSize: pageSize.value } }
      : {}),
    grouping: { enabled: groupingEnabled.value, columns: groupingColumns.value },
    ...(detailInit ? { detail: detailInit } : {}),
    ...(typeof props.initial?.toolbarVisible === 'boolean' ? { toolbar: { visible: !!props.initial.toolbarVisible } } : {}),
    ...(typeof props.initial?.diagnosticsVisible === 'boolean' || typeof props.initial?.diagnosticsCustom === 'boolean'
      ? {
          diagnostics: {
            visible: !!props.initial?.diagnosticsVisible,
            formatter: props.initial?.diagnosticsCustom
              ? ({ displayedRows, filteredRows, totalRows, pagination, selectedRows }: any) => {
                  const page = pagination?.page || 1;
                  const pageSize = pagination?.pageSize || 50;
                  return `Showing ${displayedRows} · ${filteredRows}/${totalRows} · page ${page}×${pageSize} · selected ${selectedRows}`;
                }
              : null
          }
        }
      : {}),
    edit: { enabled: editingEnabled.value, undo: { enabled: true, maxDepth: 200 } },
    themePreset: siteThemePreset.value,
    locale: siteLanguage.value
  });
  // Reflect actual grid state in local controls (avoid desync)
  try {
    const enabled = !!(el.configManager?.get()?.pagination?.enabled !== false);
    paginationEnabled.value = enabled;
    diagnosticsVisible.value = !!(el.configManager?.get()?.diagnostics?.visible);
    diagnosticsCustom.value = typeof el.configManager?.get()?.diagnostics?.formatter === 'function';
  } catch {}
  if (!el.setConfig) {
    afterUpgrade().then(() => {
      el.setConfig({
        columns,
        data: makeRows(500),
        selection: { mode: selectionMode.value, showCheckboxes: showCheckboxes.value, primaryKey: 'id' },
        ...(typeof props.initial?.pagination === 'boolean'
          ? { pagination: { enabled: !!props.initial.pagination, page: 1, pageSize: pageSize.value } }
          : {}),
        grouping: { enabled: groupingEnabled.value, columns: groupingColumns.value },
        ...(detailInit ? { detail: detailInit } : {}),
        ...(typeof props.initial?.toolbarVisible === 'boolean' ? { toolbar: { visible: !!props.initial.toolbarVisible } } : {}),
        ...(typeof props.initial?.diagnosticsVisible === 'boolean' || typeof props.initial?.diagnosticsCustom === 'boolean'
          ? {
              diagnostics: {
                visible: !!props.initial?.diagnosticsVisible,
                formatter: props.initial?.diagnosticsCustom
                  ? ({ displayedRows, filteredRows, totalRows, pagination, selectedRows }: any) => {
                      const page = pagination?.page || 1;
                      const pageSize = pagination?.pageSize || 50;
                      return `Showing ${displayedRows} · ${filteredRows}/${totalRows} · page ${page}×${pageSize} · selected ${selectedRows}`;
                    }
                  : null
              }
            }
          : {}),
        edit: { enabled: editingEnabled.value, undo: { enabled: true, maxDepth: 200 } },
        themePreset: siteThemePreset.value,
        locale: siteLanguage.value
      });
      try {
        const enabled2 = !!(el.configManager?.get()?.pagination?.enabled !== false);
        paginationEnabled.value = enabled2;
        diagnosticsVisible.value = !!(el.configManager?.get()?.diagnostics?.visible);
        diagnosticsCustom.value = typeof el.configManager?.get()?.diagnostics?.formatter === 'function';
      } catch {}
    });
  }
  el.addEventListener('selection-changed', (e: any) => log('selection-changed', e.detail));
  el.addEventListener('column-pin-change', (e: any) => log('column-pin-change', e.detail));
  el.addEventListener('page-changed', (e: any) => log('page-changed', e.detail));
}

onMounted(async () => {
  await ensureCoreGrid();
  // initialize from props
  if (props.initial?.selectionMode) {
    selectionMode.value = props.initial.selectionMode;
  }
  if (typeof props.initial?.showCheckboxes === 'boolean') {
    showCheckboxes.value = !!props.initial.showCheckboxes;
  }
  if (typeof props.initial?.pagination === 'boolean') {
    paginationEnabled.value = !!props.initial.pagination;
  }
  if (props.initial?.grouping) {
    groupingEnabled.value = !!props.initial.grouping.enabled;
    groupingColumns.value = Array.isArray(props.initial.grouping.columns) ? props.initial.grouping.columns.slice() : [];
  }
  if (typeof props.initial?.filters === 'boolean') {
    filtersEnabled.value = !!props.initial.filters;
  }
  mountGrid();
});

watch(siteLanguage, (v) => {
  if (!gridEl.value) return;
  gridEl.value.setLanguage(v);
});
watch(siteThemePreset, (v) => {
  if (!gridEl.value) return;
  gridEl.value.setThemePreset(v);
});

function toggleSelection() {
  selectionMode.value = selectionMode.value === 'single' ? 'multi' : 'single';
  if (gridEl.value) {
    gridEl.value.updateConfig({ selection: { ...(gridEl.value.configManager.get().selection || {}), mode: selectionMode.value } });
  }
}
function toggleGrouping() {
  groupingEnabled.value = !groupingEnabled.value;
  if (gridEl.value) {
    if (groupingEnabled.value && (!groupingColumns.value || groupingColumns.value.length === 0)) {
      groupingColumns.value = ['sector'];
    }
    gridEl.value.updateConfig({
      grouping: {
        ...(gridEl.value.configManager.get().grouping || {}),
        enabled: groupingEnabled.value,
        columns: groupingColumns.value
      }
    });
  }
}
function togglePagination() {
  paginationEnabled.value = !paginationEnabled.value;
  if (!gridEl.value) return;
  if (paginationEnabled.value) {
    gridEl.value.enablePagination();
  } else {
    gridEl.value.disablePagination();
  }
  // read back effective state (in case component adjusted)
  try {
    const enabled = !!(gridEl.value.configManager?.get()?.pagination?.enabled !== false);
    paginationEnabled.value = enabled;
  } catch {}
}
function setPageSize(val: number) {
  pageSize.value = Math.max(1, Math.floor(val || 1));
  if (!gridEl.value) return;
  const p = gridEl.value.configManager.get().pagination || {};
  gridEl.value.updateConfig({ pagination: { ...p, pageSize: pageSize.value, page: 1 } });
}

function toggleFilters() {
  filtersEnabled.value = !filtersEnabled.value;
  if (!gridEl.value) return;
  const fields = Array.isArray(props.filterFields) && props.filterFields.length
    ? new Set(props.filterFields)
    : null;
  const cols = (gridEl.value.configManager.get().columns || []).map((c: any) => {
    if (fields) {
      return fields.has(c.field) ? { ...c, filterable: filtersEnabled.value } : c;
    }
    // default: toggle filterable on non-pinned data columns that are commonly filterable
    const shouldToggle = ['sector','price','change','country','name','symbol'].includes(c.field);
    return shouldToggle ? { ...c, filterable: filtersEnabled.value } : c;
  });
  gridEl.value.updateColumns(cols);
}

function togglePinRight() {
  pricePinned.value = !pricePinned.value;
  if (!gridEl.value) return;
  if (pricePinned.value) gridEl.value.pinColumn('price', 'right');
  else gridEl.value.unpinColumn('price');
}

function cycleTheme() {
  const order = ['light','dark','bnp'] as const;
  const idx = order.indexOf(siteThemePreset.value as any);
  siteThemePreset.value = order[(idx + 1) % order.length] as any;
}
function cycleLang() {
  siteLanguage.value = siteLanguage.value === 'en' ? 'fr' : 'en';
}

function toggleEdit() {
  editingEnabled.value = !editingEnabled.value;
  if (!gridEl.value) return;
  gridEl.value.updateConfig({ edit: { ...(gridEl.value.configManager.get().edit || {}), enabled: editingEnabled.value } });
}

function toggleCheckboxes() {
  showCheckboxes.value = !showCheckboxes.value;
  if (!gridEl.value) return;
  const sel = gridEl.value.configManager.get().selection || {};
  gridEl.value.updateConfig({ selection: { ...sel, showCheckboxes: showCheckboxes.value } });
}

function toggleNameColumn() {
  if (!gridEl.value) return;
  const cols = (gridEl.value.configManager.get().columns || []).map((c: any) => {
    if (c.field === 'name') return { ...c, hidden: !c.hidden };
    return c;
  });
  gridEl.value.updateColumns(cols);
}

function openColumnManagerBtn() {
  if (!gridEl.value) return;
  gridEl.value.openColumnsManager();
}

function openDetailRow1() {
  if (!gridEl.value) return;
  // primary key for playground rows is numeric 'id'
  gridEl.value.openRowDetail(1);
}
function closeAllDetails() {
  if (!gridEl.value) return;
  gridEl.value.closeAllDetails();
}

function toggleStatusVisible() {
  diagnosticsVisible.value = !diagnosticsVisible.value;
  if (!gridEl.value) return;
  const d = gridEl.value.configManager.get().diagnostics || {};
  gridEl.value.updateConfig({ diagnostics: { ...d, visible: diagnosticsVisible.value } });
}
function toggleStatusCustom() {
  diagnosticsCustom.value = !diagnosticsCustom.value;
  if (!gridEl.value) return;
  const d = gridEl.value.configManager.get().diagnostics || {};
  const formatter = diagnosticsCustom.value
    ? ({ displayedRows, filteredRows, totalRows, pagination, selectedRows }: any) => {
        const page = pagination?.page || 1;
        const pageSize = pagination?.pageSize || 50;
        return `Showing ${displayedRows} · ${filteredRows}/${totalRows} · page ${page}×${pageSize} · selected ${selectedRows}`;
      }
    : null;
  gridEl.value.updateConfig({ diagnostics: { ...d, formatter } });
}

const codeSample = computed(() => {
  const parts: string[] = [];
  // avoid literal closing script tag in SFC to prevent parser confusion
  parts.push(`<scr` + `ipt type="module" src="/dist/core-grid.js"></scr` + `ipt>`);
  parts.push(`<core-grid id="grid"></core-grid>`);
  parts.push(`const grid = document.getElementById('grid');`);
  const cfg = {
    columns: [
      `{ field: 'symbol', headerName: 'Symbol', width: 120, pinned: 'left', enablePinning: false }`,
      `{ field: 'name', headerName: 'Name', width: 220 }`,
      `{ field: 'price', headerName: 'Price', formatter: ({ value }) => \`€\${Number(value).toFixed(2)}\`${filtersEnabled.value ? `, filterable: true, filterType: 'number-range'` : ''} }`,
      `{ field: 'sector', headerName: 'Sector'${filtersEnabled.value ? `, filterable: true, filterType: 'multi-select-advanced'` : ''} }`,
      `{ field: 'change', headerName: 'Change'${filtersEnabled.value ? `, filterable: true, filterType: 'number-range'` : ''} }`,
      `{ field: 'country', headerName: 'Country'${filtersEnabled.value ? `, filterable: true, filterType: 'options'` : ''} }`
    ],
    selection: `{ mode: '${selectionMode.value}', showCheckboxes: ${showCheckboxes.value}, primaryKey: 'id' }`,
    pagination: `{ enabled: ${paginationEnabled.value}, page: 1, pageSize: ${pageSize.value} }`,
    grouping: `{ enabled: ${groupingEnabled.value}, columns: [${groupingColumns.value.map(s => `'${s}'`).join(', ')}] }`,
    edit: `{ enabled: ${editingEnabled.value}, undo: { enabled: true, maxDepth: 200 } }`,
    themePreset: `'${siteThemePreset.value}'`,
    locale: `'${siteLanguage.value}'`
  };
  parts.push(`grid.setConfig({`);
  parts.push(`  columns: [\n    ${cfg.columns.join(',\n    ')}\n  ],`);
  parts.push(`  data: /* your data here */,`);
  parts.push(`  selection: ${cfg.selection},`);
  parts.push(`  pagination: ${cfg.pagination},`);
  parts.push(`  grouping: ${cfg.grouping},`);
  parts.push(`  edit: ${cfg.edit},`);
  parts.push(`  themePreset: ${cfg.themePreset},`);
  parts.push(`  locale: ${cfg.locale}`);
  parts.push(`});`);
  if (pricePinned.value) parts.push(`grid.pinColumn('price','right');`);
  if (diagnosticsVisible.value) parts.push(`grid.updateConfig({ diagnostics: { visible: true } });`);
  if (diagnosticsCustom.value) parts.push(`grid.updateConfig({ diagnostics: { visible: true, formatter: ({ displayedRows, filteredRows, totalRows, pagination, selectedRows }) => \\\`Showing \\\${displayedRows} · \\\${filteredRows}/\\\${totalRows} · page \\\${pagination?.page || 1}×\\\${pagination?.pageSize || 50} · selected \\\${selectedRows}\\\` } });`);
  return parts.join('\n');
});
</script>



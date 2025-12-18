<template>
  <div class="playground-card">
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <button @click="hideBatch"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Hide sector + country
      </button>
      <button @click="showAll"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Show all
      </button>
      <button @click="movePriceLeft"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Move “Price” next to “Symbol”
      </button>
      <button @click="resetOrder"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Reset order
      </button>
      <button @click="pinBothSides"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Pin Name (left) & Price (right)
      </button>
      <button @click="unpinAll"
        style="border:1px solid var(--site-border);border-radius:6px;padding:4px 8px;background:transparent;cursor:pointer">
        Unpin all
      </button>
    </div>
    <div ref="host" style="border:1px solid var(--site-border);border-radius:8px;overflow:hidden">
    </div>
  </div>
  <div class="playground-card" style="margin-top:10px">
    <strong>Tip</strong>
    <p style="margin:6px 0 0">Use <code>updateColumns(newColumns)</code> to reorder or change visibility in one atomic update.</p>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue';

const host = ref<HTMLElement|null>(null);
const gridEl = ref<any>(null);
const initialColumns = [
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
function ensureCoreGrid() {
  if (customElements.get('core-grid')) return Promise.resolve();
  const s = document.createElement('script');
  s.type = 'module';
  s.src = '/core-grid.js';
  return new Promise<void>((resolve, reject) => {
    s.onload = () => customElements.whenDefined('core-grid').then(() => resolve()).catch(() => resolve());
    s.onerror = () => reject(new Error('core-grid load failed'));
    document.head.appendChild(s);
  });
}
function mount() {
  if (!host.value) return;
  host.value.innerHTML = '<core-grid style="display:block;width:100%;height:46vh"></core-grid>';
  gridEl.value = host.value.querySelector('core-grid') as any;
  gridEl.value.setConfig?.({
    columns: initialColumns,
    data: makeRows(400),
    selection: { mode: 'single', primaryKey: 'id' }
  });
}
onMounted(async () => {
  await ensureCoreGrid();
  mount();
});

function hideBatch() {
  if (!gridEl.value) return;
  const cols = (gridEl.value.configManager.get().columns || []).map((c: any) => {
    if (c.field === 'sector' || c.field === 'country') return { ...c, hidden: true };
    return c;
  });
  gridEl.value.updateColumns(cols);
}
function showAll() {
  if (!gridEl.value) return;
  const cols = (gridEl.value.configManager.get().columns || []).map((c: any) => ({ ...c, hidden: false }));
  gridEl.value.updateColumns(cols);
}
function movePriceLeft() {
  if (!gridEl.value) return;
  const cols: any[] = gridEl.value.configManager.get().columns || [];
  const symbolIdx = cols.findIndex(c => c.field === 'symbol');
  const priceIdx = cols.findIndex(c => c.field === 'price');
  if (symbolIdx === -1 || priceIdx === -1) return;
  const next = cols.slice();
  const [priceCol] = next.splice(priceIdx, 1);
  next.splice(Math.min(symbolIdx + 1, next.length), 0, priceCol);
  gridEl.value.updateColumns(next);
}
function resetOrder() {
  if (!gridEl.value) return;
  gridEl.value.updateColumns(initialColumns);
}
function pinBothSides() {
  if (!gridEl.value) return;
  const next = (gridEl.value.configManager.get().columns || []).map((c: any) => {
    if (c.field === 'name') return { ...c, pinned: 'left' };
    if (c.field === 'price') return { ...c, pinned: 'right' };
    return c.field === 'symbol' ? { ...c, pinned: 'left' } : { ...c, pinned: undefined };
  });
  gridEl.value.updateColumns(next);
}
function unpinAll() {
  if (!gridEl.value) return;
  const next = (gridEl.value.configManager.get().columns || []).map((c: any) => ({ ...c, pinned: undefined }));
  gridEl.value.updateColumns(next);
}
</script>

<style scoped>
.playground-card {
  background: var(--site-card);
  border: 1px solid var(--site-border);
  border-radius: 8px;
  padding: 10px;
}
</style>



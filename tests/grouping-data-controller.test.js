import { ConfigManager } from '../src/core/config-manager.js';
import { GridLogger } from '../src/core/logger.js';
import { DataController } from '../src/controllers/data-controller.js';
import { FilterOperatorRegistry } from '../src/services/filter-registry.js';

const makeDC = (overrides = {}) => {
  const configManager = new ConfigManager({
    columns: [
      { field: 'sector', headerName: 'Secteur', groupable: true },
      { field: 'country', headerName: 'Pays', groupable: true },
      { field: 'volume', headerName: 'Volume' }
    ],
    grouping: {
      enabled: true,
      columns: ['sector', 'country'],
      aggregations: { volume: 'sum' },
      filterNormalize: overrides.filterNormalize || 'none',
      filterBy: overrides.filterBy || ['label', 'value'],
      ...overrides.grouping
    }
  });
  const logger = new GridLogger({ level: 'silent', emit: () => {} });
  const operatorRegistry = new FilterOperatorRegistry();
  const dc = new DataController({ configManager, logger, operatorRegistry });
  return { dc, configManager };
};

const sampleRows = [
  { sector: 'Énergie', country: 'France', volume: 100 },
  { sector: 'Énergie', country: 'France', volume: 200 },
  { sector: 'Énergie', country: 'USA', volume: 300 },
  { sector: 'Tech', country: 'France', volume: 400 },
  { sector: 'Tech', country: 'USA', volume: 500 }
];

describe('Grouping - DataController', () => {
  test('construit un arbre avec agrégations', () => {
    const { dc } = makeDC();
    dc.setRows(sampleRows);
    const tree = dc.getGroupTree();
    expect(Array.isArray(tree)).toBe(true);
    const energy = tree.find((n) => n.__group && n.value === 'Énergie');
    const tech = tree.find((n) => n.__group && n.value === 'Tech');
    expect(energy.aggregates.volume).toBe(600);
    expect(tech.aggregates.volume).toBe(900);
    expect(energy.children.length).toBeGreaterThan(0);
  });

  test('filtre diacritiques - "energie" matche "Énergie"', () => {
    const { dc, configManager } = makeDC({ filterNormalize: 'diacritics' });
    dc.setRows(sampleRows);
    const grouping = configManager.get().grouping || {};
    configManager.update({ grouping: { ...grouping, filterText: 'energie' } });
    // setRows reconstruit déjà, mais on simule un rebuild via setRows à nouveau
    dc.setRows(sampleRows);
    const tree = dc.getGroupTree();
    expect(tree.length).toBe(1);
    expect(tree[0].value).toBe('Énergie');
  });

  test('filtre par agrégats', () => {
    const { dc, configManager } = makeDC({ filterBy: ['aggregates'] });
    dc.setRows(sampleRows);
    const grouping = configManager.get().grouping || {};
    // filtrer sur "900" => nœud Tech (sum volume 900)
    configManager.update({ grouping: { ...grouping, filterText: '900' } });
    dc.setRows(sampleRows);
    const tree = dc.getGroupTree();
    expect(tree.length).toBe(1);
    expect(tree[0].value).toBe('Tech');
  });

  test('tri par agrégat (desc)', () => {
    const { dc, configManager } = makeDC({
      grouping: { groupSort: 'aggregate:volume:desc' }
    });
    dc.setRows(sampleRows);
    const tree = dc.getGroupTree();
    // Tech (900) doit apparaître avant Énergie (600)
    expect(tree[0].value).toBe('Tech');
    expect(tree[1].value).toBe('Énergie');
  });
});



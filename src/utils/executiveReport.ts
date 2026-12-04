import { ProntuarioRecord } from '../types/form';
import { getRecordOccurrences, getRecordPhotos } from './storage';

/**
 * Tokens oficiais da escala Azul e Cinza para Relatórios Executivos A4.
 */
export const REPORT_TOKENS = {
  navy: '#1B365D',
  steelBlue: '#2B5B84',
  slateBlue: '#6C93B8',
  iceBlue: '#DCE8F2',
  lightBlueGray: '#EBF0F5',
  subtleSurface: '#F7F9FB',
  neutralBorder: '#CBD5E1',
  textPrimary: '#1E293B',
  textSecondary: '#475569',
  targetLine: '#B91C1C',
  heatmapMinBg: '#E2E8F0',
  heatmapMinText: '#334155',
  heatmapMidBg: '#BFD7ED',
  heatmapMidText: '#1B365D',
  heatmapMaxBg: '#7BA7D7',
  heatmapMaxText: '#0F2942',
} as const;

export interface ReportFilters {
  periodMode: 'all' | 'month' | 'range';
  selectedMonth: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dimension1: string; // Ambiente / Setor ou 'all'
  dimension2: string; // Tipo de Ocorrência ou 'all'
  statusFilter: string; // Status ou 'all'
  targetPct: number; // Meta de referência (%)
}

export interface MacroKpiItem {
  label: string;
  value: string;
  subtext: string;
}

export interface MiniKpiItem {
  label: string;
  value: string;
}

export interface GroupedSeriesItem {
  label: string;
  fullLabel: string;
  series1: number; // Total
  series2: number; // Tratados (Corrigido/Arquivado/Em Análise)
  pct: number; // % de desempenho/tratativa
}

export interface SimpleBarItem {
  label: string;
  fullLabel: string;
  value: number;
  pct: number;
}

export interface PieSliceItem {
  label: string;
  value: number;
  pct: number;
  color: string;
}

export interface TimelinePoint {
  label: string;
  fullLabel: string;
  total: number;
  resolved: number;
  pct: number;
}

export interface ConsolidatedTableRow {
  dimension: string;
  notificacoes: number;
  ocorrencias: number;
  resolvidos: number;
  desempenhoPct: number;
}

export interface ExecutiveReportModel {
  headerLines: [string, string, string, string];
  executiveTitle: string;
  executiveSubtitle: string;
  contextPeriodLabel: string;
  contextDimension1Label: string;
  contextDimension2Label: string;
  contextStatusLabel: string;
  generatedAtLabel: string;
  targetPct: number;
  totalRecords: number;
  macroKpis: [MacroKpiItem, MacroKpiItem, MacroKpiItem, MacroKpiItem];

  // Bloco 5 — Esquerda (Volume por Dimensão 1 — Ambiente / Setor)
  block5LeftTitle: string;
  block5LeftMiniKpis: [MiniKpiItem, MiniKpiItem, MiniKpiItem];
  block5LeftSeries: GroupedSeriesItem[];
  block5LeftSeries1Label: string;
  block5LeftSeries2Label: string;
  block5LeftTargetValue: number;
  block5LeftTargetLabel: string;

  // Bloco 5 — Direita (Volume por Dimensão 2 — Tipo de Ocorrência)
  block5RightTitle: string;
  block5RightMiniKpis: [MiniKpiItem, MiniKpiItem, MiniKpiItem];
  block5RightSeries: SimpleBarItem[];
  block5RightTargetValue: number;
  block5RightTargetLabel: string;

  // Bloco 6 — Esquerda (Execução / Distribuição de Status e Evolução Temporal)
  block6LeftTitle: string;
  block6LeftMiniKpis: [MiniKpiItem, MiniKpiItem, MiniKpiItem];
  statusSlices: PieSliceItem[];
  timelinePoints: TimelinePoint[];

  // Bloco 6 — Direita (Tabela Consolidada + Heatmap de Desempenho %)
  block6RightTitle: string;
  block6RightMiniKpis: [MiniKpiItem, MiniKpiItem, MiniKpiItem];
  tableRows: ConsolidatedTableRow[];
  totalRow: ConsolidatedTableRow;
  heatmapMin: number;
  heatmapMedian: number;
  heatmapMax: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Calcula automaticamente a cor de fundo e texto na escala gradiente Azul e Cinza:
 * Menor (#E2E8F0 / #334155) -> Mediana (#BFD7ED / #1B365D) -> Maior (#7BA7D7 / #0F2942)
 */
export function getHeatmapCellStyle(
  value: number,
  minVal: number,
  maxVal: number
): { backgroundColor: string; color: string } {
  if (maxVal <= minVal) {
    if (value >= 50) {
      return {
        backgroundColor: REPORT_TOKENS.heatmapMidBg,
        color: REPORT_TOKENS.heatmapMidText,
      };
    }
    return {
      backgroundColor: REPORT_TOKENS.heatmapMinBg,
      color: REPORT_TOKENS.heatmapMinText,
    };
  }

  const ratio = Math.max(0, Math.min(1, (value - minVal) / (maxVal - minVal)));
  if (ratio <= 0.5) {
    const localT = ratio / 0.5;
    return {
      backgroundColor: lerpColor(REPORT_TOKENS.heatmapMinBg, REPORT_TOKENS.heatmapMidBg, localT),
      color: localT < 0.45 ? REPORT_TOKENS.heatmapMinText : REPORT_TOKENS.heatmapMidText,
    };
  }

  const localT = (ratio - 0.5) / 0.5;
  return {
    backgroundColor: lerpColor(REPORT_TOKENS.heatmapMidBg, REPORT_TOKENS.heatmapMaxBg, localT),
    color: localT < 0.55 ? REPORT_TOKENS.heatmapMidText : REPORT_TOKENS.heatmapMaxText,
  };
}

function formatBrDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = parseInt(month, 10) - 1;
  if (idx >= 0 && idx < 12) {
    return `${months[idx]}/${year}`;
  }
  return ym;
}

function abbreviateLabel(text: string, maxLen = 14): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function isResolvedStatus(status?: ProntuarioRecord['status']): boolean {
  return status === 'Corrigido' || status === 'Arquivado';
}

function isInProgressOrResolved(status?: ProntuarioRecord['status']): boolean {
  return status === 'Corrigido' || status === 'Arquivado' || status === 'Em Análise';
}

function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
  }
  return Math.round(sorted[mid] * 10) / 10;
}

export function extractFilterOptions(records: ProntuarioRecord[]) {
  const monthsSet = new Set<string>();
  const locationsSet = new Set<string>();
  const occurrencesSet = new Set<string>();
  const statusesSet = new Set<string>();

  for (const r of records) {
    if (r.dataIdentificacao && r.dataIdentificacao.length >= 7) {
      monthsSet.add(r.dataIdentificacao.slice(0, 7));
    }
    if (r.localizacao) locationsSet.add(r.localizacao);
    for (const occ of getRecordOccurrences(r)) {
      occurrencesSet.add(occ);
    }
    statusesSet.add(r.status || 'Pendente');
  }

  return {
    months: Array.from(monthsSet).sort().reverse(),
    locations: Array.from(locationsSet).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    occurrences: Array.from(occurrencesSet).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    statuses: Array.from(statusesSet),
  };
}

export function filterRecordsForReport(
  records: ProntuarioRecord[],
  filters: ReportFilters
): ProntuarioRecord[] {
  return records.filter((r) => {
    const dateStr = (r.dataIdentificacao || r.createdAt.slice(0, 10)).slice(0, 10);

    if (filters.periodMode === 'month' && filters.selectedMonth) {
      if (!dateStr.startsWith(filters.selectedMonth)) return false;
    } else if (filters.periodMode === 'range') {
      if (filters.startDate && dateStr < filters.startDate) return false;
      if (filters.endDate && dateStr > filters.endDate) return false;
    }

    if (filters.dimension1 !== 'all' && r.localizacao !== filters.dimension1) {
      return false;
    }

    if (filters.dimension2 !== 'all') {
      const occs = getRecordOccurrences(r);
      if (!occs.includes(filters.dimension2 as any)) return false;
    }

    if (filters.statusFilter !== 'all') {
      const st = r.status || 'Pendente';
      if (st !== filters.statusFilter) return false;
    }

    return true;
  });
}

export function buildExecutiveReportData(
  allRecords: ProntuarioRecord[],
  filters: ReportFilters
): ExecutiveReportModel {
  const filtered = filterRecordsForReport(allRecords, filters);
  const totalRecords = filtered.length;
  const targetPct = Math.max(10, Math.min(100, filters.targetPct || 80));

  // Período dinâmico derivado dos dados filtrados
  const sortedDates = filtered
    .map((r) => (r.dataIdentificacao || r.createdAt.slice(0, 10)).slice(0, 10))
    .filter(Boolean)
    .sort();

  let contextPeriodLabel = 'Sem registros no recorte';
  if (filters.periodMode === 'month' && filters.selectedMonth) {
    contextPeriodLabel = `Mês de referência: ${formatMonthLabel(filters.selectedMonth)}`;
  } else if (filters.periodMode === 'range' && (filters.startDate || filters.endDate)) {
    const fromLabel = filters.startDate ? formatBrDate(filters.startDate) : 'Início';
    const toLabel = filters.endDate ? formatBrDate(filters.endDate) : 'Atual';
    contextPeriodLabel = `${fromLabel} a ${toLabel}`;
  } else if (sortedDates.length > 0) {
    const first = sortedDates[0];
    const last = sortedDates[sortedDates.length - 1];
    contextPeriodLabel =
      first === last
        ? `Base integral (${formatBrDate(first)})`
        : `Base integral (${formatBrDate(first)} a ${formatBrDate(last)})`;
  }

  // Agregações gerais
  let totalOccurrences = 0;
  let resolvedCount = 0;
  let inProgressCount = 0;
  let pendingCount = 0;
  let archivedCount = 0;
  let correctedCount = 0;
  let recordsWithPhotos = 0;
  let totalPhotos = 0;
  let syncedDrivePhotos = 0;

  const locMap = new Map<
    string,
    { notificacoes: number; ocorrencias: number; tratados: number; resolvidos: number }
  >();
  const occMap = new Map<string, number>();

  for (const r of filtered) {
    const occs = getRecordOccurrences(r);
    const occCount = Math.max(1, occs.length);
    totalOccurrences += occs.length;

    const st = r.status || 'Pendente';
    if (st === 'Corrigido') correctedCount++;
    else if (st === 'Arquivado') archivedCount++;
    else if (st === 'Em Análise') inProgressCount++;
    else pendingCount++;

    const resolved = isResolvedStatus(st);
    const handled = isInProgressOrResolved(st);
    if (resolved) resolvedCount++;

    const photos = getRecordPhotos(r);
    if (photos.length > 0) recordsWithPhotos++;
    totalPhotos += photos.length;
    syncedDrivePhotos += photos.filter((p) => Boolean(p.driveFileUrl)).length;

    const locKey = r.localizacao || 'Não informado';
    const currentLoc = locMap.get(locKey) || {
      notificacoes: 0,
      ocorrencias: 0,
      tratados: 0,
      resolvidos: 0,
    };
    currentLoc.notificacoes += 1;
    currentLoc.ocorrencias += occCount;
    if (handled) currentLoc.tratados += 1;
    if (resolved) currentLoc.resolvidos += 1;
    locMap.set(locKey, currentLoc);

    for (const occ of occs) {
      occMap.set(occ, (occMap.get(occ) || 0) + 1);
    }
  }

  const activeLocationsCount = locMap.size;
  const activeOccurrenceTypesCount = occMap.size;

  // Taxa de tratativa (Em Análise + Corrigido + Arquivado) e taxa de resolução final
  const handledTotal = correctedCount + archivedCount + inProgressCount;
  const handlingPct = totalRecords > 0 ? Math.round((handledTotal / totalRecords) * 1000) / 10 : 0;
  const resolutionPct = totalRecords > 0 ? Math.round((resolvedCount / totalRecords) * 1000) / 10 : 0;
  const pendingPct = totalRecords > 0 ? Math.round((pendingCount / totalRecords) * 1000) / 10 : 0;
  const photoCoveragePct = totalRecords > 0 ? Math.round((recordsWithPhotos / totalRecords) * 1000) / 10 : 0;
  const metaAttainmentPct = targetPct > 0 ? Math.round((handlingPct / targetPct) * 1000) / 10 : 0;

  // Bloco 5 — Esquerda: Volume por Ambiente / Setor
  const sortedLocations = Array.from(locMap.entries()).sort(
    (a, b) => b[1].notificacoes - a[1].notificacoes || a[0].localeCompare(b[0], 'pt-BR')
  );

  const block5LeftSeries: GroupedSeriesItem[] = sortedLocations.slice(0, 7).map(([loc, stats]) => ({
    label: abbreviateLabel(loc, 12),
    fullLabel: loc,
    series1: stats.notificacoes,
    series2: stats.tratados,
    pct: stats.notificacoes > 0 ? Math.round((stats.tratados / stats.notificacoes) * 1000) / 10 : 0,
  }));

  const avgPerLocation =
    activeLocationsCount > 0 ? (totalRecords / activeLocationsCount).toFixed(1) : '0,0';
  const topLocationEntry = sortedLocations[0];
  const leftTargetValue =
    activeLocationsCount > 0
      ? Math.max(1, Math.round((totalRecords / activeLocationsCount) * (targetPct / 100) * 10) / 10)
      : 1;

  // Bloco 5 — Direita: Volume por Tipo de Ocorrência
  const sortedOccurrences = Array.from(occMap.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')
  );

  const block5RightSeries: SimpleBarItem[] = sortedOccurrences.slice(0, 7).map(([occ, count]) => ({
    label: abbreviateLabel(occ, 14),
    fullLabel: occ,
    value: count,
    pct: totalOccurrences > 0 ? Math.round((count / totalOccurrences) * 1000) / 10 : 0,
  }));

  const topOccEntry = sortedOccurrences[0];
  const avgOccurrencesPerRecord =
    totalRecords > 0 ? (totalOccurrences / totalRecords).toFixed(2).replace('.', ',') : '0,00';
  const rightAvgValue =
    activeOccurrenceTypesCount > 0
      ? Math.round((totalOccurrences / activeOccurrenceTypesCount) * 10) / 10
      : 1;

  // Bloco 6 — Esquerda: Pizza de Status + Evolução Temporal vs Meta
  const statusSlicesRaw: PieSliceItem[] = [
    {
      label: 'Corrigido',
      value: correctedCount,
      pct: totalRecords > 0 ? Math.round((correctedCount / totalRecords) * 1000) / 10 : 0,
      color: REPORT_TOKENS.navy,
    },
    {
      label: 'Em Análise',
      value: inProgressCount,
      pct: totalRecords > 0 ? Math.round((inProgressCount / totalRecords) * 1000) / 10 : 0,
      color: REPORT_TOKENS.steelBlue,
    },
    {
      label: 'Pendente',
      value: pendingCount,
      pct: totalRecords > 0 ? Math.round((pendingCount / totalRecords) * 1000) / 10 : 0,
      color: REPORT_TOKENS.slateBlue,
    },
    {
      label: 'Arquivado',
      value: archivedCount,
      pct: totalRecords > 0 ? Math.round((archivedCount / totalRecords) * 1000) / 10 : 0,
      color: REPORT_TOKENS.heatmapMidBg,
    },
  ];
  const statusSlices = statusSlicesRaw.filter((s) => s.value > 0);

  // Agrupamento temporal automático: por mês se houver >1 mês distinto, senão por dia
  const distinctMonths = new Set(sortedDates.map((d) => d.slice(0, 7)));
  const groupByMonth = distinctMonths.size > 1;
  const timelineMap = new Map<string, { total: number; handled: number }>();

  for (const r of filtered) {
    const rawDate = (r.dataIdentificacao || r.createdAt.slice(0, 10)).slice(0, 10);
    const key = groupByMonth ? rawDate.slice(0, 7) : rawDate;
    const item = timelineMap.get(key) || { total: 0, handled: 0 };
    item.total += 1;
    if (isInProgressOrResolved(r.status)) item.handled += 1;
    timelineMap.set(key, item);
  }

  const timelinePoints: TimelinePoint[] = Array.from(timelineMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([key, val]) => ({
      label: groupByMonth ? formatMonthLabel(key) : formatBrDate(key).slice(0, 5),
      fullLabel: groupByMonth ? formatMonthLabel(key) : formatBrDate(key),
      total: val.total,
      resolved: val.handled,
      pct: val.total > 0 ? Math.round((val.handled / val.total) * 1000) / 10 : 0,
    }));

  // Bloco 6 — Direita: Tabela Consolidada + Heatmap de Desempenho (%)
  const tableRows: ConsolidatedTableRow[] = sortedLocations.slice(0, 8).map(([loc, stats]) => {
    const desempenhoPct =
      stats.notificacoes > 0
        ? Math.round((stats.tratados / stats.notificacoes) * 1000) / 10
        : 0;
    return {
      dimension: loc,
      notificacoes: stats.notificacoes,
      ocorrencias: stats.ocorrencias,
      resolvidos: stats.tratados,
      desempenhoPct,
    };
  });

  const totalRow: ConsolidatedTableRow = {
    dimension: 'TOTAL PERÍODO',
    notificacoes: totalRecords,
    ocorrencias: totalOccurrences,
    resolvidos: handledTotal,
    desempenhoPct: handlingPct,
  };

  const perfValues = tableRows.map((r) => r.desempenhoPct);
  const heatmapMin = perfValues.length > 0 ? Math.min(...perfValues) : 0;
  const heatmapMax = perfValues.length > 0 ? Math.max(...perfValues) : 100;
  const heatmapMedian = calculateMedian(perfValues);

  const scopeSuffix =
    filters.dimension1 !== 'all' ? ` — ${filters.dimension1.toUpperCase()}` : '';

  const contextDimension1Label =
    filters.dimension1 === 'all'
      ? `Todos os Ambientes (${activeLocationsCount})`
      : filters.dimension1;

  const contextDimension2Label =
    filters.dimension2 === 'all'
      ? `Todas as Ocorrências (${activeOccurrenceTypesCount})`
      : filters.dimension2;

  const contextStatusLabel =
    filters.statusFilter === 'all' ? 'Todos os Status' : filters.statusFilter;

  const generatedAtLabel = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    headerLines: [
      'UNIVERSIDADE DE PERNAMBUCO · UPE',
      'CENTRO INTEGRADO DE SAÚDE AMAURY DE MEDEIROS · CISAM',
      'CONTROLE E AVALIAÇÃO · COMISSÃO DE REVISÃO DE PRONTUÁRIOS',
      `PAINEL CONSOLIDADO DE AUDITORIA DOCUMENTAL · EMITIDO EM ${generatedAtLabel}`,
    ],
    executiveTitle: `RELATÓRIO EXECUTIVO DE INDICADORES DE PRONTUÁRIOS${scopeSuffix}`,
    executiveSubtitle: `Escopo: Auditoria de Não-Conformidades Documentais · Instrumento: Registro Eletrônico de Ocorrências · Período: ${contextPeriodLabel} · Meta de Tratativa: ${targetPct}%`,
    contextPeriodLabel,
    contextDimension1Label,
    contextDimension2Label,
    contextStatusLabel,
    generatedAtLabel,
    targetPct,
    totalRecords,
    macroKpis: [
      {
        label: 'TOTAL DE NOTIFICAÇÕES',
        value: String(totalRecords),
        subtext: `${totalOccurrences} ocorrência(s) em ${activeLocationsCount} ambiente(s)`,
      },
      {
        label: 'ÍNDICE DE TRATATIVA',
        value: `${handlingPct.toFixed(1).replace('.', ',')}%`,
        subtext: `${handledTotal} de ${totalRecords} tratados · Meta ${targetPct}%`,
      },
      {
        label: 'PENDÊNCIAS EM ABERTO',
        value: String(pendingCount),
        subtext: `${pendingPct.toFixed(1).replace('.', ',')}% pendentes · ${resolutionPct.toFixed(1).replace('.', ',')}% concluídos`,
      },
      {
        label: 'COBERTURA DE EVIDÊNCIAS',
        value: `${photoCoveragePct.toFixed(1).replace('.', ',')}%`,
        subtext: `${totalPhotos} anexo(s) · ${syncedDrivePhotos} no Google Drive`,
      },
    ],

    block5LeftTitle: 'VOLUME QUANTITATIVO POR AMBIENTE / SETOR',
    block5LeftMiniKpis: [
      {
        label: 'Maior Volume',
        value: topLocationEntry ? `${abbreviateLabel(topLocationEntry[0], 11)} (${topLocationEntry[1].notificacoes})` : '-',
      },
      {
        label: 'Média / Setor',
        value: String(avgPerLocation).replace('.', ','),
      },
      {
        label: 'Setores Ativos',
        value: String(activeLocationsCount),
      },
    ],
    block5LeftSeries,
    block5LeftSeries1Label: 'Notificações',
    block5LeftSeries2Label: 'Em Tratativa/Concluído',
    block5LeftTargetValue: leftTargetValue,
    block5LeftTargetLabel: `Ref. Meta (${leftTargetValue})`,

    block5RightTitle: 'QUANTITATIVO POR TIPO DE OCORRÊNCIA',
    block5RightMiniKpis: [
      {
        label: 'Principal Tipo',
        value: topOccEntry ? abbreviateLabel(topOccEntry[0], 13) : '-',
      },
      {
        label: 'Ocorr. / Reg.',
        value: avgOccurrencesPerRecord,
      },
      {
        label: 'Tipos Ativos',
        value: String(activeOccurrenceTypesCount),
      },
    ],
    block5RightSeries,
    block5RightTargetValue: rightAvgValue,
    block5RightTargetLabel: `Média Ref. (${String(rightAvgValue).replace('.', ',')})`,

    block6LeftTitle: 'EXECUÇÃO DE STATUS & EVOLUÇÃO TEMPORAL VS. META',
    block6LeftMiniKpis: [
      {
        label: 'Concluídos',
        value: String(resolvedCount),
      },
      {
        label: 'Em Análise',
        value: String(inProgressCount),
      },
      {
        label: 'Ating. Meta',
        value: `${Math.min(999, metaAttainmentPct).toFixed(1).replace('.', ',')}%`,
      },
    ],
    statusSlices,
    timelinePoints,

    block6RightTitle: 'CONSOLIDADO POR AMBIENTE — DESEMPENHO (%)',
    block6RightMiniKpis: [
      {
        label: 'Maior (%)',
        value: `${heatmapMax.toFixed(1).replace('.', ',')}%`,
      },
      {
        label: 'Mediana (%)',
        value: `${heatmapMedian.toFixed(1).replace('.', ',')}%`,
      },
      {
        label: 'Menor (%)',
        value: `${heatmapMin.toFixed(1).replace('.', ',')}%`,
      },
    ],
    tableRows,
    totalRow,
    heatmapMin,
    heatmapMedian,
    heatmapMax,
  };
}

import React, { useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  PlusCircle,
  ClipboardList,
  Target,
} from 'lucide-react';
import { ProntuarioRecord } from '../types/form';
import { exportRecordsToCSV } from '../utils/storage';
import {
  ReportFilters,
  extractFilterOptions,
  filterRecordsForReport,
  buildExecutiveReportData,
} from '../utils/executiveReport';
import { ExecutiveIndicatorReport } from './ExecutiveIndicatorReport';

interface StatsDashboardProps {
  records: ProntuarioRecord[];
  onNavigateToRecords: () => void;
  onNavigateToForm: () => void;
}

const DEFAULT_FILTERS: ReportFilters = {
  periodMode: 'all',
  selectedMonth: '',
  startDate: '',
  endDate: '',
  dimension1: 'all',
  dimension2: 'all',
  statusFilter: 'all',
  targetPct: 80,
};

function formatMonthOption(ym: string): string {
  const [year, month] = ym.split('-');
  const names = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const idx = parseInt(month, 10) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} / ${year}` : ym;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  records,
  onNavigateToRecords,
  onNavigateToForm,
}) => {
  const [filters, setFilters] = useState<ReportFilters>(DEFAULT_FILTERS);

  const filterOptions = useMemo(() => extractFilterOptions(records), [records]);

  const filteredRecords = useMemo(
    () => filterRecordsForReport(records, filters),
    [records, filters]
  );

  const reportModel = useMemo(
    () => buildExecutiveReportData(records, filters),
    [records, filters]
  );

  const hasActiveFilters =
    filters.periodMode !== 'all' ||
    filters.dimension1 !== 'all' ||
    filters.dimension2 !== 'all' ||
    filters.statusFilter !== 'all' ||
    filters.targetPct !== 80;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportCsv = () => {
    exportRecordsToCSV(filteredRecords);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <div className="executive-a4-wrapper max-w-[920px] mx-auto py-5 sm:py-7 px-3 sm:px-4 space-y-5">
      {/* Barra Superior de Controles e Filtros Dinâmicos (oculta na impressão PDF) */}
      <div className="print:hidden bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2B5B84]">
              Relatório Executivo A4 · Base Dinâmica
            </span>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 mt-0.5">
              Gerador de Relatório de Indicadores
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Os 6 blocos, gráficos, metas e mapa de calor abaixo são recalculados automaticamente conforme os filtros ativos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1B365D] hover:bg-[#2B5B84] rounded-lg shadow-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Salvar PDF (A4)</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* Grade de Filtros Dinâmicos */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#2B5B84]" />
              Filtros do Relatório ({filteredRecords.length} de {records.length} registros ativos)
            </span>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-medium text-[#2B5B84] hover:text-[#1B365D] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpar filtros</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateToRecords}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Ver Registros</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToForm}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Nova Notificação</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {/* Filtro Global de Período */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-600">
                Período
              </label>
              <select
                value={filters.periodMode}
                onChange={(e) => {
                  const mode = e.target.value as ReportFilters['periodMode'];
                  setFilters((prev) => ({
                    ...prev,
                    periodMode: mode,
                    selectedMonth:
                      mode === 'month' ? prev.selectedMonth || filterOptions.months[0] || '' : '',
                  }));
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#2B5B84]"
              >
                <option value="all">Todos os períodos</option>
                {filterOptions.months.length > 0 && <option value="month">Por mês</option>}
                <option value="range">Intervalo de datas</option>
              </select>
            </div>

            {/* Dimensão 1: Ambiente / Setor */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-600">
                Dimensão 1 (Ambiente)
              </label>
              <select
                value={filters.dimension1}
                onChange={(e) => setFilters((prev) => ({ ...prev, dimension1: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#2B5B84]"
              >
                <option value="all">Todos os Ambientes</option>
                {filterOptions.locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Dimensão 2: Tipo de Ocorrência */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-600">
                Dimensão 2 (Ocorrência)
              </label>
              <select
                value={filters.dimension2}
                onChange={(e) => setFilters((prev) => ({ ...prev, dimension2: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#2B5B84]"
              >
                <option value="all">Todas as Ocorrências</option>
                {filterOptions.occurrences.map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-600">
                Status do Registro
              </label>
              <select
                value={filters.statusFilter}
                onChange={(e) => setFilters((prev) => ({ ...prev, statusFilter: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#2B5B84]"
              >
                <option value="all">Todos os Status</option>
                <option value="Pendente">Pendente</option>
                <option value="Em Análise">Em Análise</option>
                <option value="Corrigido">Corrigido</option>
                <option value="Arquivado">Arquivado</option>
              </select>
            </div>

            {/* Meta de Referência (%) */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-600 flex items-center gap-1">
                <Target className="w-3 h-3 text-[#B91C1C]" />
                <span>Meta de Tratativa (%)</span>
              </label>
              <select
                value={filters.targetPct}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, targetPct: Number(e.target.value) }))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#2B5B84]"
              >
                {[60, 70, 75, 80, 85, 90, 95, 100].map((v) => (
                  <option key={v} value={v}>
                    Meta {v}%
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Controles secundários de período quando "Por mês" ou "Intervalo" está ativo */}
          {filters.periodMode === 'month' && filterOptions.months.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-medium text-slate-500">Mês selecionado:</span>
              <select
                value={filters.selectedMonth}
                onChange={(e) => setFilters((prev) => ({ ...prev, selectedMonth: e.target.value }))}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              >
                {filterOptions.months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthOption(m)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {filters.periodMode === 'range' && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-medium text-slate-500">De:</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-medium text-slate-500">Até:</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Folha Única A4 Retrato (com scroll horizontal suave apenas em telas menores que 210mm) */}
      <div className="overflow-x-auto pb-2 print:overflow-visible print:pb-0">
        <ExecutiveIndicatorReport report={reportModel} />
      </div>
    </div>
  );
};

import React from 'react';
import { 
  Building2, 
  AlertTriangle, 
  FileCheck2, 
  PieChart, 
  ShieldAlert, 
  BarChart3, 
  FileSpreadsheet,
  ArrowRight
} from 'lucide-react';
import { ProntuarioRecord } from '../types/form';
import { exportRecordsToCSV, getRecordOccurrences } from '../utils/storage';

interface StatsDashboardProps {
  records: ProntuarioRecord[];
  onNavigateToRecords: () => void;
  onNavigateToForm: () => void;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({
  records,
  onNavigateToRecords,
  onNavigateToForm,
}) => {
  const total = records.length;

  // Breakdown by location
  const byLocation = records.reduce((acc, r) => {
    acc[r.localizacao] = (acc[r.localizacao] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Breakdown by occurrence (supports multiple occurrences per record)
  const byOccurrence = records.reduce((acc, r) => {
    for (const occ of getRecordOccurrences(r)) {
      acc[occ] = (acc[occ] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  // Specific occurrence counts
  const dnvCount = records.filter((r) =>
    getRecordOccurrences(r).some((occ) => occ.startsWith('DNV'))
  ).length;
  const rasuraCount = records.filter((r) =>
    getRecordOccurrences(r).includes('Rasura')
  ).length;
  const danificadoCount = records.filter((r) =>
    getRecordOccurrences(r).includes('Documento danificado ou rasgado')
  ).length;
  const folhaAvulsaCount = records.filter((r) =>
    getRecordOccurrences(r).includes('Folha avulsa sem protocolar')
  ).length;

  const sortedLocations = Object.entries(byLocation).sort((a, b) => b[1] - a[1]);
  const sortedOccurrences = Object.entries(byOccurrence).sort((a, b) => b[1] - a[1]);

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 px-4 space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Painel Gerencial · Controle e Avaliação
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Indicadores de Qualidade dos Prontuários
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitoramento de não-conformidades documentais no CISAM para a Comissão de Revisão de Prontuários (CRP).
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportRecordsToCSV(records)}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg shadow-xs flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          <span>Exportar Relatório CSV</span>
        </button>
      </div>

      {/* Key Metric Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Total Notificado</span>
          <span className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums block mt-1">
            {total}
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">Todas as inconsistências</span>
        </div>

        <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-xs bg-rose-50/20">
          <span className="text-xs text-rose-700 font-medium block">Rasuras em Prontuário</span>
          <span className="text-2xl sm:text-3xl font-bold text-rose-800 font-mono tabular-nums block mt-1">
            {rasuraCount}
          </span>
          <span className="text-[11px] text-rose-600/80 mt-1 block">
            {total > 0 ? `${Math.round((rasuraCount / total) * 100)}% do total` : '0%'}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs bg-amber-50/20">
          <span className="text-xs text-amber-800 font-medium block">Folhas e DNVs Avulsas</span>
          <span className="text-2xl sm:text-3xl font-bold text-amber-900 font-mono tabular-nums block mt-1">
            {dnvCount + folhaAvulsaCount}
          </span>
          <span className="text-[11px] text-amber-700/80 mt-1 block">Risco de perda documental</span>
        </div>

        <div className="bg-white rounded-xl border border-sky-200 p-4 shadow-xs bg-sky-50/20">
          <span className="text-xs text-sky-800 font-medium block">Documentos Danificados</span>
          <span className="text-2xl sm:text-3xl font-bold text-sky-900 font-mono tabular-nums block mt-1">
            {danificadoCount}
          </span>
          <span className="text-[11px] text-sky-700/80 mt-1 block">Necessitam restauração</span>
        </div>
      </div>

      {/* Breakdown Grids */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sectors / Locations */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-700" />
              Ocorrências por Setor / Ambiente
            </h2>
            <span className="text-xs text-slate-400 font-mono">{sortedLocations.length} setores</span>
          </div>

          <div className="space-y-3">
            {sortedLocations.map(([loc, count]) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={loc} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-800 truncate">{loc}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-600 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Occurrences Types */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Distribuição por Tipo de Falha
            </h2>
            <span className="text-xs text-slate-400 font-mono">{sortedOccurrences.length} tipos</span>
          </div>

          <div className="space-y-3">
            {sortedOccurrences.map(([occ, count]) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={occ} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-800 truncate">{occ}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        occ.includes('Rasura')
                          ? 'bg-rose-500'
                          : occ.includes('DNV')
                          ? 'bg-amber-500'
                          : 'bg-indigo-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Guidelines Box */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-sky-700" />
          Diretrizes da Comissão de Revisão de Prontuários (CRP - CISAM)
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Conforme a Resolução CFM nº 1.638/2002 e normas institucionais do CISAM, as anotações nos prontuários médicos não devem conter rasuras, corretivos ou campos em branco. Quaisquer correções devem ser efetuadas entre parênteses ou com a expressão &quot;digo&quot;, acompanhadas de data, carimbo e assinatura do profissional.
        </p>
      </div>
    </div>
  );
};

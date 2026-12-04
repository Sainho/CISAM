import React from 'react';
import {
  ExecutiveReportModel,
  REPORT_TOKENS,
  getHeatmapCellStyle,
} from '../utils/executiveReport';
import {
  GroupedBarChart,
  SimpleBarChart,
  BlueGrayPieChart,
  TimelineVsTargetChart,
} from './ExecutiveReportCharts';

interface ExecutiveIndicatorReportProps {
  report: ExecutiveReportModel;
}

const BASE_URL = import.meta.env.BASE_URL || '/';
const LEFT_LOGO_SRC = `${BASE_URL}assets/aistudio/Imagem1_63d3eb0c.png`;
const RIGHT_LOGO_SRC = `${BASE_URL}assets/aistudio/Imagem3_b8694895.png`;

export const ExecutiveIndicatorReport: React.FC<ExecutiveIndicatorReportProps> = ({ report }) => {
  const totalHeatmap = getHeatmapCellStyle(
    report.totalRow.desempenhoPct,
    report.heatmapMin,
    report.heatmapMax
  );

  return (
    <article
      className="executive-a4-sheet font-report-roboto bg-white mx-auto shadow-md border border-[#CBD5E1] text-[#1E293B] flex flex-col justify-between"
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        borderRight: `4px solid ${REPORT_TOKENS.steelBlue}`,
        padding: '8.5mm 10mm 7.5mm 10mm',
        boxSizing: 'border-box',
      }}
    >
      <div className="flex flex-col gap-[6px] flex-1 min-h-0">
        {/* ================================================================
            BLOCO 1 — CABEÇALHO INSTITUCIONAL (3 colunas + linha inferior #1B365D)
        ================================================================ */}
        <section
          className="grid grid-cols-[118px_1fr_118px] items-center gap-2 pb-[6px]"
          style={{ borderBottom: `2px solid ${REPORT_TOKENS.navy}` }}
        >
          <div className="flex items-center justify-start">
            <img
              src={LEFT_LOGO_SRC}
              alt="CISAM - Centro Universitário Integrado de Saúde Amaury de Medeiros - UPE"
              referrerPolicy="no-referrer"
              className="max-h-[42px] max-w-[114px] w-auto h-auto object-contain block"
            />
          </div>

          <div className="text-center leading-[1.25] space-y-[1px]">
            <p className="text-[7.8pt] font-bold tracking-wide" style={{ color: REPORT_TOKENS.navy }}>
              {report.headerLines[0]}
            </p>
            <p className="text-[7.2pt] font-bold" style={{ color: REPORT_TOKENS.textPrimary }}>
              {report.headerLines[1]}
            </p>
            <p className="text-[6.8pt] font-medium" style={{ color: REPORT_TOKENS.steelBlue }}>
              {report.headerLines[2]}
            </p>
            <p className="text-[6pt] font-normal" style={{ color: REPORT_TOKENS.textSecondary }}>
              {report.headerLines[3]}
            </p>
          </div>

          <div className="flex items-center justify-end">
            <img
              src={RIGHT_LOGO_SRC}
              alt="Complexo Hospitalar Universitário Prof. Dr. Enio Lustosa Cantarelli - UPE"
              referrerPolicy="no-referrer"
              className="max-h-[42px] max-w-[114px] w-auto h-auto object-contain block ml-auto"
            />
          </div>
        </section>

        {/* ================================================================
            BLOCO 2 — TÍTULO EXECUTIVO (#2B5B84 + faixa subtítulo #F7F9FB)
        ================================================================ */}
        <section className="border" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
          <div
            className="px-3 py-[5px] text-center"
            style={{ backgroundColor: REPORT_TOKENS.steelBlue }}
          >
            <h1 className="text-[9.5pt] font-bold uppercase tracking-[0.04em] text-white leading-tight">
              {report.executiveTitle}
            </h1>
          </div>
          <div
            className="px-3 py-[4px] text-center border-t"
            style={{
              backgroundColor: REPORT_TOKENS.subtleSurface,
              borderColor: REPORT_TOKENS.neutralBorder,
            }}
          >
            <p className="text-[6.8pt] leading-snug" style={{ color: REPORT_TOKENS.textSecondary }}>
              {report.executiveSubtitle}
            </p>
          </div>
        </section>

        {/* ================================================================
            BLOCO 3 — BARRA DE CONTEXTO / FILTROS ATIVOS (#EBF0F5)
        ================================================================ */}
        <section
          className="flex items-center justify-between gap-2 px-2.5 py-[4px] border text-[6.5pt]"
          style={{
            backgroundColor: REPORT_TOKENS.lightBlueGray,
            borderColor: REPORT_TOKENS.neutralBorder,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="px-1.5 py-[2px] font-bold uppercase tracking-wider text-white shrink-0 text-[6pt]"
              style={{ backgroundColor: REPORT_TOKENS.navy }}
            >
              FILTRO GLOBAL DE PERÍODO
            </span>
            <span className="font-bold truncate" style={{ color: REPORT_TOKENS.textPrimary }}>
              {report.contextPeriodLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-[#475569]">
            <span>
              <strong className="text-[#1B365D]">Dimensão 1:</strong> {report.contextDimension1Label}
            </span>
            <span aria-hidden="true">|</span>
            <span>
              <strong className="text-[#1B365D]">Dimensão 2:</strong> {report.contextDimension2Label}
            </span>
            <span aria-hidden="true">|</span>
            <span>
              <strong className="text-[#1B365D]">Status:</strong> {report.contextStatusLabel}
            </span>
          </div>
        </section>

        {/* ================================================================
            BLOCO 4 — GRADE DE 4 MACRO KPIs
        ================================================================ */}
        <section className="grid grid-cols-4 gap-[6px]">
          {report.macroKpis.map((kpi) => (
            <div
              key={kpi.label}
              className="border flex flex-col justify-between"
              style={{ borderColor: REPORT_TOKENS.neutralBorder }}
            >
              <div
                className="px-2 py-[3.5px] text-center border-b"
                style={{
                  backgroundColor: REPORT_TOKENS.iceBlue,
                  borderColor: REPORT_TOKENS.neutralBorder,
                }}
              >
                <span
                  className="text-[6.3pt] font-bold uppercase tracking-[0.03em] block truncate"
                  style={{ color: REPORT_TOKENS.navy }}
                >
                  {kpi.label}
                </span>
              </div>

              <div className="py-[6px] px-2 text-center bg-white">
                <span
                  className="text-[10pt] font-bold tabular-nums leading-none block"
                  style={{ color: REPORT_TOKENS.textPrimary }}
                >
                  {kpi.value}
                </span>
              </div>

              <div
                className="px-2 py-[3px] text-center border-t"
                style={{
                  backgroundColor: REPORT_TOKENS.subtleSurface,
                  borderColor: REPORT_TOKENS.neutralBorder,
                }}
              >
                <span
                  className="text-[6pt] block truncate"
                  style={{ color: REPORT_TOKENS.textSecondary }}
                  title={kpi.subtext}
                >
                  {kpi.subtext}
                </span>
              </div>
            </div>
          ))}
        </section>

        {/* ================================================================
            BLOCO 5 — GRID SIMÉTRICO EM 2 COLUNAS (EIXO ANALÍTICO SUPERIOR)
        ================================================================ */}
        <section className="grid grid-cols-2 gap-[8px]">
          {/* Coluna Esquerda — Dimensão 1 */}
          <div className="border flex flex-col bg-white" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
            <div
              className="px-2.5 py-[4px] flex items-center justify-between"
              style={{ backgroundColor: REPORT_TOKENS.steelBlue }}
            >
              <h2 className="text-[7pt] font-bold uppercase tracking-[0.03em] text-white truncate">
                {report.block5LeftTitle}
              </h2>
              <span className="text-[6pt] text-white/85 shrink-0">Eixo Quantitativo</span>
            </div>

            {/* 3 Mini KPIs */}
            <div
              className="grid grid-cols-3 border-b"
              style={{
                borderColor: REPORT_TOKENS.neutralBorder,
                backgroundColor: REPORT_TOKENS.subtleSurface,
              }}
            >
              {report.block5LeftMiniKpis.map((mk, idx) => (
                <div
                  key={mk.label}
                  className="px-2 py-[4px] text-center"
                  style={
                    idx > 0
                      ? { borderLeft: `1px solid ${REPORT_TOKENS.neutralBorder}` }
                      : undefined
                  }
                >
                  <span className="text-[5.8pt] uppercase block text-[#475569]">{mk.label}</span>
                  <span className="text-[7.5pt] font-bold text-[#1E293B] tabular-nums block truncate">
                    {mk.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-2 flex-1">
              <GroupedBarChart
                data={report.block5LeftSeries}
                series1Label={report.block5LeftSeries1Label}
                series2Label={report.block5LeftSeries2Label}
                targetValue={report.block5LeftTargetValue}
                targetLabel={report.block5LeftTargetLabel}
              />
            </div>
          </div>

          {/* Coluna Direita — Dimensão 2 */}
          <div className="border flex flex-col bg-white" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
            <div
              className="px-2.5 py-[4px] flex items-center justify-between"
              style={{ backgroundColor: REPORT_TOKENS.steelBlue }}
            >
              <h2 className="text-[7pt] font-bold uppercase tracking-[0.03em] text-white truncate">
                {report.block5RightTitle}
              </h2>
              <span className="text-[6pt] text-white/85 shrink-0">Comparativo</span>
            </div>

            {/* 3 Mini KPIs */}
            <div
              className="grid grid-cols-3 border-b"
              style={{
                borderColor: REPORT_TOKENS.neutralBorder,
                backgroundColor: REPORT_TOKENS.subtleSurface,
              }}
            >
              {report.block5RightMiniKpis.map((mk, idx) => (
                <div
                  key={mk.label}
                  className="px-2 py-[4px] text-center"
                  style={
                    idx > 0
                      ? { borderLeft: `1px solid ${REPORT_TOKENS.neutralBorder}` }
                      : undefined
                  }
                >
                  <span className="text-[5.8pt] uppercase block text-[#475569]">{mk.label}</span>
                  <span className="text-[7.5pt] font-bold text-[#1E293B] tabular-nums block truncate">
                    {mk.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-2 flex-1">
              <SimpleBarChart
                data={report.block5RightSeries}
                targetValue={report.block5RightTargetValue}
                targetLabel={report.block5RightTargetLabel}
              />
            </div>
          </div>
        </section>

        {/* ================================================================
            BLOCO 6 — GRID SIMÉTRICO EM 2 COLUNAS (EIXO ANALÍTICO INFERIOR)
        ================================================================ */}
        <section className="grid grid-cols-2 gap-[8px] flex-1 min-h-0">
          {/* Coluna Esquerda — Execução (Pizza + Evolução Temporal vs. Meta) */}
          <div className="border flex flex-col bg-white min-h-0" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
            <div
              className="px-2.5 py-[4px] flex items-center justify-between"
              style={{ backgroundColor: REPORT_TOKENS.steelBlue }}
            >
              <h2 className="text-[7pt] font-bold uppercase tracking-[0.03em] text-white truncate">
                {report.block6LeftTitle}
              </h2>
              <span className="text-[6pt] text-white/85 shrink-0">Execução</span>
            </div>

            {/* 3 Mini KPIs */}
            <div
              className="grid grid-cols-3 border-b"
              style={{
                borderColor: REPORT_TOKENS.neutralBorder,
                backgroundColor: REPORT_TOKENS.subtleSurface,
              }}
            >
              {report.block6LeftMiniKpis.map((mk, idx) => (
                <div
                  key={mk.label}
                  className="px-2 py-[4px] text-center"
                  style={
                    idx > 0
                      ? { borderLeft: `1px solid ${REPORT_TOKENS.neutralBorder}` }
                      : undefined
                  }
                >
                  <span className="text-[5.8pt] uppercase block text-[#475569]">{mk.label}</span>
                  <span className="text-[7.5pt] font-bold text-[#1E293B] tabular-nums block truncate">
                    {mk.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 min-h-0">
              <div>
                <p className="text-[6.3pt] font-bold uppercase text-[#1B365D] mb-1.5">
                  Distribuição Proporcional por Status
                </p>
                <BlueGrayPieChart slices={report.statusSlices} />
              </div>

              <div className="pt-2 border-t" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
                <p className="text-[6.3pt] font-bold uppercase text-[#1B365D] mb-1">
                  Evolução Temporal de Tratativa vs. Meta ({report.targetPct}%)
                </p>
                <TimelineVsTargetChart
                  points={report.timelinePoints}
                  targetPct={report.targetPct}
                />
              </div>
            </div>
          </div>

          {/* Coluna Direita — Tabela Consolidada + Heatmap de Desempenho (%) */}
          <div className="border flex flex-col bg-white min-h-0" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
            <div
              className="px-2.5 py-[4px] flex items-center justify-between"
              style={{ backgroundColor: REPORT_TOKENS.steelBlue }}
            >
              <h2 className="text-[7pt] font-bold uppercase tracking-[0.03em] text-white truncate">
                {report.block6RightTitle}
              </h2>
              <span className="text-[6pt] text-white/85 shrink-0">Detalhamento</span>
            </div>

            {/* 3 Mini KPIs */}
            <div
              className="grid grid-cols-3 border-b"
              style={{
                borderColor: REPORT_TOKENS.neutralBorder,
                backgroundColor: REPORT_TOKENS.subtleSurface,
              }}
            >
              {report.block6RightMiniKpis.map((mk, idx) => (
                <div
                  key={mk.label}
                  className="px-2 py-[4px] text-center"
                  style={
                    idx > 0
                      ? { borderLeft: `1px solid ${REPORT_TOKENS.neutralBorder}` }
                      : undefined
                  }
                >
                  <span className="text-[5.8pt] uppercase block text-[#475569]">{mk.label}</span>
                  <span className="text-[7.5pt] font-bold text-[#1E293B] tabular-nums block truncate">
                    {mk.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Tabela Consolidada */}
            <div className="p-2 flex-1 flex flex-col justify-between gap-2 min-h-0">
              <div className="overflow-hidden border" style={{ borderColor: REPORT_TOKENS.neutralBorder }}>
                <table className="w-full border-collapse text-[6.5pt]">
                  <thead>
                    <tr
                      style={{
                        backgroundColor: REPORT_TOKENS.iceBlue,
                        color: REPORT_TOKENS.navy,
                      }}
                    >
                      <th
                        className="text-left font-bold py-[4px] px-1.5 border-b"
                        style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                      >
                        Ambiente / Setor
                      </th>
                      <th
                        className="text-right font-bold py-[4px] px-1 border-b w-[38px]"
                        style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                      >
                        Notif.
                      </th>
                      <th
                        className="text-right font-bold py-[4px] px-1 border-b w-[38px]"
                        style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                      >
                        Ocorr.
                      </th>
                      <th
                        className="text-right font-bold py-[4px] px-1 border-b w-[40px]"
                        style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                      >
                        Trat.
                      </th>
                      <th
                        className="text-right font-bold py-[4px] px-1.5 border-b w-[54px]"
                        style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                      >
                        Desemp. (%)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.tableRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-5 px-2 text-center text-[#475569]"
                        >
                          Nenhum registro encontrado para os filtros aplicados.
                        </td>
                      </tr>
                    ) : (
                      report.tableRows.map((row) => {
                        const hm = getHeatmapCellStyle(
                          row.desempenhoPct,
                          report.heatmapMin,
                          report.heatmapMax
                        );
                        return (
                          <tr
                            key={row.dimension}
                            className="border-b"
                            style={{ borderColor: REPORT_TOKENS.neutralBorder }}
                          >
                            <td className="py-[3.5px] px-1.5 font-medium text-[#1E293B] truncate max-w-[125px]">
                              {row.dimension}
                            </td>
                            <td className="py-[3.5px] px-1 text-right tabular-nums text-[#1E293B]">
                              {row.notificacoes}
                            </td>
                            <td className="py-[3.5px] px-1 text-right tabular-nums text-[#475569]">
                              {row.ocorrencias}
                            </td>
                            <td className="py-[3.5px] px-1 text-right tabular-nums text-[#1E293B]">
                              {row.resolvidos}
                            </td>
                            <td
                              className="py-[3.5px] px-1.5 text-right font-bold tabular-nums"
                              style={{
                                backgroundColor: hm.backgroundColor,
                                color: hm.color,
                              }}
                            >
                              {row.desempenhoPct.toFixed(1).replace('.', ',')}%
                            </td>
                          </tr>
                        );
                      })
                    )}

                    {/* Linha TOTAL PERÍODO */}
                    <tr
                      className="font-bold border-t-[1.5px]"
                      style={{
                        backgroundColor: REPORT_TOKENS.lightBlueGray,
                        borderColor: REPORT_TOKENS.navy,
                        color: REPORT_TOKENS.navy,
                      }}
                    >
                      <td className="py-[4.5px] px-1.5 uppercase tracking-wide">
                        {report.totalRow.dimension}
                      </td>
                      <td className="py-[4.5px] px-1 text-right tabular-nums">
                        {report.totalRow.notificacoes}
                      </td>
                      <td className="py-[4.5px] px-1 text-right tabular-nums">
                        {report.totalRow.ocorrencias}
                      </td>
                      <td className="py-[4.5px] px-1 text-right tabular-nums">
                        {report.totalRow.resolvidos}
                      </td>
                      <td
                        className="py-[4.5px] px-1.5 text-right tabular-nums"
                        style={{
                          backgroundColor: totalHeatmap.backgroundColor,
                          color: totalHeatmap.color,
                        }}
                      >
                        {report.totalRow.desempenhoPct.toFixed(1).replace('.', ',')}%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Barra de Legenda do Heatmap */}
              <div
                className="p-2 border space-y-1"
                style={{
                  backgroundColor: REPORT_TOKENS.subtleSurface,
                  borderColor: REPORT_TOKENS.neutralBorder,
                }}
              >
                <div className="flex items-center justify-between text-[6pt] font-bold" style={{ color: REPORT_TOKENS.navy }}>
                  <span>Legenda de Desempenho (%) • Escala Gradiente (Menor / Mediana / Maior)</span>
                </div>
                <div
                  className="h-[8px] w-full border"
                  style={{
                    borderColor: REPORT_TOKENS.neutralBorder,
                    background: `linear-gradient(90deg, ${REPORT_TOKENS.heatmapMinBg} 0%, ${REPORT_TOKENS.heatmapMidBg} 50%, ${REPORT_TOKENS.heatmapMaxBg} 100%)`,
                  }}
                />
                <div className="flex items-center justify-between text-[5.8pt] tabular-nums" style={{ color: REPORT_TOKENS.textSecondary }}>
                  <span>
                    Menor ({report.heatmapMin.toFixed(1).replace('.', ',')}%)
                  </span>
                  <span>
                    Mediana ({report.heatmapMedian.toFixed(1).replace('.', ',')}%)
                  </span>
                  <span>
                    Maior ({report.heatmapMax.toFixed(1).replace('.', ',')}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Rodapé Institucional Compacto */}
      <footer
        className="pt-[5px] mt-[5px] border-t flex items-center justify-between text-[6pt]"
        style={{
          borderColor: REPORT_TOKENS.neutralBorder,
          color: REPORT_TOKENS.textSecondary,
        }}
      >
        <span>
          CISAM / UPE · Setor de Controle e Avaliação · Relatório gerado dinamicamente da base ativa
        </span>
        <span className="tabular-nums">
          Página 1 de 1 · A4 Retrato · {report.generatedAtLabel}
        </span>
      </footer>
    </article>
  );
};

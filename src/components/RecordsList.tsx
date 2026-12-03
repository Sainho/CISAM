import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Trash2, 
  PlusCircle, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  Building2,
  Calendar,
  ExternalLink,
  FolderLock
} from 'lucide-react';
import { ProntuarioRecord, LocationOption, OccurrenceType } from '../types/form';
import { exportRecordsToCSV, getRecordPhotos, getRecordOccurrences, getOccurrenceDetail } from '../utils/storage';
import { CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';

interface RecordsListProps {
  records: ProntuarioRecord[];
  onSelectRecord: (record: ProntuarioRecord) => void;
  onDeleteRecord: (id: string) => void;
  onNewRecord: () => void;
}

export const RecordsList: React.FC<RecordsListProps> = ({
  records,
  onSelectRecord,
  onDeleteRecord,
  onNewRecord,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      const occurrences = getRecordOccurrences(r);
      const occurrenceText = occurrences
        .map((type) => `${type} ${getOccurrenceDetail(r, type) || ''}`)
        .join(' ')
        .toLowerCase();

      const matchSearch =
        q === '' ||
        (r.paciente || '').toLowerCase().includes(q) ||
        (r.prontuario || '').toLowerCase().includes(q) ||
        r.protocolNumber.toLowerCase().includes(q) ||
        occurrenceText.includes(q);

      const matchLocation =
        selectedLocation === 'all' || r.localizacao === selectedLocation;

      const matchType =
        selectedType === 'all' || occurrences.includes(selectedType as OccurrenceType);

      return matchSearch && matchLocation && matchType;
    });
  }, [records, searchTerm, selectedLocation, selectedType]);

  const handleExport = () => {
    exportRecordsToCSV(filteredRecords);
  };

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-8 px-4 space-y-6">
      {/* Top Banner and Summary */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            Auditoria de Prontuários
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Notificações Registradas no CISAM
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Histórico de falhas, danos ou inconsistências notificadas pelo setor de Controle e Avaliação.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Drive Folder Link */}
          <a
            href={CISAM_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg shadow-2xs flex items-center gap-1.5 transition-colors"
            title="Abrir pasta de armazenamento do CISAM no Google Drive"
          >
            <FolderLock className="w-3.5 h-3.5 text-sky-700" />
            <span>Pasta no Drive</span>
            <ExternalLink className="w-3 h-3 text-sky-500" />
          </a>

          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Exportar planilha compatível com Microsoft Excel"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={onNewRecord}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Nova Notificação</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por paciente, prontuário..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500 text-slate-700"
            >
              <option value="all">Todos os Ambientes / Setores</option>
              <option value="Controle e Avaliação">Controle e Avaliação</option>
              <option value="UCI">UCI</option>
              <option value="Sala de Parto">Sala de Parto</option>
              <option value="Alto Risco">Alto Risco</option>
              <option value="CPN">CPN</option>
              <option value="Alojamento">Alojamento</option>
              <option value="Ginecologia">Ginecologia</option>
              <option value="Triagem">Triagem</option>
              <option value="Outro local">Outro local</option>
            </select>
          </div>

          <div>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500 text-slate-700"
            >
              <option value="all">Todos os Tipos de Ocorrência</option>
              <option value="Rasura">Rasura</option>
              <option value="Documento danificado ou rasgado">Documento danificado ou rasgado</option>
              <option value="Folha avulsa sem protocolar">Folha avulsa sem protocolar</option>
              <option value="DNV rosa avulsa">DNV rosa avulsa</option>
              <option value="DNV branca">DNV branca</option>
              <option value="DNV amarela">DNV amarela</option>
              <option value="Ausência de Documento">Ausência de Documento</option>
              <option value="Documento de Terceiro">Documento de Terceiro</option>
              <option value="Anexo indevido">Anexo indevido</option>
              <option value="Outro">Outro</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
          <span>Exibindo <strong>{filteredRecords.length}</strong> de <strong>{records.length}</strong> registros</span>
          {(searchTerm || selectedLocation !== 'all' || selectedType !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedLocation('all');
                setSelectedType('all');
              }}
              className="text-sky-700 hover:text-sky-900 font-medium cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Table list */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-800">
            Nenhuma notificação encontrada
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
            Não foram localizados registros com os filtros atuais ou ainda não há novas notificações cadastradas.
          </p>
          <button
            type="button"
            onClick={onNewRecord}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg inline-flex items-center gap-1.5 transition-colors mt-2 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Cadastrar Primeira Notificação</span>
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Protocolo / Data</th>
                  <th className="py-3 px-4">Paciente & Prontuário</th>
                  <th className="py-3 px-4">Ambiente</th>
                  <th className="py-3 px-4">Tipo de Ocorrência</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Google Drive</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredRecords.map((r) => {
                  const formattedDate = new Date(r.dataIdentificacao + 'T12:00:00').toLocaleDateString('pt-BR');
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => onSelectRecord(r)}
                    >
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-sky-800 block">
                          {r.protocolNumber}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formattedDate}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`block truncate max-w-[200px] ${
                            r.paciente?.trim()
                              ? 'font-semibold text-slate-900'
                              : 'italic text-slate-400 font-normal'
                          }`}
                        >
                          {r.paciente?.trim() || 'Não identificado'}
                        </span>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-mono font-medium">
                            Pront.: {r.prontuario?.trim() || 'Não identificado'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800 block">
                          {r.localizacao}
                        </span>
                        {r.localizacao === 'Controle e Avaliação' && (
                          <span className="text-[11px] text-slate-400 block leading-tight mt-0.5">
                            *identificado na organização do prontuário
                          </span>
                        )}
                        {r.descricaoLocalizacao && (
                          <span className="text-[11px] text-slate-400 block truncate max-w-[140px]">
                            {r.descricaoLocalizacao}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          {getRecordOccurrences(r).map((occ) => {
                            const detail = getOccurrenceDetail(r, occ);
                            return (
                              <div key={occ}>
                                <span className="font-medium text-slate-800 block leading-snug">
                                  {occ}
                                </span>
                                {detail && (
                                  <span className="text-[11px] text-slate-400 block truncate max-w-[180px]">
                                    {detail}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-sm text-[11px] font-medium ${
                            r.status === 'Corrigido'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : r.status === 'Em Análise'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : r.status === 'Arquivado'
                              ? 'bg-slate-100 text-slate-600 border border-slate-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {r.status || 'Pendente'}
                        </span>
                      </td>

                      {/* Google Drive Status column */}
                      <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        {(() => {
                          const photos = getRecordPhotos(r);
                          const syncedPhotos = photos.filter((p) => p.driveFileUrl);
                          if (syncedPhotos.length > 0) {
                            return (
                              <a
                                href={syncedPhotos[0].driveFileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-md transition-colors"
                                title={
                                  syncedPhotos.length === 1
                                    ? 'Ver foto no Google Drive'
                                    : `${syncedPhotos.length} fotos no Google Drive`
                                }
                              >
                                <FolderLock className="w-3 h-3 text-sky-600" />
                                <span>
                                  {syncedPhotos.length === 1 ? 'No Drive' : `${syncedPhotos.length} no Drive`}
                                </span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            );
                          }
                          if (photos.length > 0) {
                            return (
                              <span
                                className="text-[10px] text-slate-400 block cursor-help"
                                title="Fotos salvas localmente. Abra os detalhes para enviar ao Google Drive."
                              >
                                Local ({photos.length})
                              </span>
                            );
                          }
                          return <span className="text-[11px] text-slate-300">-</span>;
                        })()}
                      </td>

                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectRecord(r)}
                            className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-md transition-colors cursor-pointer"
                            title="Visualizar detalhes e comprovante"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Deseja excluir a notificação ${r.protocolNumber}?`)) {
                                onDeleteRecord(r.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                            title="Excluir notificação"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { 
  X, 
  Printer, 
  Tag, 
  ExternalLink, 
  FolderLock, 
  CloudUpload, 
  CheckCircle2, 
  Loader2,
  AlertCircle 
} from 'lucide-react';
import { ProntuarioRecord } from '../types/form';
import { uploadPhotoToDrive, buildProntuarioFileName, CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';
import { getRecordPhotos, updateRecordPhotos } from '../utils/storage';

interface RecordDetailModalProps {
  record: ProntuarioRecord | null;
  onClose: () => void;
  onUpdateStatus: (id: string, status: ProntuarioRecord['status']) => void;
  onRecordUpdated?: (updated: ProntuarioRecord) => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  onClose,
  onUpdateStatus,
  onRecordUpdated,
}) => {
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  if (!record) return null;

  const handlePrint = () => {
    window.print();
  };

  const photos = getRecordPhotos(record);
  const hasUnsyncedPhotos = photos.some((p) => !p.driveFileUrl);

  const handleSyncToDrive = async () => {
    if (photos.length === 0) return;
    setIsSyncingDrive(true);
    setSyncError(null);

    const updatedPhotos = [...photos];
    try {
      for (let i = 0; i < updatedPhotos.length; i++) {
        const photo = updatedPhotos[i];
        const targetFileName = buildProntuarioFileName(
          record.prontuario,
          i,
          updatedPhotos.length,
          photo.name,
          photo.url
        );

        if (photo.driveFileUrl) {
          updatedPhotos[i] = { ...photo, name: targetFileName };
          continue;
        }

        const driveResult = await uploadPhotoToDrive({
          dataUrl: photo.url,
          fileName: targetFileName,
          patientName: record.paciente,
          protocolNumber: record.prontuario,
        });

        updatedPhotos[i] = {
          ...photo,
          name: driveResult.name || targetFileName,
          driveFileId: driveResult.id,
          driveFileUrl: driveResult.webViewLink,
        };
      }

      updateRecordPhotos(record.id, updatedPhotos, CISAM_DRIVE_FOLDER_URL);

      if (onRecordUpdated) {
        const first = updatedPhotos[0];
        onRecordUpdated({
          ...record,
          fotos: updatedPhotos,
          fotoUrl: first?.url || record.fotoUrl,
          fotoNome: first?.name || record.fotoNome,
          driveFileId: first?.driveFileId || record.driveFileId,
          driveFileUrl: first?.driveFileUrl || record.driveFileUrl,
          driveFolderUrl: CISAM_DRIVE_FOLDER_URL,
        });
      }
    } catch (err: any) {
      console.error('Erro ao sincronizar com Drive:', err);
      setSyncError(err.message || 'Falha ao sincronizar com o Google Drive');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const formattedCreated = new Date(record.createdAt).toLocaleString('pt-BR');
  const formattedDataIdentificacao = new Date(record.dataIdentificacao + 'T12:00:00').toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 print:bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-sky-700 text-white flex items-center justify-center font-bold text-sm tracking-wide">
              CIS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-sky-800">
                  Ficha Oficial de Notificação
                </span>
                <span className="text-xs font-mono font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded-sm">
                  {record.protocolNumber}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">
                CISAM · Controle e Avaliação
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="p-2 text-slate-700 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Imprimir Ficha"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Printable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 print:p-0 print:overflow-visible">
          
          {/* Status selector (interactive) */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg print:hidden">
            <div className="flex items-center gap-2 text-xs">
              <Tag className="w-4 h-4 text-slate-500" />
              <span className="font-medium text-slate-700">Status do Registro:</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(['Pendente', 'Em Análise', 'Corrigido', 'Arquivado'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateStatus(record.id, st)}
                  className={`text-xs px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    record.status === st
                      ? 'bg-sky-700 text-white font-medium shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Section 1: Dados do Prontuário e Local */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500 border-b border-slate-100 pb-1.5">
              1. Identificação do Prontuário & Setor
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Nome do Paciente</span>
                <span className="font-semibold text-slate-900">{record.paciente}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Número do Prontuário</span>
                <span className="font-mono font-bold text-sky-800 text-base">{record.prontuario}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Localização / Setor</span>
                <span className="font-medium text-slate-800">
                  {record.localizacao}
                  {record.descricaoLocalizacao ? ` (${record.descricaoLocalizacao})` : ''}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Tipo do Documento</span>
                <span className="font-medium text-slate-800">{record.tipoDocumento}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Inconsistência e Ocorrência */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500 border-b border-slate-100 pb-1.5">
              2. Detalhes da Inconsistência
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Tipo de Ocorrência</span>
                <span className="font-bold text-rose-700">
                  {record.tipoOcorrencia}
                  {record.tipoOcorrenciaOutro ? ` - ${record.tipoOcorrenciaOutro}` : ''}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Data da Identificação do Problema</span>
                <span className="font-medium text-slate-800">{formattedDataIdentificacao}</span>
              </div>
            </div>

            {record.descricao && (
              <div className="pt-2">
                <span className="text-xs text-slate-400 block">Descrição Detalhada do Erro</span>
                <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 mt-1 leading-relaxed whitespace-pre-wrap">
                  {record.descricao}
                </p>
              </div>
            )}
          </div>

          {/* Section 3: Registro Fotográfico / Evidência & Google Drive */}
          {photos.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-slate-500">
                  3. Registro Fotográfico / Evidência Visual ({photos.length})
                </h4>
                <a
                  href={CISAM_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 print:hidden"
                >
                  <span>Pasta Oficial</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Google Drive Status Bar */}
              <div className="print:hidden">
                {!hasUnsyncedPhotos ? (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs">
                    <div className="flex items-center gap-2 text-sky-950 font-medium">
                      <FolderLock className="w-4 h-4 text-sky-700 shrink-0" />
                      <span>
                        {photos.length === 1
                          ? 'Foto salva na pasta corporativa do Google Drive (CISAM)'
                          : `Todas as ${photos.length} fotos salvas na pasta corporativa do Google Drive (CISAM)`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
                    <div className="text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Há {photos.filter((p) => !p.driveFileUrl).length} foto(s) armazenada(s) apenas localmente
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Envie os anexos diretamente para a pasta oficial do CISAM no Google Drive.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSyncToDrive}
                      disabled={isSyncingDrive}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-70"
                    >
                      {isSyncingDrive ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Enviando para o Drive...</span>
                        </>
                      ) : (
                        <>
                          <CloudUpload className="w-3.5 h-3.5" />
                          <span>Salvar no Google Drive</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {syncError && (
                  <div className="p-2.5 mt-2 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{syncError}</span>
                  </div>
                )}
              </div>

              {/* Photos Gallery */}
              <div className={`grid gap-3 ${photos.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                {photos.map((photo, index) => (
                  <div
                    key={photo.id || index}
                    className="rounded-lg overflow-hidden bg-slate-50 border border-slate-200 flex flex-col"
                  >
                    <div className="px-2.5 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-700 truncate">
                        {photo.name}
                      </span>
                      {photo.driveFileUrl && (
                        <a
                          href={photo.driveFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-sky-700 hover:text-sky-900 shrink-0 print:hidden"
                        >
                          <span>Drive</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                    <div className="max-h-72 bg-slate-100 flex items-center justify-center p-1">
                      <img
                        src={photo.url}
                        alt={photo.name}
                        className="max-h-64 max-w-full object-contain rounded-md"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audit Timestamp & Signatures (for print layout) */}
          <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span>Registrado no sistema em: <strong>{formattedCreated}</strong></span>
              <p className="text-[11px] text-slate-400">Setor de Controle e Avaliação · CISAM / UPE</p>
            </div>
            
            <div className="w-full sm:w-56 pt-6 sm:pt-0 border-t sm:border-t-0 border-slate-200 text-center">
              <div className="border-b border-slate-400 pb-1 mb-1"></div>
              <span className="text-[10px] text-slate-500 block uppercase">
                Assinatura / Carimbo do Auditor
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

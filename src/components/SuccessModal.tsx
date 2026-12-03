import React from 'react';
import { CheckCircle2, Printer, Plus, ClipboardList, X, ExternalLink, FolderLock } from 'lucide-react';
import { ProntuarioRecord } from '../types/form';
import { CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';
import { formatRecordOccurrences } from '../utils/storage';

interface SuccessModalProps {
  record: ProntuarioRecord | null;
  onClose: () => void;
  onNewRecord: () => void;
  onViewRecords: () => void;
  onPrintSlip: (record: ProntuarioRecord) => void;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({
  record,
  onClose,
  onNewRecord,
  onViewRecords,
  onPrintSlip,
}) => {
  if (!record) return null;

  const formattedDate = new Date(record.dataIdentificacao + 'T12:00:00').toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden transform transition-all">
        {/* Top Header Accent */}
        <div className="bg-emerald-600 p-6 text-white text-center relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-7 h-7 text-white" />
          </div>

          <h3 className="text-xl font-bold">
            Registro Realizado com Sucesso!
          </h3>
          <p className="text-xs sm:text-sm text-emerald-100 mt-1">
            Notificação arquivada no sistema de Controle e Avaliação do CISAM.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-xs text-slate-500 font-medium">Protocolo Gerado:</span>
              <span className="text-sm font-mono font-bold text-sky-800 tracking-wide">
                {record.protocolNumber}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block">Paciente:</span>
                <span className="font-semibold text-slate-800 truncate block">
                  {record.paciente?.trim() || 'Não identificado'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Prontuário:</span>
                <span className="font-mono font-semibold text-slate-800 block">
                  {record.prontuario?.trim() || 'Não identificado'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Localização:</span>
                <span className="font-semibold text-slate-800 block">
                  {record.localizacao === 'Outro local' ? record.descricaoLocalizacao : record.localizacao}
                </span>
                {record.localizacao === 'Controle e Avaliação' && (
                  <span className="text-[10px] text-slate-400 block leading-tight mt-0.5">
                    *identificado na organização do prontuário
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-400 block">Ocorrência(s):</span>
                <span className="font-semibold text-slate-800 block">
                  {formatRecordOccurrences(record) || '-'}
                </span>
              </div>
            </div>

            <div className="text-xs pt-1 border-t border-slate-200 text-slate-500">
              <span>Data da identificação: <strong>{formattedDate}</strong></span>
            </div>
          </div>

          {/* Google Drive Photo Notice */}
          {(() => {
            const photos = record.fotos && record.fotos.length > 0
              ? record.fotos
              : record.fotoUrl
              ? [{ id: 'legacy-1', url: record.fotoUrl, name: record.fotoNome || 'foto.jpg', driveFileUrl: record.driveFileUrl }]
              : [];
            const uploadedPhotos = photos.filter((p) => p.driveFileUrl);

            if (uploadedPhotos.length > 0) {
              return (
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sky-950 font-medium">
                      <FolderLock className="w-4 h-4 text-sky-700 shrink-0" />
                      <span>
                        {uploadedPhotos.length === 1
                          ? 'Foto armazenada na pasta oficial do Google Drive'
                          : `${uploadedPhotos.length} fotos armazenadas na pasta oficial do Google Drive`}
                      </span>
                    </div>
                    <a
                      href={CISAM_DRIVE_FOLDER_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-sky-800 hover:text-sky-950 shrink-0"
                    >
                      <span>Pasta</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {uploadedPhotos.map((photo) => (
                      <a
                        key={photo.id}
                        href={photo.driveFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-sky-800 hover:text-sky-950 bg-white border border-sky-300 px-2 py-0.5 rounded-md shadow-2xs hover:bg-sky-100"
                      >
                        <span>{photo.name}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                </div>
              );
            }

            return (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-xs text-amber-900">
                <span className="text-[11px]">
                  <strong>Atenção:</strong> o registro foi salvo localmente, mas as fotos ainda não foram enviadas para a pasta do Google Drive. Você pode sincronizá-las em &quot;Ver Registros&quot;.
                </span>
                <a
                  href={CISAM_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-amber-800 hover:text-amber-950 shrink-0"
                >
                  <span>Abrir pasta</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })()}

          <p className="text-xs text-slate-500 text-center leading-relaxed">
            O prontuário foi sinalizado para a Comissão de Revisão de Prontuários (CRP) e chefia do setor responsável.
          </p>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={() => onPrintSlip(record)}
              className="w-full py-2.5 px-4 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>Imprimir Ficha / Comprovante Oficial</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onViewRecords}
                className="py-2.5 px-3 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 text-sky-700" />
                <span>Ver Registros</span>
              </button>

              <button
                type="button"
                onClick={onNewRecord}
                className="py-2.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Notificação</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

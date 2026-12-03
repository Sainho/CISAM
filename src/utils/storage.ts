import { FormDataState, OccurrenceType, PhotoAttachment, ProntuarioRecord } from '../types/form';
import { INITIAL_RECORDS } from '../data/mockData';
import { CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';

export function getRecordOccurrences(record: ProntuarioRecord): OccurrenceType[] {
  if (record.tiposOcorrencia && record.tiposOcorrencia.length > 0) {
    return record.tiposOcorrencia;
  }
  if (record.tipoOcorrencia) {
    return [record.tipoOcorrencia];
  }
  return [];
}

export function getOccurrenceDetail(
  record: ProntuarioRecord,
  type: OccurrenceType
): string | undefined {
  const detail = record.ocorrenciasDetalhes?.[type]?.trim();
  if (detail) return detail;
  if (type === 'Outro' && record.tipoOcorrenciaOutro?.trim()) {
    return record.tipoOcorrenciaOutro.trim();
  }
  return undefined;
}

export function formatRecordOccurrences(record: ProntuarioRecord): string {
  const list = getRecordOccurrences(record);
  return list
    .map((type) => {
      const detail = getOccurrenceDetail(record, type);
      return detail ? `${type} (${detail})` : type;
    })
    .join('; ');
}

export function getRecordPhotos(record: ProntuarioRecord): PhotoAttachment[] {
  if (record.fotos && record.fotos.length > 0) {
    return record.fotos;
  }
  if (record.fotoUrl) {
    return [
      {
        id: 'legacy-1',
        url: record.fotoUrl,
        name: record.fotoNome || 'foto_prontuario.jpg',
        driveFileId: record.driveFileId,
        driveFileUrl: record.driveFileUrl,
      },
    ];
  }
  return [];
}

const STORAGE_KEY = 'cisam_prontuario_records_v1';
const DRAFT_KEY = 'cisam_prontuario_draft_v1';

export function getRecords(): ProntuarioRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_RECORDS));
      return INITIAL_RECORDS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_RECORDS;
  }
}

export function generateNextProtocolNumber(): string {
  const records = getRecords();
  const currentYear = new Date().getFullYear();
  const prefix = `CISAM-${currentYear}-`;

  let maxSeq = Math.max(42, records.length + 42);
  for (const r of records) {
    if (r.protocolNumber?.startsWith(prefix)) {
      const parsed = parseInt(r.protocolNumber.slice(prefix.length), 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function saveRecord(
  record: Omit<ProntuarioRecord, 'id' | 'protocolNumber' | 'createdAt'> & {
    protocolNumber?: string;
  }
): ProntuarioRecord {
  const records = getRecords();
  const protocolNumber = record.protocolNumber || generateNextProtocolNumber();

  const newRecord: ProntuarioRecord = {
    ...record,
    id: `cisam-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    protocolNumber,
    createdAt: new Date().toISOString(),
    status: 'Pendente',
  };

  const updated = [newRecord, ...records];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Falha ao salvar no localStorage', e);
  }
  return newRecord;
}

export function updateRecordStatus(id: string, status: ProntuarioRecord['status']): ProntuarioRecord[] {
  const records = getRecords();
  const updated = records.map((r) => (r.id === id ? { ...r, status } : r));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Falha ao atualizar no localStorage', e);
  }
  return updated;
}

export function updateRecordPhotos(
  id: string,
  fotos: PhotoAttachment[],
  driveFolderUrl?: string
): ProntuarioRecord[] {
  const records = getRecords();
  const firstPhoto = fotos[0];
  const updated = records.map((r) =>
    r.id === id
      ? {
          ...r,
          fotos,
          fotoUrl: firstPhoto?.url || r.fotoUrl,
          fotoNome: firstPhoto?.name || r.fotoNome,
          driveFileId: firstPhoto?.driveFileId || r.driveFileId,
          driveFileUrl: firstPhoto?.driveFileUrl || r.driveFileUrl,
          driveFolderUrl: driveFolderUrl || CISAM_DRIVE_FOLDER_URL,
        }
      : r
  );
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Falha ao atualizar fotos do registro no localStorage', e);
  }
  return updated;
}

export function updateRecordDriveInfo(
  id: string,
  driveFileId: string,
  driveFileUrl: string,
  driveFolderUrl?: string
): ProntuarioRecord[] {
  const records = getRecords();
  const updated = records.map((r) =>
    r.id === id
      ? {
          ...r,
          driveFileId,
          driveFileUrl,
          driveFolderUrl: driveFolderUrl || CISAM_DRIVE_FOLDER_URL,
        }
      : r
  );
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Falha ao atualizar informações do Google Drive no localStorage', e);
  }
  return updated;
}

export function deleteRecord(id: string): ProntuarioRecord[] {
  const records = getRecords();
  const updated = records.filter((r) => r.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Falha ao excluir no localStorage', e);
  }
  return updated;
}

export function getDraft(): FormDataState | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: FormDataState): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (e) {
    console.error('Falha ao salvar rascunho', e);
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (e) {
    console.error('Falha ao limpar rascunho', e);
  }
}

export function exportRecordsToCSV(records: ProntuarioRecord[]): void {
  const headers = [
    'Protocolo',
    'Data de Registro',
    'Localização/Setor',
    'Descrição Outro Local',
    'Nome do Paciente',
    'Número Prontuário',
    'Tipo(s) de Ocorrência',
    'Especificações das Ocorrências',
    'Descrição Detalhada',
    'Data da Identificação',
    'Status',
    'Link da Foto no Google Drive'
  ];

  const escapeField = (val: string | undefined | null) => {
    if (!val) return '""';
    const text = String(val).replace(/"/g, '""');
    return `"${text}"`;
  };

  const rows = records.map((r) => {
    const photos = getRecordPhotos(r);
    const driveLinks = photos
      .map((p) => p.driveFileUrl)
      .filter(Boolean)
      .join(' | ');

    const occurrences = getRecordOccurrences(r);
    const detailsText = occurrences
      .map((type) => {
        const detail = getOccurrenceDetail(r, type);
        return detail ? `${type}: ${detail}` : null;
      })
      .filter(Boolean)
      .join(' | ');

    return [
      escapeField(r.protocolNumber),
      escapeField(new Date(r.createdAt).toLocaleString('pt-BR')),
      escapeField(
        r.localizacao === 'Controle e Avaliação'
          ? `${r.localizacao} (*identificado na organização do prontuário)`
          : r.localizacao
      ),
      escapeField(r.descricaoLocalizacao || '-'),
      escapeField(r.paciente?.trim() || 'Não identificado'),
      escapeField(r.prontuario?.trim() || 'Não identificado'),
      escapeField(occurrences.join('; ') || '-'),
      escapeField(detailsText || '-'),
      escapeField(r.descricao || '-'),
      escapeField(r.dataIdentificacao),
      escapeField(r.status || 'Pendente'),
      escapeField(driveLinks || r.driveFileUrl || '-'),
    ];
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `CISAM_Erros_Prontuarios_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export type LocationOption =
  | 'Controle e Avaliação'
  | 'UCI'
  | 'Sala de Parto'
  | 'Alto Risco'
  | 'CPN'
  | 'Alojamento'
  | 'Ginecologia'
  | 'Triagem'
  | 'Outro local';

export type OccurrenceType =
  | 'Rasura'
  | 'Documento danificado ou rasgado'
  | 'Folha avulsa sem protocolar'
  | 'DNV rosa avulsa'
  | 'DNV branca'
  | 'DNV amarela'
  | 'Ausência de Documento'
  | 'Documento de Terceiro'
  | 'Anexo indevido'
  | 'Outro';

export type OccurrenceDetailsMap = Partial<Record<OccurrenceType, string>>;

export interface PhotoAttachment {
  id: string;
  url: string;
  name: string;
  driveFileId?: string;
  driveFileUrl?: string;
}

export interface ProntuarioRecord {
  id: string;
  protocolNumber: string;
  createdAt: string; // ISO string

  // Pergunta 1 & 2: Localização
  localizacao: LocationOption;
  descricaoLocalizacao?: string; // Se 'Outro local'

  // Pergunta 3 & 4: Identificação
  identificacaoIndisponivel?: boolean;
  paciente: string;
  prontuario: string;
  /** Campo legado mantido apenas para compatibilidade com registros antigos */
  tipoDocumento?: string;

  // Pergunta 5: Tipo de ocorrência (múltipla escolha + campos legados)
  tiposOcorrencia?: OccurrenceType[];
  ocorrenciasDetalhes?: OccurrenceDetailsMap;
  tipoOcorrencia?: OccurrenceType;
  tipoOcorrenciaOutro?: string;

  // Pergunta 6: Descrição Detalhada
  descricao?: string;

  // Pergunta 7: Registro Fotográfico (múltiplas fotos + campos legados)
  fotos?: PhotoAttachment[];
  fotoUrl?: string;
  fotoNome?: string;

  // Armazenamento no Google Drive
  driveFileId?: string;
  driveFileUrl?: string;
  driveFolderUrl?: string;

  // Pergunta 8: Data da Identificação
  dataIdentificacao: string; // Formato YYYY-MM-DD

  status?: 'Pendente' | 'Em Análise' | 'Corrigido' | 'Arquivado';
  observacaoAuditoria?: string;
}

export interface FormDataState {
  localizacao: LocationOption | '';
  descricaoLocalizacao: string;
  identificacaoIndisponivel: boolean;
  paciente: string;
  prontuario: string;
  tiposOcorrencia: OccurrenceType[];
  ocorrenciasDetalhes: OccurrenceDetailsMap;
  /** Campos legados para migração automática de rascunhos antigos */
  tipoOcorrencia?: OccurrenceType | '';
  tipoOcorrenciaOutro?: string;
  descricao: string;
  fotos: PhotoAttachment[];
  fotoUrl?: string;
  fotoNome?: string;
  driveFileId?: string;
  driveFileUrl?: string;
  dataIdentificacao: string;
}

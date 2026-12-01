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
  | 'Outro';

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
  
  // Pergunta 3, 4, 5: Identificação
  paciente: string;
  prontuario: string;
  tipoDocumento: string;
  
  // Pergunta 6: Tipo de ocorrência
  tipoOcorrencia: OccurrenceType;
  tipoOcorrenciaOutro?: string;
  
  // Pergunta 7: Descrição Detalhada
  descricao?: string;
  
  // Pergunta 8: Registro Fotográfico (múltiplas fotos + campos legados)
  fotos?: PhotoAttachment[];
  fotoUrl?: string;
  fotoNome?: string;
  
  // Armazenamento no Google Drive
  driveFileId?: string;
  driveFileUrl?: string;
  driveFolderUrl?: string;
  
  // Pergunta 9: Data da Identificação
  dataIdentificacao: string; // Formato YYYY-MM-DD
  
  status?: 'Pendente' | 'Em Análise' | 'Corrigido' | 'Arquivado';
  observacaoAuditoria?: string;
}

export interface FormDataState {
  localizacao: LocationOption | '';
  descricaoLocalizacao: string;
  paciente: string;
  prontuario: string;
  tipoDocumento: string;
  tipoOcorrencia: OccurrenceType | '';
  tipoOcorrenciaOutro: string;
  descricao: string;
  fotos: PhotoAttachment[];
  fotoUrl?: string;
  fotoNome?: string;
  driveFileId?: string;
  driveFileUrl?: string;
  dataIdentificacao: string;
}

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  FileText, 
  AlertTriangle, 
  Camera, 
  Calendar, 
  Send, 
  RotateCcw, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight,
  Info,
  Clock,
  Loader2,
  FolderLock
} from 'lucide-react';
import { LocationOption, OccurrenceType, OccurrenceDetailsMap, FormDataState, PhotoAttachment, ProntuarioRecord } from '../types/form';
import { PhotoCapture } from './PhotoCapture';
import { DocumentSelectDropdown } from './DocumentSelectDropdown';
import { saveDraft, getDraft, clearDraft, generateNextProtocolNumber } from '../utils/storage';
import { uploadPhotoToDrive, buildProntuarioFileName, CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';

interface CisamFormProps {
  onSubmitSuccess: (record: ProntuarioRecord) => void;
  onSaveRecord: (
    data: Omit<ProntuarioRecord, 'id' | 'protocolNumber' | 'createdAt'> & {
      protocolNumber?: string;
    }
  ) => ProntuarioRecord;
}

const LOCATION_OPTIONS: { label: LocationOption; nextStep: 'Pular para a pergunta 3' | 'Pular para a pergunta 2' }[] = [
  { label: 'Controle e Avaliação', nextStep: 'Pular para a pergunta 3' },
  { label: 'UCI', nextStep: 'Pular para a pergunta 3' },
  { label: 'Sala de Parto', nextStep: 'Pular para a pergunta 3' },
  { label: 'Alto Risco', nextStep: 'Pular para a pergunta 3' },
  { label: 'CPN', nextStep: 'Pular para a pergunta 3' },
  { label: 'Alojamento', nextStep: 'Pular para a pergunta 3' },
  { label: 'Ginecologia', nextStep: 'Pular para a pergunta 3' },
  { label: 'Triagem', nextStep: 'Pular para a pergunta 3' },
  { label: 'Outro local', nextStep: 'Pular para a pergunta 2' },
];

interface OccurrenceOptionConfig {
  label: OccurrenceType;
  requiresDescription: boolean;
  openField?: {
    kind: 'document-select' | 'text';
    placeholder: string;
    errorMessage: string;
  };
}

const OCCURRENCE_OPTIONS: OccurrenceOptionConfig[] = [
  {
    label: 'Anexo indevido',
    requiresDescription: false,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) anexado(s) indevidamente...',
      errorMessage: 'Selecione o(s) documento(s) anexado(s) indevidamente.',
    },
  },
  {
    label: 'Ausência de Documento',
    requiresDescription: false,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) faltante(s)...',
      errorMessage: 'Selecione o(s) documento(s) faltante(s).',
    },
  },
  {
    label: 'Documento danificado ou rasgado',
    requiresDescription: true,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) danificado(s) ou rasgado(s)...',
      errorMessage: 'Selecione o(s) documento(s) danificado(s) ou rasgado(s).',
    },
  },
  {
    label: 'Documento de Terceiro',
    requiresDescription: false,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) de terceiro...',
      errorMessage: 'Selecione o(s) documento(s) de terceiro.',
    },
  },
  {
    label: 'Folha avulsa sem protocolar',
    requiresDescription: false,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) / folha(s) avulsa(s)...',
      errorMessage: 'Selecione o(s) documento(s) / folha(s) avulsa(s).',
    },
  },
  {
    label: 'Rasura',
    requiresDescription: true,
    openField: {
      kind: 'document-select',
      placeholder: 'Selecione o(s) documento(s) com rasura...',
      errorMessage: 'Selecione o(s) documento(s) com rasura.',
    },
  },
  {
    label: 'Outro',
    requiresDescription: true,
    openField: {
      kind: 'text',
      placeholder: 'Especifique a ocorrência...',
      errorMessage: 'Especifique o tipo da ocorrência.',
    },
  },
];

const INITIAL_FORM: FormDataState = {
  localizacao: '',
  descricaoLocalizacao: '',
  identificacaoIndisponivel: false,
  paciente: '',
  prontuario: '',
  tiposOcorrencia: [],
  ocorrenciasDetalhes: {},
  descricao: '',
  fotos: [],
  dataIdentificacao: new Date().toISOString().split('T')[0],
};

function normalizeDraft(draft: FormDataState | null): FormDataState {
  if (!draft) return INITIAL_FORM;

  const migratedFotos: PhotoAttachment[] = Array.isArray(draft.fotos)
    ? draft.fotos
    : draft.fotoUrl
    ? [
        {
          id: 'draft-legacy-1',
          url: draft.fotoUrl,
          name: draft.fotoNome || 'foto_prontuario.jpg',
          driveFileId: draft.driveFileId || undefined,
          driveFileUrl: draft.driveFileUrl || undefined,
        },
      ]
    : [];

  const activeOptionLabels = new Set(OCCURRENCE_OPTIONS.map((opt) => opt.label));
  const migratedOcorrencias: OccurrenceType[] = (
    Array.isArray(draft.tiposOcorrencia)
      ? draft.tiposOcorrencia
      : draft.tipoOcorrencia
      ? [draft.tipoOcorrencia]
      : []
  ).filter((item) => activeOptionLabels.has(item));

  const migratedDetalhes: OccurrenceDetailsMap = {
    ...(draft.ocorrenciasDetalhes || {}),
  };
  if (draft.tipoOcorrenciaOutro && !migratedDetalhes['Outro']) {
    migratedDetalhes['Outro'] = draft.tipoOcorrenciaOutro;
  }

  return {
    ...INITIAL_FORM,
    ...draft,
    fotos: migratedFotos,
    tiposOcorrencia: migratedOcorrencias,
    ocorrenciasDetalhes: migratedDetalhes,
  };
}

export const CisamForm: React.FC<CisamFormProps> = ({ onSubmitSuccess, onSaveRecord }) => {
  const [formData, setFormData] = useState<FormDataState>(() => normalizeDraft(getDraft()));
  const [nextProtocol, setNextProtocol] = useState<string>(() => generateNextProtocolNumber());
  const [pendingProtocol, setPendingProtocol] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draftSavedTime, setDraftSavedTime] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [submitDriveError, setSubmitDriveError] = useState<string | null>(null);

  // Auto-save draft on changes
  useEffect(() => {
    if (
      formData.paciente ||
      formData.prontuario ||
      formData.identificacaoIndisponivel ||
      formData.localizacao ||
      formData.tiposOcorrencia.length > 0
    ) {
      saveDraft(formData);
      setDraftSavedTime(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    }
  }, [formData]);

  const handleChange = <K extends keyof FormDataState>(field: K, value: FormDataState[K]) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      // If location is not "Outro local", clear description
      if (field === 'localizacao' && value !== 'Outro local') {
        next.descricaoLocalizacao = '';
      }
      return next;
    });

    if (errors[field]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
  };

  const handleToggleIdentificacaoIndisponivel = (checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      identificacaoIndisponivel: checked,
    }));

    if (checked) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated.paciente;
        delete updated.prontuario;
        return updated;
      });
    }
  };

  const handleToggleOccurrence = (option: OccurrenceType) => {
    setFormData((prev) => {
      const exists = prev.tiposOcorrencia.includes(option);
      const nextTipos = exists
        ? prev.tiposOcorrencia.filter((item) => item !== option)
        : [...prev.tiposOcorrencia, option];

      const nextDetalhes = { ...prev.ocorrenciasDetalhes };
      if (exists) {
        delete nextDetalhes[option];
      }

      return {
        ...prev,
        tiposOcorrencia: nextTipos,
        ocorrenciasDetalhes: nextDetalhes,
      };
    });

    setErrors((prev) => {
      const updated = { ...prev };
      delete updated.tiposOcorrencia;
      delete updated[`detalhe-${option}`];
      return updated;
    });
  };

  const handleOccurrenceDetailChange = (option: OccurrenceType, value: string) => {
    setFormData((prev) => ({
      ...prev,
      ocorrenciasDetalhes: {
        ...prev.ocorrenciasDetalhes,
        [option]: value,
      },
    }));

    const detailErrorKey = `detalhe-${option}`;
    if (errors[detailErrorKey]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[detailErrorKey];
        return updated;
      });
    }
  };

  const setDateToday = () => {
    const today = new Date().toISOString().split('T')[0];
    handleChange('dataIdentificacao', today);
  };

  const setDateYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterday = d.toISOString().split('T')[0];
    handleChange('dataIdentificacao', yesterday);
  };

  const handleFillDemo = () => {
    const demoSvg =
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%23f1f5f9"/><rect x="40" y="40" width="520" height="320" fill="%23ffffff" stroke="%23cbd5e1" stroke-width="2"/><text x="60" y="80" font-family="sans-serif" font-size="18" font-weight="bold" fill="%230284c7">CISAM - Partograma Obstétrico</text><line x1="60" y1="140" x2="300" y2="140" stroke="%23ef4444" stroke-width="4"/><text x="320" y="145" font-family="sans-serif" font-size="14" fill="%23dc2626">← Rasura detectada</text><text x="60" y="200" font-family="sans-serif" font-size="14" fill="%2364748b">Prontuário: 489230 | Paciente: Mariana Ribeiro</text><rect x="60" y="240" width="200" height="40" fill="%23e2e8f0" rx="4"/></svg>';

    const demo: FormDataState = {
      localizacao: 'Sala de Parto',
      descricaoLocalizacao: '',
      identificacaoIndisponivel: false,
      paciente: 'Mariana Ribeiro Lima',
      prontuario: '489230',
      tiposOcorrencia: ['Rasura', 'Ausência de Documento'],
      ocorrenciasDetalhes: {
        'Rasura': 'Ficha de Dados do Parto',
        'Ausência de Documento': 'Termo de Responsabilidade',
      },
      descricao: 'Rasura visível no traçado das contrações uterinas às 10h30 no partograma, sem correção identificada com carimbo e assinatura.',
      fotos: [
        {
          id: 'demo-photo-1',
          url: demoSvg,
          name: '489230.svg',
        },
      ],
      dataIdentificacao: new Date().toISOString().split('T')[0],
    };
    setFormData(demo);
    setErrors({});
  };

  const handleClear = () => {
    if (window.confirm('Deseja realmente limpar todos os campos deste formulário?')) {
      setFormData(INITIAL_FORM);
      setPendingProtocol(null);
      setNextProtocol(generateNextProtocolNumber());
      clearDraft();
      setErrors({});
    }
  };

  // Logic: Pergunta 6 (Descrição) é obrigatória se alguma ocorrência selecionada exigir descrição detalhada
  const isDescriptionRequired = formData.tiposOcorrencia.some(
    (type) => OCCURRENCE_OPTIONS.find((opt) => opt.label === type)?.requiresDescription
  );

  const isDescriptionOptional =
    formData.tiposOcorrencia.length > 0 && !isDescriptionRequired;

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.localizacao) {
      newErrors.localizacao = 'Selecione a localização onde o erro foi detectado.';
    }

    if (formData.localizacao === 'Outro local' && !formData.descricaoLocalizacao.trim()) {
      newErrors.descricaoLocalizacao = 'Informe a descrição do local/setor onde o erro foi detectado.';
    }

    if (!formData.identificacaoIndisponivel) {
      if (!formData.paciente.trim()) {
        newErrors.paciente = 'Informe o nome do paciente.';
      }

      if (!formData.prontuario.trim()) {
        newErrors.prontuario = 'Informe o número do prontuário.';
      }
    }

    if (formData.tiposOcorrencia.length === 0) {
      newErrors.tiposOcorrencia = 'Selecione pelo menos um tipo de ocorrência.';
    } else {
      for (const opt of OCCURRENCE_OPTIONS) {
        if (opt.openField && formData.tiposOcorrencia.includes(opt.label)) {
          const detailVal = formData.ocorrenciasDetalhes[opt.label]?.trim() || '';
          if (!detailVal) {
            newErrors[`detalhe-${opt.label}`] = opt.openField.errorMessage;
          }
        }
      }
    }

    if (isDescriptionRequired && !formData.descricao.trim()) {
      newErrors.descricao = 'Descreva detalhadamente o erro ou inconsistência detectado.';
    }

    if (formData.fotos.length === 0) {
      newErrors.foto = 'É obrigatório anexar pelo menos uma foto ou documento da inconsistência para a auditoria.';
    }

    if (!formData.dataIdentificacao) {
      newErrors.dataIdentificacao = 'Informe a data da identificação do problema.';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const firstErrorKey = Object.keys(newErrors)[0];
      const element =
        document.getElementById(`field-${firstErrorKey}`) ||
        document.getElementById('field-tiposOcorrencia');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }

    return true;
  };

  const finalizeRecord = (finalPhotos: PhotoAttachment[], protocolNumber?: string) => {
    const resolvedProtocol = protocolNumber || pendingProtocol || generateNextProtocolNumber();
    const namedPhotos = finalPhotos.map((photo, index) => ({
      ...photo,
      name: buildProntuarioFileName(
        formData.prontuario,
        index,
        finalPhotos.length,
        photo.name,
        photo.url,
        resolvedProtocol
      ),
    }));
    const firstPhoto = namedPhotos[0];

    const cleanedDetails: OccurrenceDetailsMap = {};
    for (const type of formData.tiposOcorrencia) {
      const val = formData.ocorrenciasDetalhes[type]?.trim();
      if (val) {
        cleanedDetails[type] = val;
      }
    }

    const saved = onSaveRecord({
      protocolNumber: resolvedProtocol,
      localizacao: formData.localizacao as LocationOption,
      descricaoLocalizacao: formData.localizacao === 'Outro local' ? formData.descricaoLocalizacao : undefined,
      identificacaoIndisponivel: formData.identificacaoIndisponivel || undefined,
      paciente: formData.paciente.trim(),
      prontuario: formData.prontuario.trim(),
      tiposOcorrencia: formData.tiposOcorrencia,
      ocorrenciasDetalhes: Object.keys(cleanedDetails).length > 0 ? cleanedDetails : undefined,
      tipoOcorrencia: formData.tiposOcorrencia[0],
      tipoOcorrenciaOutro: cleanedDetails['Outro'],
      descricao: formData.descricao.trim() || undefined,
      fotos: namedPhotos,
      fotoUrl: firstPhoto?.url,
      fotoNome: firstPhoto?.name,
      driveFileId: firstPhoto?.driveFileId,
      driveFileUrl: firstPhoto?.driveFileUrl,
      driveFolderUrl: CISAM_DRIVE_FOLDER_URL,
      dataIdentificacao: formData.dataIdentificacao,
      status: 'Pendente',
    });

    clearDraft();
    setFormData(INITIAL_FORM);
    setPendingProtocol(null);
    setNextProtocol(generateNextProtocolNumber());
    setSubmitDriveError(null);
    setUploadProgressText(null);
    setIsSubmitting(false);
    onSubmitSuccess(saved);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setSubmitDriveError(null);

    const protocolToUse = pendingProtocol || generateNextProtocolNumber();
    setPendingProtocol(protocolToUse);

    const total = formData.fotos.length;
    const updatedPhotos: PhotoAttachment[] = [...formData.fotos];

    try {
      for (let i = 0; i < total; i++) {
        const photo = updatedPhotos[i];
        const targetFileName = buildProntuarioFileName(
          formData.prontuario,
          i,
          total,
          photo.name,
          photo.url,
          protocolToUse
        );

        // Pula fotos já enviadas numa tentativa anterior
        if (photo.driveFileUrl) {
          updatedPhotos[i] = { ...photo, name: targetFileName };
          continue;
        }

        setUploadProgressText(
          total > 1 ? `Enviando foto ${i + 1} de ${total}...` : 'Enviando foto ao Drive...'
        );

        const result = await uploadPhotoToDrive({
          dataUrl: photo.url,
          fileName: targetFileName,
          patientName: formData.paciente.trim() || 'Não identificado',
          protocolNumber: formData.prontuario.trim() || protocolToUse,
        });

        updatedPhotos[i] = {
          ...photo,
          name: result.name || targetFileName,
          driveFileId: result.id,
          driveFileUrl: result.webViewLink,
        };
      }
    } catch (err: any) {
      console.error('Falha no upload para o Google Drive durante envio:', err);
      // Mantém no estado as fotos que já foram enviadas para evitar duplicidade ao tentar novamente
      setFormData((prev) => ({ ...prev, fotos: updatedPhotos }));
      setIsSubmitting(false);
      setUploadProgressText(null);
      setSubmitDriveError(
        err?.message || 'Não foi possível enviar as fotos para a pasta do Google Drive.'
      );
      return;
    }

    finalizeRecord(updatedPhotos, protocolToUse);
  };

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-8 px-4">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden mb-6">
        <div className="h-3 bg-gradient-to-r from-sky-600 via-sky-700 to-indigo-800"></div>
        <div className="p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Hospital CISAM · Universidade de Pernambuco
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                Registro de Erro ou Inconsistência em Prontuário - CISAM
              </h1>
            </div>
            <button
              type="button"
              onClick={handleFillDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 rounded-lg border border-sky-200 transition-colors self-start sm:self-auto shrink-0"
              title="Preenche campos de exemplo para testar o envio rapidamente"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
              Preencher exemplo
            </button>
          </div>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Formulário para uso exclusivo do setor de Controle e Avaliação para notificar falhas, danos ou inconsistências em prontuários.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-500">
            <span className="text-rose-600 font-medium">
              * Indica uma pergunta obrigatória
            </span>
            {draftSavedTime && (
              <span className="flex items-center gap-1 text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                Rascunho salvo às {draftSavedTime}
              </span>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ========================================================
            SEÇÃO 1: LOCALIZAÇÃO POR AMBIENTE
        ======================================================== */}
        <div id="field-localizacao" className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-7 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-700" />
              Localização por Ambiente
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Local/setor em que o erro ou inconsistência foi detectado.
            </p>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-900">
              1. Localização <span className="text-rose-600">*</span>
            </label>
            <p className="text-xs text-slate-500">
              Informar o local/setor/ambiente em que o erro ou inconsistência foi detectado.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {LOCATION_OPTIONS.map((opt) => {
                const isSelected = formData.localizacao === opt.label;
                return (
                  <label
                    key={opt.label}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/50 shadow-xs ring-1 ring-sky-600'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <input
                      type="radio"
                      name="localizacao"
                      value={opt.label}
                      checked={isSelected}
                      onChange={() => handleChange('localizacao', opt.label)}
                      className="mt-0.5 h-4 w-4 text-sky-600 focus:ring-sky-500 border-slate-300"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-medium text-slate-900">
                          {opt.label}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5 font-normal">
                        {opt.nextStep}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            {errors.localizacao && (
              <p className="text-xs font-medium text-rose-600 pt-1">
                {errors.localizacao}
              </p>
            )}
          </div>
        </div>

        {/* ========================================================
            SEÇÃO CONDICIONAL: DESCRIÇÃO DO AMBIENTE (Pergunta 2)
            Exibida se "Outro local" for selecionado na pergunta 1
        ======================================================== */}
        {formData.localizacao === 'Outro local' && (
          <div
            id="field-descricaoLocalizacao"
            className="bg-white rounded-xl border border-sky-200 bg-sky-50/20 shadow-xs p-6 sm:p-7 space-y-4 animate-in fade-in duration-200"
          >
            <div className="border-b border-sky-100 pb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-sky-700" />
                  Descrição do Ambiente
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Local/setor em que o erro ou inconsistência foi detectado.
                </p>
              </div>
              <span className="text-xs text-sky-800 bg-sky-100 px-2 py-0.5 rounded-md font-medium">
                Pergunta 2
              </span>
            </div>

            <div className="space-y-2">
              <label htmlFor="input-descricaoLocalizacao" className="block text-sm font-medium text-slate-900">
                2. Descrição da Localização <span className="text-rose-600">*</span>
              </label>
              <p className="text-xs text-slate-500">
                Informar o local/setor/ambiente em que o erro ou inconsistência foi detectado.
              </p>
              <input
                id="input-descricaoLocalizacao"
                type="text"
                placeholder="Ex: Arquivo Geral, Farmácia Central, SAME, Bloco Cirúrgico..."
                value={formData.descricaoLocalizacao}
                onChange={(e) => handleChange('descricaoLocalizacao', e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border ${
                  errors.descricaoLocalizacao ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
                } focus:outline-hidden focus:ring-2`}
              />
              {errors.descricaoLocalizacao && (
                <p className="text-xs font-medium text-rose-600 pt-1">
                  {errors.descricaoLocalizacao}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            SEÇÃO 2: IDENTIFICAÇÃO DO PRONTUÁRIO E OCORRÊNCIAS (Perguntas 3, 4, 5)
        ======================================================== */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-7 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-700" />
              Identificação do Prontuário e Ocorrência
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Dados do paciente e tipos de inconsistência identificados sob auditoria.
            </p>
          </div>

          {/* Caixa de seleção para dispensar obrigatoriedade quando não for possível identificar paciente/prontuário */}
          <label
            className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all ${
              formData.identificacaoIndisponivel
                ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-400'
                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
            }`}
          >
            <input
              type="checkbox"
              checked={formData.identificacaoIndisponivel}
              onChange={(e) => handleToggleIdentificacaoIndisponivel(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300"
            />
            <div className="space-y-0.5">
              <span className="text-sm font-medium text-slate-900 block">
                Não foi possível identificar o paciente e/ou o número do prontuário
              </span>
              <span className="text-xs text-slate-500 block">
                Remove a obrigatoriedade do nome do paciente e do número do prontuário. Sem prontuário, as fotos serão nomeadas automaticamente com o número do protocolo.
              </span>
            </div>
          </label>

          {/* Pergunta 3: Paciente */}
          <div id="field-paciente" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="input-paciente" className="block text-sm font-medium text-slate-900">
                3. Paciente {!formData.identificacaoIndisponivel && <span className="text-rose-600">*</span>}
              </label>
              {formData.identificacaoIndisponivel && (
                <span className="text-xs text-slate-400 font-normal">Opcional</span>
              )}
            </div>
            <input
              id="input-paciente"
              type="text"
              placeholder={
                formData.identificacaoIndisponivel
                  ? 'Nome do paciente (opcional, se parcialmente identificável)'
                  : 'Nome completo do paciente'
              }
              value={formData.paciente}
              onChange={(e) => handleChange('paciente', e.target.value)}
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border ${
                errors.paciente ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
              } focus:outline-hidden focus:ring-2`}
            />
            {errors.paciente && (
              <p className="text-xs font-medium text-rose-600">
                {errors.paciente}
              </p>
            )}
          </div>

          {/* Pergunta 4: Prontuário */}
          <div id="field-prontuario" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="input-prontuario" className="block text-sm font-medium text-slate-900">
                4. Prontuário {!formData.identificacaoIndisponivel && <span className="text-rose-600">*</span>}
              </label>
              {formData.identificacaoIndisponivel && (
                <span className="text-xs text-slate-400 font-normal">Opcional</span>
              )}
            </div>
            <input
              id="input-prontuario"
              type="text"
              placeholder={
                formData.identificacaoIndisponivel
                  ? 'Número do prontuário (opcional — se vazio, será usado o protocolo na foto)'
                  : 'Número de identificação do prontuário (ex: 482910)'
              }
              value={formData.prontuario}
              onChange={(e) => handleChange('prontuario', e.target.value)}
              className={`w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border ${
                errors.prontuario ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
              } focus:outline-hidden focus:ring-2`}
            />
            {errors.prontuario && (
              <p className="text-xs font-medium text-rose-600">
                {errors.prontuario}
              </p>
            )}
          </div>

          {/* Pergunta 5: Tipo de ocorrência (Múltipla escolha) */}
          <div id="field-tiposOcorrencia" className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-sm font-medium text-slate-900">
                5. Tipo de ocorrência <span className="text-rose-600">*</span>
              </label>
              <span className="text-xs text-slate-400 font-normal">
                Pode marcar uma ou mais opções
              </span>
            </div>

            <div className="space-y-2">
              {OCCURRENCE_OPTIONS.map((opt) => {
                const isSelected = formData.tiposOcorrencia.includes(opt.label);
                const detailErrorKey = `detalhe-${opt.label}`;
                const detailError = errors[detailErrorKey];

                return (
                  <div key={opt.label}>
                    <label
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-sky-600 bg-sky-50/50 shadow-xs ring-1 ring-sky-600'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          name="tiposOcorrencia"
                          value={opt.label}
                          checked={isSelected}
                          onChange={() => handleToggleOccurrence(opt.label)}
                          className="h-4 w-4 rounded text-sky-600 focus:ring-sky-500 border-slate-300"
                        />
                        <span className="text-sm font-medium text-slate-900">
                          {opt.label}
                        </span>
                      </div>
                      {opt.openField && (
                        <span className="text-[11px] text-slate-400 font-normal ml-2 text-right shrink-0">
                          {opt.openField.kind === 'document-select'
                            ? 'Selecionar documento(s)'
                            : 'Especificar ocorrência'}
                        </span>
                      )}
                    </label>

                    {/* Campo de especificação (lista suspensa pesquisável de documentos ou texto livre) */}
                    {opt.openField && isSelected && (
                      <div id={`field-${detailErrorKey}`} className="mt-2 ml-7 pl-1">
                        {opt.openField.kind === 'document-select' ? (
                          <DocumentSelectDropdown
                            value={formData.ocorrenciasDetalhes[opt.label] || ''}
                            onChange={(val) => handleOccurrenceDetailChange(opt.label, val)}
                            placeholder={opt.openField.placeholder}
                            hasError={Boolean(detailError)}
                          />
                        ) : (
                          <input
                            type="text"
                            placeholder={opt.openField.placeholder}
                            value={formData.ocorrenciasDetalhes[opt.label] || ''}
                            onChange={(e) => handleOccurrenceDetailChange(opt.label, e.target.value)}
                            className={`w-full px-3 py-2 text-sm bg-white rounded-lg border ${
                              detailError ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
                            } focus:outline-hidden focus:ring-2`}
                          />
                        )}
                        {detailError && (
                          <p className="text-xs font-medium text-rose-600 mt-1">
                            {detailError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {errors.tiposOcorrencia && (
              <p className="text-xs font-medium text-rose-600 pt-1">
                {errors.tiposOcorrencia}
              </p>
            )}
          </div>
        </div>

        {/* ========================================================
            SEÇÃO 3: DESCRIÇÃO DETALHADA DO ERRO OU INCONSISTÊNCIA (Pergunta 6)
        ======================================================== */}
        <div
          id="field-descricao"
          className={`bg-white rounded-xl border shadow-xs p-6 sm:p-7 space-y-4 transition-all ${
            isDescriptionOptional
              ? 'border-slate-200 bg-slate-50/60 opacity-85'
              : 'border-slate-200'
          }`}
        >
          <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Descrição Detalhada do Erro ou Inconsistência
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Informe como é e indique a localização do erro ou inconsistência.
              </p>
            </div>
            {isDescriptionOptional && (
              <span className="text-xs bg-slate-200/80 text-slate-600 px-2.5 py-1 rounded-md self-start sm:self-auto font-normal">
                Opcional para as ocorrências marcadas
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="input-descricao" className="block text-sm font-medium text-slate-900">
                6. Descrição {isDescriptionRequired && <span className="text-rose-600">*</span>}
              </label>
              <span className="text-xs text-slate-400 font-normal">
                {isDescriptionRequired ? 'Preenchimento obrigatório' : 'Opcional'}
              </span>
            </div>

            {isDescriptionOptional && (
              <div className="p-2.5 rounded-lg bg-slate-100 text-xs text-slate-600 flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  Para as ocorrências selecionadas (<strong>{formData.tiposOcorrencia.join(', ')}</strong>), a descrição complementar é opcional.
                </span>
              </div>
            )}

            <textarea
              id="input-descricao"
              rows={4}
              placeholder="Descreva detalhadamente o erro, a rasura, rasgo ou inconsistência encontrada e sua exata localização no prontuário..."
              value={formData.descricao}
              onChange={(e) => handleChange('descricao', e.target.value)}
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border ${
                errors.descricao ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
              } focus:outline-hidden focus:ring-2`}
            />

            {errors.descricao && (
              <p className="text-xs font-medium text-rose-600 pt-1">
                {errors.descricao}
              </p>
            )}
          </div>
        </div>

        {/* ========================================================
            SEÇÃO 4: REGISTRO FOTOGRÁFICO & DATA (Perguntas 7 e 8)
        ======================================================== */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-7 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-sky-700" />
              Registro Fotográfico
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Anexo de comprovação visual da inconsistência e data da auditoria.
            </p>
          </div>

          {/* Pergunta 7: Fotos */}
          <div id="field-foto" className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-slate-900">
                7. Fotos do erro ou inconsistência <span className="text-rose-600">*</span>
              </label>
              <span className="text-xs text-slate-400 font-normal">
                {formData.fotos.length === 0
                  ? 'Nenhum arquivo anexado'
                  : `${formData.fotos.length} ${formData.fotos.length === 1 ? 'arquivo' : 'arquivos'}`}
              </span>
            </div>

            <PhotoCapture
              photos={formData.fotos}
              prontuario={formData.prontuario}
              protocolNumber={pendingProtocol || nextProtocol}
              onChange={(nextFotos) => {
                handleChange('fotos', nextFotos);
                if (errors.foto && nextFotos.length > 0) {
                  setErrors((prev) => {
                    const updated = { ...prev };
                    delete updated.foto;
                    return updated;
                  });
                }
              }}
              error={errors.foto}
            />
          </div>

          {/* Pergunta 8: Data da Identificação */}
          <div id="field-dataIdentificacao" className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label htmlFor="input-dataIdentificacao" className="block text-sm font-medium text-slate-900">
                8. Data da Identificação do Problema <span className="text-rose-600">*</span>
              </label>
              <span className="text-xs text-slate-400 font-normal">
                Exemplo: 7 de janeiro de 2019
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <div className="relative flex-1">
                <input
                  id="input-dataIdentificacao"
                  type="date"
                  value={formData.dataIdentificacao}
                  onChange={(e) => handleChange('dataIdentificacao', e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-sm rounded-lg border ${
                    errors.dataIdentificacao ? 'border-rose-400 focus:ring-rose-500' : 'border-slate-300 focus:ring-sky-500'
                  } focus:outline-hidden focus:ring-2`}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={setDateToday}
                  className="flex-1 sm:flex-initial px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={setDateYesterday}
                  className="flex-1 sm:flex-initial px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Ontem
                </button>
              </div>
            </div>

            {errors.dataIdentificacao && (
              <p className="text-xs font-medium text-rose-600 pt-1">
                {errors.dataIdentificacao}
              </p>
            )}
          </div>
        </div>

        {/* Google Drive Sync Error Alert */}
        {submitDriveError && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-3 text-xs text-rose-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-rose-950">A foto ainda não foi enviada para o Google Drive</p>
                <p className="text-rose-800">{submitDriveError}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => finalizeRecord(formData.fotos)}
                className="px-3 py-1.5 text-xs font-medium text-rose-800 bg-white border border-rose-300 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
              >
                Salvar apenas neste dispositivo (sem Drive)
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer"
              >
                Tentar enviar para o Drive novamente
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="bg-slate-100/70 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 border border-slate-200">
          <div className="flex items-center gap-2 text-xs text-slate-500 w-full sm:w-auto">
            <CheckCircle2 className="w-4 h-4 text-sky-700 shrink-0" />
            <span>Verifique os dados antes de submeter o registro ao setor.</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleClear}
              className="px-3.5 py-2.5 text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar formulário
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 active:bg-sky-900 disabled:opacity-70 disabled:cursor-not-allowed rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors min-w-[180px] cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{uploadProgressText || 'Enviando...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Enviar Registro</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Official Institutional Footer Notice */}
        <div className="text-center py-4 space-y-1">
          <p className="text-xs text-slate-400">
            Formulário oficial para uso exclusivo do setor de Controle e Avaliação do CISAM
          </p>
          <p className="text-[11px] text-slate-400">
            Centro Integrado de Saúde Amaury de Medeiros · Universidade de Pernambuco (UPE) · SUS
          </p>
        </div>
      </form>
    </div>
  );
};

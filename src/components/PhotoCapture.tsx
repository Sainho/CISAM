import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  X,
  Check,
  AlertCircle,
  Image as ImageIcon,
  ExternalLink,
  FolderLock,
  CloudUpload,
  Loader2,
  Plus,
  FileText,
} from 'lucide-react';
import { PhotoAttachment } from '../types/form';
import {
  buildProntuarioFileName,
  isDriveUploadConfigured,
  CISAM_DRIVE_FOLDER_ID,
  CISAM_DRIVE_FOLDER_URL,
} from '../services/googleDrive';

interface PhotoCaptureProps {
  photos: PhotoAttachment[];
  prontuario: string;
  protocolNumber?: string;
  onChange: (photos: PhotoAttachment[]) => void;
  error?: string;
}

/**
 * Reduz imagens muito grandes na hora da seleção para manter o rascunho leve e acelerar o envio final.
 */
async function compressImageIfNeeded(dataUrl: string, mimeType: string): Promise<string> {
  if (!mimeType.startsWith('image/') || mimeType === 'image/svg+xml') {
    return dataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    const MAX_DIM = 1600;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;

    if (w > MAX_DIM || h > MAX_DIM) {
      const ratio = MAX_DIM / Math.max(w, h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return dataUrl;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Falha ao ler o arquivo ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const PhotoCapture: React.FC<PhotoCaptureProps> = ({
  photos,
  prontuario,
  protocolNumber,
  onChange,
  error,
}) => {
  const driveConfigured = isDriveUploadConfigured();

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Attach MediaStream to <video> element AFTER it mounts in the DOM
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!isCameraActive || !video || !stream) return;

    video.srcObject = stream;

    const handleLoadedMetadata = () => {
      video
        .play()
        .then(() => setIsCameraReady(true))
        .catch((err) => {
          console.warn('Erro ao reproduzir vídeo da câmera:', err);
          setCameraError(
            'Não foi possível iniciar a visualização da câmera. Tente usar a câmera nativa do dispositivo.'
          );
        });
    };

    const handlePlaying = () => {
      if (video.videoWidth > 0) {
        setIsCameraReady(true);
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('playing', handlePlaying);

    if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('playing', handlePlaying);
    };
  }, [isCameraActive]);

  // Stop camera tracks when component unmounts
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsCameraReady(false);
  };

  const startCamera = async () => {
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Seu navegador não suporta acesso direto à câmera. Use a câmera nativa ou selecione fotos do dispositivo.'
      );
      return;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setIsStartingCamera(true);
    setIsCameraReady(false);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Erro ao acessar câmera:', err);
      setCameraError(
        'Não foi possível acessar a câmera do dispositivo. Tente abrir a câmera nativa ou enviar fotos do dispositivo.'
      );
      setIsCameraActive(false);
      setIsCameraReady(false);
    } finally {
      setIsStartingCamera(false);
    }
  };

  const takeSnapshot = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Aguarde a imagem da câmera carregar antes de fotografar.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    const newPhoto: PhotoAttachment = {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      url: dataUrl,
      name: `foto_${photos.length + 1}.jpg`,
    };

    // Apenas anexa ao formulário — o envio ao Drive acontece somente ao clicar em "Enviar Registro"
    onChange([...photos, newPhoto]);

    // Feedback visual rápido mantendo a câmera aberta para permitir tirar várias fotos em sequência
    setCaptureFlash(true);
    setTimeout(() => setCaptureFlash(false), 300);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    setCameraError(null);
    const added: PhotoAttachment[] = [];

    for (const file of selectedFiles) {
      if (file.size > 15 * 1024 * 1024) {
        setCameraError(`O arquivo "${file.name}" excede o limite máximo de 15 MB e foi ignorado.`);
        continue;
      }

      try {
        const rawDataUrl = await readFileAsDataUrl(file);
        const optimizedUrl = await compressImageIfNeeded(rawDataUrl, file.type);
        added.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: optimizedUrl,
          name: file.name,
        });
      } catch (err) {
        console.warn('Erro ao ler arquivo:', err);
        setCameraError(`Não foi possível ler o arquivo "${file.name}".`);
      }
    }

    if (added.length > 0) {
      // Apenas anexa localmente — o envio ao Drive acontece somente ao clicar em "Enviar Registro"
      onChange([...photos, ...added]);
    }

    // Limpa o input para permitir selecionar novamente se necessário
    e.target.value = '';
  };

  const removePhoto = (photoId: string) => {
    onChange(photos.filter((p) => p.id !== photoId));
  };

  return (
    <div className="space-y-3">
      {/* Google Drive Designated Storage Banner */}
      <div className="p-3.5 bg-sky-50/70 border border-sky-200/80 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <div className="p-1.5 bg-sky-100 text-sky-700 rounded-lg shrink-0 mt-0.5 sm:mt-0">
            <FolderLock className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sky-950">Pasta Oficial no Google Drive</span>
              <span className="text-[10px] bg-sky-200 text-sky-800 px-1.5 py-0.5 rounded font-mono">
                {CISAM_DRIVE_FOLDER_ID.slice(0, 12)}...
              </span>
            </div>
            <p className="text-slate-600 mt-0.5">
              Você pode anexar uma ou mais fotos. O envio ao Drive é feito ao clicar em <strong>Enviar Registro</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <a
            href={CISAM_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 bg-white border border-sky-200 px-2.5 py-1.5 rounded-lg shadow-2xs hover:bg-sky-50 transition-colors"
          >
            <span>Ver Pasta no Drive</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* File inputs (hidden) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Camera Live View (can remain open to capture multiple photos in a row) */}
      {isCameraActive && (
        <div className="border border-slate-800 rounded-xl p-3 bg-slate-900 text-white space-y-3 shadow-md">
          <div className="relative aspect-[4/3] sm:aspect-video max-h-96 w-full rounded-lg overflow-hidden bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            {captureFlash && (
              <div className="absolute inset-0 bg-white/70 pointer-events-none transition-opacity" />
            )}
            {!isCameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-slate-200 text-xs">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
                <span>Iniciando câmera...</span>
              </div>
            )}
            {photos.length > 0 && (
              <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-slate-950/80 border border-slate-700 text-[11px] font-semibold text-emerald-300">
                {photos.length} {photos.length === 1 ? 'foto anexada' : 'fotos anexadas'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs text-slate-300 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isCameraReady ? 'bg-rose-500 animate-pulse' : 'bg-amber-400'}`}></span>
              {isCameraReady
                ? 'Fotografe quantas folhas precisar e clique em Concluir'
                : 'Aguardando vídeo da câmera...'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={stopCamera}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                {photos.length > 0 ? 'Concluir' : 'Cancelar'}
              </button>
              <button
                type="button"
                onClick={takeSnapshot}
                disabled={!isCameraReady}
                className="px-4 py-1.5 text-xs font-semibold text-slate-900 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                Fotografar
              </button>
            </div>
          </div>

          {cameraError && (
            <div className="text-xs text-amber-300 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
              <span>{cameraError}</span>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  nativeCameraInputRef.current?.click();
                }}
                className="px-2.5 py-1 text-xs font-semibold text-slate-900 bg-white rounded-md cursor-pointer"
              >
                Usar câmera nativa
              </button>
            </div>
          )}
        </div>
      )}

      {/* Attached Photos List */}
      {photos.length > 0 ? (
        <div className="border border-slate-200 bg-white rounded-xl p-3.5 sm:p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              <span>
                {photos.length === 1
                  ? '1 foto pronta para envio'
                  : `${photos.length} fotos prontas para envio`}
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              {prontuario.trim()
                ? 'Nomeação automática pelo número do prontuário'
                : 'Sem prontuário: nomeação pelo protocolo'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {photos.map((photo, index) => {
              const targetFileName = buildProntuarioFileName(
                prontuario,
                index,
                photos.length,
                photo.name,
                photo.url,
                protocolNumber
              );
              const isPdf = photo.url.startsWith('data:application/pdf');

              return (
                <div
                  key={photo.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div className="relative w-14 h-14 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    {isPdf ? (
                      <FileText className="w-6 h-6 text-sky-700" />
                    ) : (
                      <img
                        src={photo.url}
                        alt={targetFileName}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 bg-slate-900/75 text-white text-[10px] font-mono rounded">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs font-mono font-semibold text-slate-900 truncate"
                      title={targetFileName}
                    >
                      {targetFileName}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {photo.driveFileUrl
                        ? 'Já sincronizado no Drive'
                        : 'Será enviada ao enviar o formulário'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removePhoto(photo.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer shrink-0"
                    title="Remover esta foto"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Add More Photos Actions */}
          {!isCameraActive && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-sky-600" />
                Adicionar do dispositivo
              </button>
              <button
                type="button"
                onClick={startCamera}
                disabled={isStartingCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-70 rounded-lg transition-colors cursor-pointer"
              >
                {isStartingCamera ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-200" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-slate-200" />
                )}
                Tirar outra foto
              </button>
            </div>
          )}

          {cameraError && !isCameraActive && (
            <div className="text-xs text-rose-600 flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{cameraError}</span>
              </div>
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Câmera nativa
              </button>
            </div>
          )}
        </div>
      ) : !isCameraActive ? (
        /* Default Upload / Camera Trigger Area */
        <div className="border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-xl p-5 sm:p-6 bg-slate-50/50 hover:bg-sky-50/20 transition-all text-center">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-11 h-11 mx-auto rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shadow-2xs">
              <ImageIcon className="w-5 h-5" />
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-800">
                Anexe uma ou mais fotos da inconsistência ou folha avulsa
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Formatos aceitos: JPG, PNG, WEBP ou PDF (até 15 MB por arquivo)
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-800 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-sky-600" />
                Selecionar do dispositivo
              </button>
              <button
                type="button"
                onClick={startCamera}
                disabled={isStartingCamera}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-70 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                {isStartingCamera ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-200" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-slate-200" />
                )}
                {isStartingCamera ? 'Abrindo câmera...' : 'Tirar foto com a câmera'}
              </button>
            </div>

            {cameraError && (
              <div className="text-xs text-rose-600 flex flex-col items-center justify-center gap-2 pt-1">
                <div className="flex items-center justify-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{cameraError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Abrir câmera nativa do aparelho
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Automatic Drive Sync Status under Photo Area */}
      {driveConfigured ? (
        <div className="px-3 py-2 bg-emerald-50/80 border border-emerald-200 rounded-lg flex items-center justify-between gap-2 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              As fotos anexadas serão enviadas para a pasta oficial do Google Drive somente ao clicar em{' '}
              <strong>Enviar Registro</strong>.
            </span>
          </div>
        </div>
      ) : (
        <div className="px-3 py-2 bg-amber-50/80 border border-amber-200 rounded-lg flex items-center gap-2 text-xs text-amber-900">
          <CloudUpload className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Envio automático sem login aguardando a URL do Google Apps Script (
            <code className="font-mono text-[11px]">VITE_DRIVE_UPLOAD_ENDPOINT</code>).
          </span>
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-rose-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" />
          {error}
        </p>
      )}
    </div>
  );
};

import React, { useState, useRef } from 'react';
import { 
  Camera, 
  Upload, 
  X, 
  Check, 
  RefreshCw, 
  AlertCircle, 
  Image as ImageIcon, 
  ExternalLink, 
  FolderLock, 
  CloudUpload,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { uploadPhotoToDrive, CISAM_DRIVE_FOLDER_ID, CISAM_DRIVE_FOLDER_URL } from '../services/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface PhotoCaptureProps {
  valueUrl: string;
  valueName: string;
  driveFileId?: string;
  driveFileUrl?: string;
  patientName?: string;
  protocolNumber?: string;
  onChange: (url: string, name: string, driveFileId?: string, driveFileUrl?: string) => void;
  error?: string;
}

export const PhotoCapture: React.FC<PhotoCaptureProps> = ({
  valueUrl,
  valueName,
  driveFileId,
  driveFileUrl,
  patientName,
  protocolNumber,
  onChange,
  error,
}) => {
  const { user, accessToken, isAuthenticated, signIn } = useAuth();

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState(false);
  const [driveUploadError, setDriveUploadError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Erro ao acessar câmera:', err);
      setCameraError('Não foi possível acessar a câmera do dispositivo. Por favor, selecione uma foto do seu computador ou celular.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const handleUploadToDrive = async (dataUrl: string, fileName: string, currentToken?: string | null) => {
    const token = currentToken || accessToken;
    if (!token) return;

    setIsUploadingToDrive(true);
    setDriveUploadError(null);

    try {
      const driveResult = await uploadPhotoToDrive({
        dataUrl,
        fileName,
        patientName,
        protocolNumber,
        token,
      });

      onChange(dataUrl, fileName, driveResult.id, driveResult.webViewLink);
    } catch (err: any) {
      console.error('Erro ao enviar foto para o Drive:', err);
      setDriveUploadError(err.message || 'Falha ao sincronizar com o Google Drive');
    } finally {
      setIsUploadingToDrive(false);
    }
  };

  const takeSnapshot = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safePatient = patientName ? patientName.trim().replace(/\s+/g, '_').slice(0, 15) : 'prontuario';
    const fileName = `cisam_${safePatient}_${timestamp}.jpg`;

    stopCamera();
    onChange(dataUrl, fileName);

    // If authenticated, upload immediately to Google Drive
    if (isAuthenticated && accessToken) {
      await handleUploadToDrive(dataUrl, fileName, accessToken);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert('O arquivo selecionado excede o limite máximo de 15 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const fileName = file.name;
      onChange(dataUrl, fileName);

      // If authenticated, upload immediately to Google Drive
      if (isAuthenticated && accessToken) {
        await handleUploadToDrive(dataUrl, fileName, accessToken);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConnectAndUpload = async () => {
    try {
      const res = await signIn();
      if (res?.accessToken && valueUrl) {
        await handleUploadToDrive(valueUrl, valueName || 'foto_prontuario.jpg', res.accessToken);
      }
    } catch (err: any) {
      console.error('Falha ao conectar conta Google:', err);
    }
  };

  const removePhoto = () => {
    onChange('', '', undefined, undefined);
    setDriveUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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
              As fotos enviadas são arquivadas na pasta corporativa de auditoria do CISAM.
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

      {/* File input (hidden) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* If a photo has been uploaded/captured */}
      {valueUrl ? (
        <div className="border border-slate-200 bg-white rounded-xl p-3.5 sm:p-4 shadow-2xs transition-all space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 w-full sm:w-auto">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 shadow-2xs">
                <img
                  src={valueUrl}
                  alt="Registro fotográfico anexado"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mb-0.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Foto capturada e anexada</span>
                </div>
                <p className="text-sm font-medium text-slate-900 truncate max-w-xs sm:max-w-md">
                  {valueName || 'foto_prontuario.jpg'}
                </p>
                
                {/* Google Drive Status */}
                {driveFileUrl ? (
                  <div className="flex items-center gap-1.5 text-xs text-sky-700 mt-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                    <span>Sincronizado na pasta do Google Drive</span>
                    <a
                      href={driveFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-sky-800 underline hover:text-sky-950 font-semibold ml-1"
                    >
                      Abrir no Drive
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                ) : isUploadingToDrive ? (
                  <div className="flex items-center gap-1.5 text-xs text-amber-700 mt-1">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Enviando para a pasta do Google Drive...</span>
                  </div>
                ) : isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => handleUploadToDrive(valueUrl, valueName)}
                    className="inline-flex items-center gap-1 text-xs text-sky-700 hover:text-sky-900 font-semibold mt-1"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    Enviar agora para o Google Drive
                  </button>
                ) : (
                  <p className="text-xs text-slate-500 mt-1">
                    Foto pronta. Conecte sua conta Google abaixo para arquivar na pasta do CISAM.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Substituir
              </button>
              <button
                type="button"
                onClick={removePhoto}
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Remover foto"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Drive Upload Error alert with retry */}
          {driveUploadError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start justify-between gap-2 text-xs text-rose-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Erro ao salvar no Google Drive</p>
                  <p className="text-rose-700 mt-0.5">{driveUploadError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleUploadToDrive(valueUrl, valueName)}
                className="px-2.5 py-1 bg-white border border-rose-300 text-rose-800 hover:bg-rose-100 rounded-md font-semibold shrink-0 cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {/* Sign in prompt if photo attached but not authenticated */}
          {!isAuthenticated && !driveFileUrl && (
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-800">Deseja arquivar esta foto no Google Drive?</span>
                <p className="text-[11px] text-slate-500">Conecte sua conta institucional para sincronizar com a pasta oficial.</p>
              </div>
              <GoogleSignInButton
                onClick={handleConnectAndUpload}
                label="Conectar e Salvar no Drive"
                className="text-xs py-1.5 px-3 self-stretch sm:self-auto"
              />
            </div>
          )}
        </div>
      ) : isCameraActive ? (
        /* Camera Live View */
        <div className="border border-slate-800 rounded-xl p-3 bg-slate-900 text-white space-y-3 shadow-md">
          <div className="relative aspect-video max-h-80 w-full rounded-lg overflow-hidden bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs text-slate-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
              Enquadre a folha ou rasura do prontuário
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={stopCamera}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={takeSnapshot}
                className="px-4 py-1.5 text-xs font-semibold text-slate-900 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                Fotografar
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Default Upload / Camera Trigger Area */
        <div className="border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-xl p-5 sm:p-6 bg-slate-50/50 hover:bg-sky-50/20 transition-all text-center">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-11 h-11 mx-auto rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shadow-2xs">
              <ImageIcon className="w-5 h-5" />
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-800">
                Anexe a foto da inconsistência ou folha avulsa
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Formatos aceitos: JPG, PNG, WEBP ou PDF (até 15 MB)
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-slate-200" />
                Tirar foto com a câmera
              </button>
            </div>

            {cameraError && (
              <div className="text-xs text-rose-600 flex items-center justify-center gap-1.5 pt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Google Auth Status under Photo Area */}
      {!isAuthenticated ? (
        <div className="p-3 bg-slate-100/80 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 text-center sm:text-left">
            <CloudUpload className="w-4 h-4 text-sky-700 shrink-0 hidden sm:block" />
            <span>Faça login com sua conta Google para salvar automaticamente na pasta do Drive.</span>
          </div>
          <GoogleSignInButton
            onClick={signIn}
            label="Entrar com Google"
            className="text-xs py-1.5 px-3 self-stretch sm:self-auto shrink-0"
          />
        </div>
      ) : (
        <div className="px-3 py-2 bg-emerald-50/80 border border-emerald-200 rounded-lg flex items-center justify-between gap-2 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              Conectado ao Google: <strong>{user?.email || user?.displayName || 'Usuário CISAM'}</strong>
            </span>
          </div>
          <span className="text-[11px] text-emerald-700 font-medium">
            Sincronização com o Drive ativada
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

export const CISAM_DRIVE_FOLDER_ID = '1LDHL1JPMdMY-5QXLfQbhV68cSfVqT4sHTvyAF0CTKXVEvXmu8p6mH3vr4Vb6fbJ0U8-YoNwr';
export const CISAM_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${CISAM_DRIVE_FOLDER_ID}`;

/**
 * URL pública do Web App do Google Apps Script (termina em /exec).
 * Pode ser configurada via variável de ambiente VITE_DRIVE_UPLOAD_ENDPOINT
 * ou definida diretamente aqui após publicar o script em google-apps-script/Code.gs.
 */
export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydxWqKS6MzHA5K4CMZOhQnzYfR1ryzlci_5QBd1S7Kv_ZKkzq4YNwZOOvvzMk1QP1k/exec';

export const APPS_SCRIPT_UPLOAD_URL = (
  import.meta.env.VITE_DRIVE_UPLOAD_ENDPOINT || DEFAULT_APPS_SCRIPT_URL
).trim();

export function isDriveUploadConfigured(): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(APPS_SCRIPT_UPLOAD_URL);
}

export interface DriveUploadResult {
  id: string;
  name: string;
  webViewLink: string;
}

/**
 * Remove o prefixo "CISAM" e os hífens do número de protocolo para uso no nome de arquivo.
 * Ex.: "CISAM-2026-0038" -> "20260038"
 */
export function formatProtocolForFileName(protocolNumber?: string): string {
  if (!protocolNumber) return '';
  return protocolNumber
    .trim()
    .replace(/^CISAM/i, '')
    .replace(/-/g, '')
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '');
}

/**
 * Gera o nome padronizado do arquivo com base no número do prontuário,
 * ou, na ausência deste, no número de protocolo sem "CISAM" e sem hífens:
 * - 1 foto: <base>.<ext> (ex.: 90335242.jpg ou 20260038.jpg)
 * - 2+ fotos: <base>_01.<ext>, <base>_02.<ext>, ... (ex.: 20260038_01.jpg, 20260038_02.jpg)
 */
export function buildProntuarioFileName(
  prontuario: string,
  index: number,
  total: number,
  originalName?: string,
  dataUrl?: string,
  protocolNumber?: string
): string {
  const sanitizedProntuario = prontuario
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_');

  const fallbackProtocol = formatProtocolForFileName(protocolNumber);
  const base = sanitizedProntuario || fallbackProtocol || 'prontuario';
  const suffix = total > 1 ? `_${String(index + 1).padStart(2, '0')}` : '';

  let ext = 'jpg';
  if (dataUrl?.startsWith('data:application/pdf') || /\.pdf$/i.test(originalName || '')) {
    ext = 'pdf';
  } else if (dataUrl?.startsWith('data:image/svg+xml') || /\.svg$/i.test(originalName || '')) {
    ext = 'svg';
  }

  return `${base}${suffix}.${ext}`;
}

/**
 * Redimensiona imagens muito grandes do celular para acelerar o envio mantendo legibilidade de prontuários.
 */
async function optimizeImageDataUrl(dataUrl: string): Promise<{ base64Data: string; mimeType: string }> {
  const commaIndex = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || commaIndex === -1) {
    throw new Error('Formato de arquivo inválido para envio.');
  }

  const header = dataUrl.slice(0, commaIndex);
  const rawPayload = dataUrl.slice(commaIndex + 1);
  const mimeMatch = header.match(/data:([^;,]+)/);
  const originalMime = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  // Non-raster files (PDF, SVG) or non-base64 URIs
  if (!originalMime.startsWith('image/') || originalMime === 'image/svg+xml') {
    const base64Data = header.includes(';base64')
      ? rawPayload
      : btoa(unescape(encodeURIComponent(decodeURIComponent(rawPayload))));
    return { base64Data, mimeType: originalMime };
  }

  // Try resizing large phone photos (max 1920px on longest side) for fast, reliable upload
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    const MAX_DIM = 1920;
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW > MAX_DIM || targetH > MAX_DIM) {
      const scale = MAX_DIM / Math.max(targetW, targetH);
      targetW = Math.round(targetW * scale);
      targetH = Math.round(targetH * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const compressed = canvas.toDataURL('image/jpeg', 0.85);
      const compressedBase64 = compressed.slice(compressed.indexOf(',') + 1);
      return { base64Data: compressedBase64, mimeType: 'image/jpeg' };
    }
  } catch {
    // Fallback to original base64 if browser cannot decode image onto canvas (e.g. HEIC)
  }

  return {
    base64Data: header.includes(';base64') ? rawPayload : btoa(rawPayload),
    mimeType: originalMime,
  };
}

/**
 * Envia a foto para a pasta do Google Drive via Google Apps Script Web App
 * sem exigir que o usuário faça login no Google.
 */
export async function uploadPhotoToDrive(params: {
  dataUrl: string;
  fileName: string;
  patientName?: string;
  protocolNumber?: string;
}): Promise<DriveUploadResult> {
  if (!isDriveUploadConfigured()) {
    throw new Error(
      'O endereço do Google Apps Script (VITE_DRIVE_UPLOAD_ENDPOINT) ainda não foi configurado. Publique o arquivo google-apps-script/Code.gs e informe a URL gerada.'
    );
  }

  const { base64Data, mimeType } = await optimizeImageDataUrl(params.dataUrl);

  const hasKnownExt = /\.(jpg|jpeg|png|webp|gif|heic|heif|pdf|svg)$/i.test(params.fileName);
  const cleanFileName = hasKnownExt
    ? params.fileName
    : `${params.fileName}.${mimeType === 'application/pdf' ? 'pdf' : 'jpg'}`;

  // Usa text/plain para evitar preflight CORS com Google Apps Script Web Apps
  const response = await fetch(APPS_SCRIPT_UPLOAD_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      fileName: cleanFileName,
      mimeType,
      base64Data,
      patientName: params.patientName || '',
      protocolNumber: params.protocolNumber || '',
    }),
  });

  if (!response.ok) {
    throw new Error(`Falha ao comunicar com o servidor de envio do Google Drive (HTTP ${response.status}).`);
  }

  const result = await response.json().catch(() => null);

  if (!result || !result.ok) {
    throw new Error(
      result?.error || 'O Google Apps Script não retornou uma confirmação válida. Verifique se ele foi implantado com acesso "Qualquer pessoa".'
    );
  }

  return {
    id: result.id,
    name: result.name || cleanFileName,
    webViewLink: result.webViewLink || `https://drive.google.com/file/d/${result.id}/view`,
  };
}

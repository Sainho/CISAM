import { getAccessToken } from './googleAuth';

export const CISAM_DRIVE_FOLDER_ID = '1LDHL1JPMdMY-5QXLfQbhV68cSfVqT4sHTvyAF0CTKXVEvXmu8p6mH3vr4Vb6fbJ0U8-YoNwr';
export const CISAM_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${CISAM_DRIVE_FOLDER_ID}`;

export interface DriveUploadResult {
  id: string;
  name: string;
  webViewLink: string;
  webContentLink?: string;
  thumbnailLink?: string;
}

/**
 * Converts a data: URI to a Blob
 */
export function dataURItoBlob(dataURI: string): Blob {
  if (!dataURI.startsWith('data:')) {
    throw new Error('Formato de imagem inválido para envio');
  }

  const commaIndex = dataURI.indexOf(',');
  if (commaIndex === -1) {
    throw new Error('Dados da imagem corrompidos ou inválidos');
  }

  const header = dataURI.slice(0, commaIndex);
  const data = dataURI.slice(commaIndex + 1);
  const mimeMatch = header.match(/data:([^;,]+)/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  if (header.includes(';base64')) {
    const byteString = atob(data);
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeType });
  }

  return new Blob([decodeURIComponent(data)], { type: mimeType });
}

/**
 * Uploads an image (dataUrl) directly to the specified Google Drive folder
 */
export async function uploadPhotoToDrive(params: {
  dataUrl: string;
  fileName: string;
  patientName?: string;
  protocolNumber?: string;
  token?: string | null;
}): Promise<DriveUploadResult> {
  const token = params.token || (await getAccessToken());

  if (!token) {
    throw new Error('Você precisa estar conectado à sua conta Google para salvar fotos no Google Drive.');
  }

  const blob = dataURItoBlob(params.dataUrl);
  const boundary = '-------cisamdrive' + Math.random().toString(36).substring(2);

  const hasKnownExt = /\.(jpg|jpeg|png|webp|gif|heic|heif|pdf|svg)$/i.test(params.fileName);
  const cleanFileName = hasKnownExt ? params.fileName : `${params.fileName}.jpg`;

  const metadata = {
    name: cleanFileName,
    parents: [CISAM_DRIVE_FOLDER_ID],
    description: `Foto de ocorrência em prontuário - CISAM/UPE. Paciente: ${params.patientName || 'Não informado'} | Protocolo: ${params.protocolNumber || 'Novo'}`,
    properties: {
      origem: 'CISAM_Controle_Avaliacao',
      paciente: params.patientName || '',
      protocolo: params.protocolNumber || '',
      dataUpload: new Date().toISOString(),
    },
  };

  const multipartRequestBody = new Blob([
    `--${boundary}\r\n`,
    `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\n`,
    `Content-Type: ${blob.type || 'image/jpeg'}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`,
  ], { type: `multipart/related; boundary=${boundary}` });

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink,thumbnailLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: multipartRequestBody,
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.error?.message || `Erro HTTP ${response.status}: ${response.statusText}`;
    
    if (response.status === 401) {
      throw new Error('Sessão expirada. Por favor, reconecte sua conta Google.');
    }
    if (response.status === 403 || response.status === 404) {
      throw new Error(
        `Permissão insuficiente ou pasta não encontrada na conta Google ativa (${message}). Verifique se sua conta tem acesso à pasta oficial do CISAM.`
      );
    }
    throw new Error(`Falha no upload para o Google Drive: ${message}`);
  }

  const result = await response.json();

  // If webViewLink is not populated, build standard viewer link
  const webViewLink = result.webViewLink || `https://drive.google.com/file/d/${result.id}/view`;

  return {
    id: result.id,
    name: result.name,
    webViewLink,
    webContentLink: result.webContentLink,
    thumbnailLink: result.thumbnailLink,
  };
}

/**
 * Delete a file from Google Drive with mandatory user confirmation
 */
export async function deleteDriveFile(fileId: string, fileName?: string): Promise<boolean> {
  const confirmed = window.confirm(
    `Tem certeza que deseja remover o arquivo "${fileName || fileId}" do Google Drive? Esta ação é definitiva.`
  );
  if (!confirmed) return false;

  const token = await getAccessToken();
  if (!token) {
    throw new Error('Token de acesso do Google não disponível.');
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Falha ao remover arquivo do Google Drive.');
  }

  return true;
}

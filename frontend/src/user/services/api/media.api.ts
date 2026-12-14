import { apiClient } from './apiClient';

export type UploadPurpose = 'POST' | 'AVATAR' | 'COVER';

export async function uploadMedia(file: File, purpose: UploadPurpose) {
  const form = new FormData();
  form.append('file', file);
  form.append('purpose', purpose);
  const { data } = await apiClient.post<{ secure_url: string; mediaId?: string }>(
    '/media/upload',
    form,
    { headers: { 'Content-Type': null }, timeout: 60_000 }
  );
  if (
    typeof data?.secure_url !== 'string' ||
    !data.secure_url.startsWith('https://') ||
    (purpose === 'POST' && (typeof data.mediaId !== 'string' || !data.mediaId))
  ) {
    throw { status: 502, message: 'The upload did not return a usable image. Please try again.' };
  }
  return data;
}

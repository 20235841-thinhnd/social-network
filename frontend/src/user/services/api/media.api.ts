import { apiClient } from './apiClient';

export type UploadPurpose = 'POST' | 'AVATAR' | 'COVER';

export async function uploadMedia(file: File, purpose: UploadPurpose) {
  const form = new FormData();
  form.append('file', file);
  form.append('purpose', purpose);
  const { data } = await apiClient.post<{ secure_url: string; mediaId?: string }>(
    '/media/upload', form, { headers: { 'Content-Type': null } }
  );
  return data;
}

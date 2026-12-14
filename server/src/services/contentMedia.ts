import { randomUUID } from 'node:crypto';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { Types } from 'mongoose';
import { NextRequest } from 'next/server';
import { MediaAsset, type IMediaAsset } from '@/models/MediaAsset';
import { ContentError, readBody } from './contentHttp';

const maxImageBytes = 5 * 1024 * 1024;
const maxVideoBytes = 25 * 1024 * 1024;

function storage() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) {
    throw new ContentError(503, 'Dịch vụ lưu trữ media chưa được cấu hình');
  }
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
}

export function postMediaUrl(asset: Pick<IMediaAsset, 'publicId' | 'format' | 'resourceType'>) {
  return storage().utils.private_download_url(asset.publicId, asset.format, {
    resource_type: asset.resourceType,
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 300,
    attachment: false,
  });
}

const fileFormats = {
  'image/jpeg': { format: 'jpg', matches: (bytes: Buffer) => bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) },
  'image/png': { format: 'png', matches: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) },
  'image/gif': { format: 'gif', matches: (bytes: Buffer) => /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6)) },
  'image/webp': { format: 'webp', matches: (bytes: Buffer) => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' },
  'video/mp4': { format: 'mp4', matches: (bytes: Buffer) => bytes.length >= 16 && bytes.toString('ascii', 4, 8) === 'ftyp' },
  'video/webm': { format: 'webm', matches: (bytes: Buffer) => bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex')) },
};

export async function uploadContentMedia(req: NextRequest, ownerId: Types.ObjectId) {
  const contentType = req.headers.get('content-type');
  if (!contentType || !/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new ContentError(400, 'Yêu cầu phải sử dụng multipart/form-data');
  }
  const body = await readBody(req, maxVideoBytes + 64 * 1024);
  let form: FormData;
  try {
    form = await new Response(new Uint8Array(body), { headers: { 'content-type': contentType } }).formData();
  } catch {
    throw new ContentError(400, 'Dữ liệu multipart không hợp lệ');
  }
  const [file] = form.getAll('file');
  const [purpose] = form.getAll('purpose');
  if (!file || typeof file === 'string' || !file.size || form.getAll('file').length !== 1) {
    throw new ContentError(400, 'Vui lòng gửi đúng một tệp media có nội dung');
  }
  if ((purpose !== 'POST' && purpose !== 'AVATAR' && purpose !== 'COVER') || form.getAll('purpose').length !== 1) {
    throw new ContentError(400, 'purpose phải là POST, AVATAR hoặc COVER');
  }
  const mime = file.type.toLowerCase();
  const resourceType = mime.startsWith('video/') ? 'video' : 'image';
  const privateAsset = purpose === 'POST';
  if (!Object.hasOwn(fileFormats, mime) || (resourceType === 'video' && !privateAsset)) {
    throw new ContentError(415, 'Định dạng tệp không được hỗ trợ cho mục đích này');
  }
  const maxBytes = resourceType === 'video' ? maxVideoBytes : maxImageBytes;
  if (file.size > maxBytes) throw new ContentError(413, 'Tệp media vượt giới hạn kích thước');
  const bytes = Buffer.from(await file.arrayBuffer());
  const { format, matches } = fileFormats[mime as keyof typeof fileFormats];
  if (!matches(bytes)) throw new ContentError(415, 'Nội dung tệp không khớp định dạng khai báo');

  const provider = storage();
  const type = privateAsset ? 'authenticated' : 'upload';
  const publicId = `circlo/${purpose.toLowerCase()}/${randomUUID()}`;
  const width = purpose === 'AVATAR' ? 512 : 1920;
  const transformation = format === 'gif' ? undefined : [{
    ...(resourceType === 'image' ? { width, height: width, crop: 'limit' } : {}),
    quality: 'auto:good',
  }];
  let asset: UploadApiResponse;
  try {
    asset = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = provider.uploader.upload_stream({
        public_id: publicId, resource_type: resourceType, type, allowed_formats: [format],
        overwrite: false, transformation, timeout: 30_000,
      }, (error, result) => error || !result ? reject(error) : resolve(result));
      stream.on('error', reject);
      stream.end(bytes);
    });
  } catch {
    throw new ContentError(502, 'Cloudinary không thể xử lý tệp media');
  }

  if (!privateAsset) return { secure_url: asset.secure_url, resourceType };
  try {
    const media = await MediaAsset.create({ ownerId, publicId: asset.public_id, resourceType, format: asset.format });
    return { mediaId: media.id, secure_url: postMediaUrl(media), resourceType };
  } catch (error) {
    await provider.uploader.destroy(asset.public_id, { resource_type: resourceType, type }).catch(() => {});
    throw error;
  }
}

export async function removePostMedia(id: Types.ObjectId) {
  const asset = await MediaAsset.findById(id);
  if (!asset) return;
  const result = await storage().uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType, type: 'authenticated', invalidate: true,
  });
  if (result.result !== 'ok' && result.result !== 'not found') throw new Error('Cloudinary cleanup failed');
  await asset.deleteOne();
}

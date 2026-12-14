import { Types } from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/middlewares/auth';

export class ContentError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function contentResponse<T>(
  req: NextRequest,
  run: (viewer: Types.ObjectId) => Promise<T>,
  status = 200,
) {
  const { user, errorResponse } = await requireAuth(req);
  if (errorResponse) return errorResponse;
  try {
    const data = await run(new Types.ObjectId(user!.id));
    return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof ContentError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error('BE 2 request failed', error instanceof Error ? error.name : 'Unknown error');
    return NextResponse.json({ message: 'Không thể xử lý yêu cầu' }, { status: 500 });
  }
}

export function objectId(value: unknown, field: string) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new ContentError(400, `${field} không hợp lệ`);
  }
  return new Types.ObjectId(value);
}

export async function readBody(req: NextRequest, maxBytes: number) {
  if (Number(req.headers.get('content-length')) > maxBytes) {
    throw new ContentError(413, 'Yêu cầu vượt giới hạn kích thước');
  }
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new ContentError(413, 'Yêu cầu vượt giới hạn kích thước');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, length);
}

export async function jsonBody(req: NextRequest, optional = false): Promise<Record<string, unknown>> {
  const body = await readBody(req, 64 * 1024);
  if (!body.length && optional) return {};
  try {
    const value = JSON.parse(body.toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // Return the same validation error for malformed JSON and non-object payloads.
  }
  throw new ContentError(400, 'Nội dung yêu cầu phải là một đối tượng JSON');
}

export function textField(value: unknown, field: string, limit: number) {
  if (typeof value !== 'string' || value.trim().length > limit) {
    throw new ContentError(400, `${field} phải là chuỗi tối đa ${limit} ký tự`);
  }
  return value.trim();
}

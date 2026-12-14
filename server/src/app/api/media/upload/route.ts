import { NextRequest } from 'next/server';
import { contentResponse } from '@/services/contentHttp';
import { uploadContentMedia } from '@/services/contentMedia';

export async function POST(req: NextRequest) {
  return contentResponse(req, viewer => uploadContentMedia(req, viewer), 201);
}

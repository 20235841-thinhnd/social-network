import { NextRequest } from 'next/server';
import { contentResponse } from '@/services/contentHttp';
import { getFeed } from '@/services/posts';

export async function GET(req: NextRequest) {
  return contentResponse(req, viewer => getFeed(viewer, req.nextUrl.searchParams));
}

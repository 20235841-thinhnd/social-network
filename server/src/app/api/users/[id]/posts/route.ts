import { NextRequest } from 'next/server';
import { contentResponse } from '@/services/contentHttp';
import { getUserPosts } from '@/services/posts';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return contentResponse(req, viewer => getUserPosts(viewer, id));
}

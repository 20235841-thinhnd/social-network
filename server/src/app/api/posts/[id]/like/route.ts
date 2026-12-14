import { NextRequest } from 'next/server';
import { contentResponse, jsonBody, objectId } from '@/services/contentHttp';
import { likePost } from '@/services/interactions';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return contentResponse(req, async viewer => likePost(viewer, objectId(id, 'postId'), await jsonBody(req, true)));
}

import { NextRequest } from 'next/server';
import { contentResponse, jsonBody, objectId } from '@/services/contentHttp';
import { likeComment } from '@/services/interactions';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return contentResponse(req, async viewer => likeComment(viewer, objectId(id, 'commentId'), await jsonBody(req, true)));
}

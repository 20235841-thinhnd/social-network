import { NextRequest } from 'next/server';
import { contentResponse, jsonBody, objectId } from '@/services/contentHttp';
import { createComment, getComments } from '@/services/interactions';

type Context = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, viewer => getComments(viewer, objectId(id, 'postId')));
}

export async function POST(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, async viewer => createComment(viewer, objectId(id, 'postId'), await jsonBody(req)), 201);
}

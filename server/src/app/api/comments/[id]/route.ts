import { NextRequest } from 'next/server';
import { contentResponse, jsonBody, objectId } from '@/services/contentHttp';
import { deleteComment, updateComment } from '@/services/interactions';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, async viewer => updateComment(viewer, objectId(id, 'commentId'), await jsonBody(req)));
}

export async function DELETE(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, viewer => deleteComment(viewer, objectId(id, 'commentId')));
}

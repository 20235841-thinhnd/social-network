import { NextRequest } from 'next/server';
import { contentResponse, jsonBody, objectId } from '@/services/contentHttp';
import { deletePost, getPost, updatePost } from '@/services/posts';

type Context = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, viewer => getPost(viewer, objectId(id, 'postId')));
}

export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, async viewer => updatePost(viewer, objectId(id, 'postId'), await jsonBody(req)));
}

export async function DELETE(req: NextRequest, { params }: Context) {
  const { id } = await params;
  return contentResponse(req, viewer => deletePost(viewer, objectId(id, 'postId')));
}

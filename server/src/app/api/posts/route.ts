import { NextRequest } from 'next/server';
import { contentResponse, jsonBody } from '@/services/contentHttp';
import { createPost } from '@/services/posts';

export async function POST(req: NextRequest) {
  return contentResponse(req, async viewer => createPost(viewer, await jsonBody(req)), 201);
}

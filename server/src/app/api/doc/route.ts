import { NextResponse } from 'next/server';
import { swaggerDocument } from '@/config/swagger';

export async function GET() {
  return NextResponse.json(swaggerDocument);
}

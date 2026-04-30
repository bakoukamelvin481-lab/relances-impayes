// frontend/app/api/proxy/[...path]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const BACKEND_URL = process.env.BACKEND_URL!

async function handler(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  const token = (await cookies()).get('token')?.value
  const path = params.path.join('/')
  const search = req.nextUrl.search
  const url = `${BACKEND_URL}/${path}${search}`

  const contentType = req.headers.get('content-type') ?? ''
  const headers: Record<string, string> = {}

  // Don't force Content-Type for multipart — browser sets it with the boundary
  if (contentType && !contentType.startsWith('multipart/form-data')) {
    headers['Content-Type'] = contentType
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const isBodyMethod = !['GET', 'HEAD'].includes(req.method)
  const body = isBodyMethod ? await req.blob() : undefined

  let backendRes: Response
  try {
    backendRes = await fetch(url, { method: req.method, headers, body })
  } catch {
    return NextResponse.json({ error: 'Backend inaccessible' }, { status: 503 })
  }

  const text = await backendRes.text()
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return NextResponse.json(data, { status: backendRes.status })
}

export const GET = handler
export const POST = handler
export const PUT = handler
export const PATCH = handler
export const DELETE = handler

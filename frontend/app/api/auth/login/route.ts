// frontend/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 })
  }

  let backendRes: Response
  try {
    backendRes = await fetch(`${process.env.BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json({ error: 'Backend inaccessible' }, { status: 503 })
  }

  if (!backendRes.ok) {
    return NextResponse.json({ error: 'Identifiants invalides' }, { status: backendRes.status })
  }

  const data = await backendRes.json()
  if (typeof data?.access_token !== 'string' || !data.access_token) {
    return NextResponse.json({ error: 'Réponse backend invalide' }, { status: 502 })
  }

  const response = NextResponse.json({ success: true })
  response.cookies.set('token', data.access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 8,
    path: '/',
  })
  return response
}

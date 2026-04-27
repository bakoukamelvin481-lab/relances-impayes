import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()

  let res: Response
  try {
    res = await fetch(`${process.env.BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return NextResponse.json({ error: 'Backend inaccessible' }, { status: 503 })
  }

  if (!res.ok) {
    return NextResponse.json({ error: 'Identifiants invalides' }, { status: 401 })
  }

  const { access_token } = await res.json()
  const response = NextResponse.json({ success: true })
  response.cookies.set('token', access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 8,
    path: '/',
  })
  return response
}

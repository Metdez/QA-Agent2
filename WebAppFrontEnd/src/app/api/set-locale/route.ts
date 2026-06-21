// src/app/api/set-locale/route.ts
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const SUPPORTED = ["en", "es", "fr"] as const;

export async function POST(request: Request) {
  const { locale } = await request.json();

  if (!SUPPORTED.includes(locale)) {
    return NextResponse.json(
      { ok: false, error: "Unsupported locale" },
      { status: 400 },
    );
  }

  const jar = await cookies();
  jar.set({
    name: "locale",
    value: locale,
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ ok: true });
}

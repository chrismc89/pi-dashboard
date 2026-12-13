import { NextRequest, NextResponse } from "next/server";

function authHeaders(request: NextRequest, base: Record<string, string>) {
  const headers: Record<string, string> = { ...base };
  for (const h of ["x-ms-client-principal", "x-upload-key"]) {
    const v = request.headers.get(h);
    if (v) headers[h] = v;
  }
  return headers;
}

export async function POST(request: NextRequest) {
  const backendUrl = process.env.BACKEND_URL || "http://localhost:8000";
  const target = `${backendUrl}/api/enrich/findings`;

  try {
    const body = await request.text();
    const response = await fetch(target, {
      method: "POST",
      headers: authHeaders(request, { "Content-Type": "application/json" }),
      body,
    });
    const responseBody = await response.text();
    return new NextResponse(responseBody, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
    });
  } catch (error) {
    return NextResponse.json(
      { status: "error", detail: `Backend unreachable at ${backendUrl}` },
      { status: 502 }
    );
  }
}

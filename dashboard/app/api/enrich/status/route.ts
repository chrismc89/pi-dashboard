import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const backendUrl = process.env.BACKEND_URL || "http://localhost:8000";
  const target = `${backendUrl}/api/enrich/status`;

  try {
    const response = await fetch(target, {
      cache: "no-store",
      headers: Object.fromEntries(
        ["x-ms-client-principal", "x-upload-key"]
          .map((h) => [h, request.headers.get(h)])
          .filter(([, v]) => v) as [string, string][]
      ),
    });
    const body = await response.json();
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    return NextResponse.json(
      { status: "error", detail: `Backend unreachable at ${backendUrl}` },
      { status: 502 }
    );
  }
}

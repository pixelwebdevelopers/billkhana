import { NextRequest, NextResponse } from "next/server";
import { getFromR2, isR2Configured } from "@/lib/r2";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  if (!isR2Configured()) {
    return new NextResponse("R2 not configured", { status: 404 });
  }

  const { key: segments } = await context.params;
  const key = segments.join("/");

  if (!key || key.includes("..")) {
    return new NextResponse("Invalid key", { status: 400 });
  }

  const obj = await getFromR2(key);
  if (!obj) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (obj.etag && request.headers.get("if-none-match") === obj.etag) {
    return new NextResponse(null, { status: 304 });
  }

  return new NextResponse(new Uint8Array(obj.body), {
    status: 200,
    headers: {
      "Content-Type": obj.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      ...(obj.etag ? { ETag: obj.etag } : {}),
    },
  });
}

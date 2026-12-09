import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import { query } from "@/lib/db";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const imageId = Number(id);
    if (!Number.isInteger(imageId) || imageId <= 0) {
      return new NextResponse("Invalid image id", { status: 400 });
    }

    const rows = await query<RowDataPacket[]>(
      "SELECT mime_type, etag, data FROM media_images WHERE id = ? LIMIT 1",
      [imageId]
    );
    if (rows.length === 0) {
      return new NextResponse("Not found", { status: 404 });
    }

    const row = rows[0];
    const etag = `"${String(row.etag)}"`;
    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch === etag) {
      return new NextResponse(null, { status: 304 });
    }

    const buffer = Buffer.isBuffer(row.data)
      ? row.data
      : Buffer.from(row.data as Uint8Array);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": String(row.mime_type || "image/webp"),
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: etag,
      },
    });
  } catch (err) {
    console.error("Image serve error:", err);
    return new NextResponse("Error loading image", { status: 500 });
  }
}

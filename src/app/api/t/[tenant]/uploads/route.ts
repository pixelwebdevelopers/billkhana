import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import sharp from "sharp";
import { requireTenantApiAdmin } from "@/lib/auth";
import { isR2Configured, uploadToR2 } from "@/lib/r2";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const auth = await requireTenantApiAdmin(slug);
  if (auth.error) return auth.error;

  if (!isR2Configured()) {
    return NextResponse.json(
      {
        error:
          "Cloud storage is not configured. Please set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.",
      },
      { status: 500 }
    );
  }

  try {
    let buffer: Buffer | null = null;
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await request.json();
      const dataUrl = typeof body?.dataUrl === "string" ? body.dataUrl : "";
      const match = dataUrl.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );
      if (!match) {
        return NextResponse.json(
          { error: "Invalid image data. Only JPG, PNG, and WebP are allowed." },
          { status: 400 }
        );
      }
      buffer = Buffer.from(match[2], "base64");
    } else {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "No image file provided" },
          { status: 400 }
        );
      }

      if (!ALLOWED_TYPES.has(file.type)) {
        return NextResponse.json(
          { error: "Only JPG, PNG, and WebP images are allowed" },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "Image size must not exceed 2 MB" },
          { status: 400 }
        );
      }

      buffer = Buffer.from(await file.arrayBuffer());
    }

    if (buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Image size must not exceed 2 MB" },
        { status: 400 }
      );
    }

    const optimized = await sharp(buffer)
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();

    const hash = crypto
      .createHash("sha256")
      .update(optimized)
      .digest("hex")
      .slice(0, 16);

    const key = `tenants/${auth.tenant.id}/${Date.now()}-${hash}.webp`;
    const publicUrl = await uploadToR2(key, optimized, "image/webp");

    return NextResponse.json({ path: publicUrl, key }, { status: 201 });
  } catch (err) {
    console.error("Cloud storage upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload image to cloud storage" },
      { status: 500 }
    );
  }
}

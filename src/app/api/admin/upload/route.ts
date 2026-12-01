import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/services/require-admin";
import { adminRepo } from "@/lib/repositories";
import type { MediaAsset } from "@/lib/domain/types";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 8 * 1024 * 1024;

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export async function POST(request: Request) {
  const refusal = await requireAdmin();
  if (refusal) {
    return NextResponse.json({ ok: false, message: refusal.message }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, message: "No photo file received." }, { status: 400 });
    }

    const ext = EXT_BY_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { ok: false, message: `${file.name} is not a supported image (use JPG, PNG, WEBP or AVIF).` },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, message: `${file.name} is larger than 8 MB.` },
        { status: 400 }
      );
    }

    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }

    const id = `img-${crypto.randomBytes(6).toString("hex")}`;
    const storedName = `${id}.${ext}`;
    const fullPath = path.join(UPLOAD_DIR, storedName);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(fullPath, buffer);

    const asset: MediaAsset = {
      id,
      url: `/uploads/${storedName}`,
      fileName: file.name,
      sizeBytes: file.size,
      mimeType: file.type,
      uploadedAt: new Date().toISOString(),
    };

    await adminRepo.media.add(asset);

    return NextResponse.json({ ok: true, asset });
  } catch (err) {
    console.error("[admin/upload] Upload failed:", err);
    return NextResponse.json(
      { ok: false, message: "Could not save that photo. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const refusal = await requireAdmin();
  if (refusal) {
    return NextResponse.json({ ok: false, message: refusal.message }, { status: 401 });
  }

  try {
    const { id } = (await request.json()) as { id?: string };
    if (!id) {
      return NextResponse.json({ ok: false, message: "Missing photo ID." }, { status: 400 });
    }

    const removed = await adminRepo.media.delete(id);
    if (removed && removed.url.startsWith("/uploads/")) {
      const fileName = path.basename(removed.url);
      const fullPath = path.join(UPLOAD_DIR, fileName);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/upload] Delete failed:", err);
    return NextResponse.json(
      { ok: false, message: "Could not delete that photo." },
      { status: 500 }
    );
  }
}

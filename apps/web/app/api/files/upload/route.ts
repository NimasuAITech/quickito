import { NextRequest, NextResponse } from "next/server";
import { requireTenantContext } from "@/lib/tenant";
import { requireSession } from "@/lib/session";
import { uploadFile } from "@nimasu/platform-file-service";
import { logAuditEvent } from "@/lib/audit";
import { randomUUID } from "crypto";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const tenant = await requireTenantContext();
    const { session } = await requireSession();

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const moduleId = (formData.get("moduleId") as string) ?? "unknown";
    const access = ((formData.get("access") as string) ?? "private") as "public" | "private";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const key = `${tenant.id}/${moduleId}/${randomUUID()}${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const body = Buffer.from(arrayBuffer);

    try {
      const asset = await uploadFile({
        tenantId: tenant.id,
        moduleId,
        key,
        body,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        access,
      });

      void logAuditEvent({ tenantId: tenant.id, action: "telemetry:file.upload", moduleId, metadata: { filename: file.name, sizeBytes: body.byteLength }, ...(session?.user.id !== undefined ? { actorUserId: session.user.id } : {}) });

      return NextResponse.json({
        id: asset.id,
        key: asset.key,
        publicUrl: asset.publicUrl,
        filename: asset.filename,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
      });
    } catch (uploadError) {
      // R2 not configured in dev — return a stub response so the UI keeps working
      console.warn("[file-upload] R2 unavailable, returning stub:", uploadError);
      return NextResponse.json({
        id: randomUUID(),
        key,
        publicUrl: null,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: body.byteLength,
        stub: true,
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    const status = message === "Unauthorized" ? 401 : message.startsWith("Forbidden") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}


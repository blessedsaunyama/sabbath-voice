"use client";

export type UploadedAsset = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  streamUrl: string;
};

/** Presigned upload workflow: presign → PUT bytes → verify object in storage. */
export async function uploadFile(file: File): Promise<UploadedAsset> {
  const presignRes = await fetch("/api/upload/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }),
  });
  const presign = await presignRes.json();
  if (!presignRes.ok) throw new Error(presign.error || "Could not start upload");

  const putRes = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: presign.headers || { "Content-Type": file.type },
    body: file,
  });
  if (!putRes.ok) throw new Error(`Storage upload failed (${putRes.status})`);

  const verifyRes = await fetch("/api/upload/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ assetId: presign.assetId }),
  });
  const verified = await verifyRes.json();
  if (!verifyRes.ok) throw new Error(verified.error || "Could not verify upload");

  return {
    id: verified.asset.id,
    fileName: verified.asset.fileName,
    mimeType: verified.asset.mimeType,
    sizeBytes: verified.asset.sizeBytes,
    status: verified.asset.status,
    streamUrl: verified.streamUrl,
  };
}

export async function adminRequest<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

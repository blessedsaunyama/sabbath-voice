import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getStorageProvider } from "@/lib/storage";
import type { ObjectRange } from "@/lib/storage/types";

export function parseRangeHeader(header: string | null, size: number): ObjectRange | null | "invalid" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return "invalid";
  const [, startRaw, endRaw] = match;
  if (!startRaw && !endRaw) return "invalid";
  if (!startRaw) {
    const suffix = Number(endRaw);
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid";
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(startRaw);
  const end = endRaw ? Number(endRaw) : undefined;
  if (!Number.isFinite(start) || start < 0 || (end !== undefined && (!Number.isFinite(end) || end < start))) {
    return "invalid";
  }
  return { start, end };
}

function fileNameOrKey(fileName: string | undefined, key: string) {
  return fileName || path.basename(key);
}

function contentTypeFor(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  return (
    {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".svg": "image/svg+xml",
      ".mp3": "audio/mpeg",
      ".m4a": "audio/mp4",
      ".wav": "audio/wav",
      ".ogg": "audio/ogg",
      ".mp4": "video/mp4",
    }[ext] || "application/octet-stream"
  );
}

export async function serveStorageObject(
  key: string,
  request: Request,
  options: { download?: boolean; fileName?: string; cacheSeconds?: number; knownSize?: number } = {},
): Promise<Response> {
  // Support seeded/demo assets that reference bundled public files.
  if (key.startsWith("/images/") || key.startsWith("public/")) {
    const rel = key.startsWith("/") ? key.slice(1) : key;
    const filePath = path.join(process.cwd(), "public", rel.replace(/^public[\\/]/, ""));
    try {
      const s = await stat(filePath);
      if (!s.isFile()) return new Response("Not found", { status: 404 });
      const size = s.size;
      const range = parseRangeHeader(request.headers.get("range"), size);
      if (range === "invalid") {
        return new Response("Range Not Satisfiable", { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      }
      const r = range as { start: number; end?: number } | null;
      const start = r ? r.start : 0;
      const end = r ? (r.end ?? size - 1) : size - 1;
      const nodeStream = createReadStream(filePath, { start, end });
      const headers = new Headers({
        "Content-Type": contentTypeFor(fileNameOrKey(options.fileName, key)),
        "Content-Length": String(end - start + 1),
        "Accept-Ranges": "bytes",
        "Cache-Control": `public, max-age=${options.cacheSeconds ?? 86400}`,
        "X-Content-Type-Options": "nosniff",
      });
      if (r) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
      if (options.download && options.fileName) {
        headers.set("Content-Disposition", `attachment; filename="${options.fileName.replace(/[^a-zA-Z0-9._ -]/g, "_")}"`);
      }
      return new Response(Readable.toWeb(nodeStream) as unknown as BodyInit, { status: r ? 206 : 200, headers });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  const provider = getStorageProvider();
  const info = options.knownSize !== undefined ? { exists: true, sizeBytes: options.knownSize } : await provider.verifyObject(key);
  if (!info.exists) return new Response("Not found", { status: 404 });

  const range = parseRangeHeader(request.headers.get("range"), info.sizeBytes);
  if (range === "invalid") {
    return new Response("Range Not Satisfiable", {
      status: 416,
      headers: { "Content-Range": `bytes */${info.sizeBytes}` },
    });
  }

  try {
    const object = await provider.getObjectStream(key, range ?? undefined);
    if (!object) return new Response("Not found", { status: 404 });
    if (object.status === 416) {
      return new Response("Range Not Satisfiable", {
        status: 416,
        headers: { "Content-Range": object.contentRange || `bytes */${info.sizeBytes}` },
      });
    }

    const headers = new Headers({
      "Content-Type": object.contentType,
      "Content-Length": String(object.contentLength),
      "Accept-Ranges": object.acceptRanges || "bytes",
      "Cache-Control": `private, max-age=${options.cacheSeconds ?? 3600}`,
      "X-Content-Type-Options": "nosniff",
    });
    if (object.contentRange) headers.set("Content-Range", object.contentRange);
    if (options.download && options.fileName) {
      const safe = options.fileName.replace(/[^a-zA-Z0-9._ -]/g, "_");
      headers.set("Content-Disposition", `attachment; filename="${safe}"`);
    }
    return new Response(object.stream, { status: object.status, headers });
  } catch (error) {
    console.error("[media] stream failed", error);
    return new Response("Unable to stream media", { status: 502 });
  }
}

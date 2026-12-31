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

export async function serveStorageObject(
  key: string,
  request: Request,
  options: { download?: boolean; fileName?: string; cacheSeconds?: number; knownSize?: number } = {},
): Promise<Response> {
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

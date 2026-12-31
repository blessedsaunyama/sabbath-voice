import { serveStorageObject } from "@/lib/media-serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const url = new URL(request.url);
  return serveStorageObject(decodeURIComponent(key), request, {
    download: url.searchParams.get("download") === "1",
  });
}

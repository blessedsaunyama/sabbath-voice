import { Readable } from "stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {
  ObjectInfo,
  ObjectRange,
  ObjectStreamResult,
  PresignedUpload,
  StorageProvider,
  StorageProviderName,
} from "./types";

type S3Config = {
  name: Exclude<StorageProviderName, "local">;
  bucket: string;
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl?: string;
};

export class S3StorageProvider implements StorageProvider {
  readonly name: StorageProviderName;
  readonly bucket: string;
  private readonly client: S3Client;
  private readonly publicBaseUrl?: string;

  constructor(config: S3Config) {
    this.name = config.name;
    this.bucket = config.bucket;
    this.publicBaseUrl = config.publicBaseUrl;
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: config.name === "neon", // Neon Object Storage requires path-style
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async createPresignedUpload(key: string, contentType: string, maxBytes: number): Promise<PresignedUpload> {
    const uploadUrl = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      }),
      { expiresIn: 900 },
    );
    return {
      provider: this.name,
      bucket: this.bucket,
      storageKey: key,
      uploadUrl,
      headers: { "Content-Type": contentType },
      expiresInSeconds: 900,
    };
  }

  async verifyObject(key: string): Promise<ObjectInfo> {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return {
        exists: true,
        sizeBytes: Number(res.ContentLength ?? 0),
        contentType: res.ContentType,
      };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return { exists: false, sizeBytes: 0 };
      throw error;
    }
  }

  async getReadUrl(key: string, options?: { download?: string }): Promise<string | null> {
    const info = await this.verifyObject(key);
    if (!info.exists) return null;
    if (this.publicBaseUrl && !options?.download) {
      return `${this.publicBaseUrl.replace(/\/$/, "")}/${key}`;
    }
    const safeName = options?.download?.replace(/[^a-zA-Z0-9._-]/g, "_");
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ...(safeName ? { ResponseContentDisposition: `attachment; filename="${safeName}"` } : {}),
      }),
      { expiresIn: 3600 },
    );
  }

  async getObjectStream(key: string, range?: ObjectRange): Promise<ObjectStreamResult | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          ...(range ? { Range: `bytes=${range.start}-${range.end ?? ""}` } : {}),
        }),
      );
      if (!res.Body) return null;
      const body = res.Body as unknown as ReadableStream<Uint8Array> | Readable;
      const stream =
        typeof (body as ReadableStream<Uint8Array>).getReader === "function"
          ? (body as ReadableStream<Uint8Array>)
          : (Readable.toWeb(body as Readable) as ReadableStream<Uint8Array>);
      return {
        status: range ? 206 : 200,
        stream,
        contentType: res.ContentType || "application/octet-stream",
        contentLength: Number(res.ContentLength ?? 0),
        contentRange: res.ContentRange,
        acceptRanges: res.AcceptRanges || "bytes",
      };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || status === 416) return null;
      throw error;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

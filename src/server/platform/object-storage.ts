import "server-only";
import { createHash, createHmac } from "node:crypto";

import { platformConfig } from "@/server/platform/config";
import { PlatformError } from "@/server/platform/errors";

export type ObjectStorageConfig = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

function inferRegion(endpoint: string): string {
  const b2Match = /^https?:\/\/s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(endpoint);
  if (b2Match?.[1]) return b2Match[1].toLowerCase();
  const awsMatch = /^https?:\/\/s3\.([a-z0-9-]+)\.amazonaws\.com/i.exec(endpoint);
  if (awsMatch?.[1]) return awsMatch[1].toLowerCase();
  return "us-west-004";
}

export function getObjectStorageConfig(env: Record<string, string | undefined> = process.env): ObjectStorageConfig | null {
  const cfg = platformConfig(env);
  if (!cfg.B2_ENDPOINT || !cfg.B2_BUCKET || !cfg.B2_KEY_ID || !cfg.B2_APPLICATION_KEY) return null;
  const endpoint = cfg.B2_ENDPOINT.replace(/\/+$/, "");
  return {
    endpoint,
    region: (cfg.B2_REGION ?? inferRegion(endpoint)).toLowerCase(),
    bucket: cfg.B2_BUCKET,
    accessKeyId: cfg.B2_KEY_ID,
    secretAccessKey: cfg.B2_APPLICATION_KEY,
  };
}

export function isObjectStorageConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return getObjectStorageConfig(env) !== null;
}

const sha256Hex = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function signS3Request(input: {
  method: "GET" | "PUT" | "DELETE";
  config: ObjectStorageConfig;
  key: string;
  body?: Uint8Array;
  contentType?: string;
  now?: Date;
}): { url: string; headers: Record<string, string> } {
  const now = input.now ?? new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const endpointUrl = new URL(input.config.endpoint);
  const encodedKey = input.key.split("/").map(encodePathSegment).join("/");
  const basePath = endpointUrl.pathname.replace(/\/+$/, "");
  const canonicalUri = `${basePath}/${encodePathSegment(input.config.bucket)}/${encodedKey}`;
  const url = `${endpointUrl.origin}${canonicalUri}`;

  const payloadHash = sha256Hex(input.body ?? new Uint8Array(0));
  const canonicalHeadersList: Array<[string, string]> = [
    ["host", endpointUrl.host],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  if (input.contentType) canonicalHeadersList.push(["content-type", input.contentType]);
  canonicalHeadersList.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = canonicalHeadersList.map(([k, v]) => `${k}:${v}\n`).join("");
  const signedHeaders = canonicalHeadersList.map(([k]) => k).join(";");
  const canonicalRequest = [input.method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");

  const scope = `${dateStamp}/${input.config.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmac(`AWS4${input.config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, input.config.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const headers: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${input.config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (input.contentType) headers["content-type"] = input.contentType;
  return { url, headers };
}

export async function putObject(
  key: string,
  bytes: Uint8Array,
  contentType: string,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const config = getObjectStorageConfig(env);
  if (!config) throw new PlatformError("UNAVAILABLE", "Penyimpanan berkas Backblaze B2 belum dikonfigurasi.");
  const signed = signS3Request({ method: "PUT", config, key, body: bytes, contentType });
  const response = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: bytes as BodyInit });
  if (!response.ok) {
    throw new PlatformError("UNAVAILABLE", `Gagal menyimpan berkas ke penyimpanan awan (${response.status}). Coba lagi sebentar lagi.`);
  }
}

export async function getObject(
  key: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Uint8Array | null> {
  const config = getObjectStorageConfig(env);
  if (!config) throw new PlatformError("UNAVAILABLE", "Penyimpanan berkas Backblaze B2 belum dikonfigurasi.");
  const signed = signS3Request({ method: "GET", config, key });
  const response = await fetch(signed.url, { method: "GET", headers: signed.headers });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new PlatformError("UNAVAILABLE", `Gagal mengambil berkas dari penyimpanan awan (${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export async function deleteObject(
  key: string,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const config = getObjectStorageConfig(env);
  if (!config) return;
  const signed = signS3Request({ method: "DELETE", config, key });
  const response = await fetch(signed.url, { method: "DELETE", headers: signed.headers });
  if (!response.ok && response.status !== 404) {
    throw new PlatformError("UNAVAILABLE", `Gagal menghapus berkas dari penyimpanan awan (${response.status}).`);
  }
}

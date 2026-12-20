import crypto from "node:crypto";

export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
const PDF_MAGIC = Buffer.from("%PDF-");

export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function getS3Config(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT?.replace(/\/+$/, "");
  const region = process.env.S3_REGION || "auto";
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }
  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

export function validatePdfBuffer(buffer: Buffer, contentType?: string): { ok: true } | { ok: false; error: string } {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "File is empty" };
  }
  if (buffer.length > MAX_PDF_BYTES) {
    return { ok: false, error: "File exceeds maximum size of 5 MB" };
  }
  if (contentType && contentType !== "application/pdf") {
    return { ok: false, error: "Only application/pdf files are allowed" };
  }
  if (buffer.length < 5 || !buffer.subarray(0, 5).equals(PDF_MAGIC)) {
    return { ok: false, error: "Invalid PDF file signature (magic bytes mismatch)" };
  }
  return { ok: true };
}

export function generatePrivateCvKey(userId: string): string {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return `cvs/${safeUser}/${crypto.randomUUID()}.pdf`;
}

function hmac(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function getSigningKey(secretKey: string, dateStamp: string, region: string, service: string): Buffer {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

function encodeS3Path(key: string): string {
  return key
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

/**
 * Uploads a private PDF object to Cloudflare R2 / S3 using AWS Signature v4.
 */
export async function putPrivateObject(key: string, body: Buffer, contentType = "application/pdf"): Promise<void> {
  const cfg = getS3Config();
  if (!cfg) {
    throw new Error("Private object storage (S3_*) is not configured");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const service = "s3";

  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${encodeS3Path(key)}`);
  const payloadHash = sha256Hex(body);
  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${url.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "PUT",
    url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${cfg.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, service);
  const signature = hmac(signingKey, stringToSign).toString("hex");
  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(url.toString(), {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
    body: new Uint8Array(body),
  });

  if (!res.ok) {
    throw new Error(`Private object upload failed with HTTP ${res.status}`);
  }
}

/**
 * Deletes a private object from Cloudflare R2 / S3 using AWS Signature v4.
 */
export async function deletePrivateObject(key: string): Promise<void> {
  const cfg = getS3Config();
  if (!cfg) {
    throw new Error("Private object storage (S3_*) is not configured");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const service = "s3";

  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${encodeS3Path(key)}`);
  const payloadHash = sha256Hex("");
  const canonicalHeaders =
    `host:${url.host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "DELETE",
    url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${cfg.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, service);
  const signature = hmac(signingKey, stringToSign).toString("hex");
  const authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(url.toString(), {
    method: "DELETE",
    headers: {
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization,
    },
  });

  if (!res.ok && res.status !== 404) {
    throw new Error(`Private object delete failed with HTTP ${res.status}`);
  }
}

function rfc3986Encode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function buildCanonicalQueryString(entries: Record<string, string>): string {
  return Object.keys(entries)
    .sort()
    .map((k) => `${rfc3986Encode(k)}=${rfc3986Encode(entries[k])}`)
    .join("&");
}

/**
 * Generates a short-lived presigned GET URL (default: 300 seconds = 5 minutes).
 * Uses strict RFC 3986 percent-encoding (%20 for spaces) so SigV4 matches Cloudflare R2 / S3.
 */
export function getSignedDownloadUrl(key: string, expiresInSeconds = 300): string {
  const cfg = getS3Config();
  if (!cfg) {
    throw new Error("Private object storage (S3_*) is not configured");
  }

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const service = "s3";
  const credentialScope = `${dateStamp}/${cfg.region}/${service}/aws4_request`;

  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${encodeS3Path(key)}`);
  const queryEntries: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.min(Math.max(expiresInSeconds, 60), 600)),
    "X-Amz-SignedHeaders": "host",
    "response-content-disposition": 'attachment; filename="cv.pdf"',
  };
  const canonicalQuery = buildCanonicalQueryString(queryEntries);

  const canonicalRequest = [
    "GET",
    url.pathname,
    canonicalQuery,
    `host:${url.host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = getSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, service);
  const signature = hmac(signingKey, stringToSign).toString("hex");

  return `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

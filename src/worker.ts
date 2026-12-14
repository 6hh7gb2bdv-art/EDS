interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1Statement;
}

interface R2MultipartUpload {
  uploadId: string;
  complete(parts: Array<{ partNumber: number; etag: string }>): Promise<unknown>;
  abort(): Promise<void>;
}

interface R2Bucket {
  createMultipartUpload(
    key: string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<R2MultipartUpload>;
  resumeMultipartUpload(key: string, uploadId: string): R2MultipartUpload;
  head(key: string): Promise<{ size: number; etag: string } | null>;
  delete(key: string): Promise<void>;
  list(options?: { limit?: number; prefix?: string }): Promise<{ objects: unknown[] }>;
}

interface Env {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  FFMPEG_SERVICE_URL?: string;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  DB?: D1Database;
  MEDIA?: R2Bucket;
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

interface AccessClaims {
  iss?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
}

interface UploadSession {
  id: string;
  asset_id: string;
  owner_id: string;
  object_key: string;
  original_filename: string;
  mime_type: string;
  expected_bytes: number;
  provider_upload_id: string;
  status: string;
  expires_at: string;
}

interface UploadPart {
  part_number: number;
  etag: string;
  byte_size: number;
}

const PART_SIZE = 8 * 1024 * 1024;
const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const PRESIGN_TTL_SECONDS = 15 * 60;
const ALLOWED_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/x-m4v",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/aac",
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

function decodeJson<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))) as T;
}

async function verifyAccessToken(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;

  try {
    const segments = token.split(".");
    if (segments.length !== 3) return false;

    const [encodedHeader, encodedPayload, encodedSignature] = segments;
    if (!encodedHeader || !encodedPayload || !encodedSignature) return false;

    const header = decodeJson<{ alg?: string; kid?: string }>(encodedHeader);
    const claims = decodeJson<AccessClaims>(encodedPayload);
    if (header.alg !== "RS256" || !header.kid) return false;

    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
    const now = Math.floor(Date.now() / 1000);
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (claims.iss !== issuer || !audiences.includes(env.ACCESS_AUD)) return false;
    if (typeof claims.exp !== "number" || claims.exp <= now) return false;
    if (typeof claims.nbf === "number" && claims.nbf > now) return false;

    const jwksResponse = await fetch(`${issuer}/cdn-cgi/access/certs`);
    if (!jwksResponse.ok) return false;

    const jwks = (await jwksResponse.json()) as {
      keys?: Array<JsonWebKey & { kid?: string; alg?: string; use?: string }>;
    };
    const jwk = jwks.keys?.find((key) => key.kid === header.kid);
    if (!jwk) return false;

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signedContent = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
    const signatureBytes = decodeBase64Url(encodedSignature);
    const signatureBuffer = new ArrayBuffer(signatureBytes.byteLength);
    new Uint8Array(signatureBuffer).set(signatureBytes);

    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signatureBuffer, signedContent);
  } catch {
    return false;
  }
}

function requiredStorage(env: Env): env is Env & {
  DB: D1Database;
  MEDIA: R2Bucket;
  R2_ACCOUNT_ID: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
} {
  return Boolean(
    env.DB &&
    env.MEDIA &&
    env.R2_ACCOUNT_ID &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    env.R2_BUCKET_NAME,
  );
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function hmac(key: ArrayBuffer | Uint8Array, value: string): Promise<ArrayBuffer> {
  const keyBytes = key instanceof Uint8Array ? key : new Uint8Array(key);
  const rawKey = new ArrayBuffer(keyBytes.byteLength);
  new Uint8Array(rawKey).set(keyBytes);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}

async function presignUploadPart(
  env: Env & {
    R2_ACCOUNT_ID: string;
    R2_ACCESS_KEY_ID: string;
    R2_SECRET_ACCESS_KEY: string;
    R2_BUCKET_NAME: string;
  },
  objectKey: string,
  uploadId: string,
  partNumber: number,
  now = new Date(),
): Promise<string> {
  const host = `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const date = `${now.toISOString().slice(0, 19).replaceAll("-", "").replaceAll(":", "")}Z`;
  const dateStamp = date.slice(0, 8);
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${encodeRfc3986(env.R2_BUCKET_NAME)}/${objectKey
    .split("/")
    .map(encodeRfc3986)
    .join("/")}`;
  const query: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${env.R2_ACCESS_KEY_ID}/${scope}`],
    ["X-Amz-Date", date],
    ["X-Amz-Expires", String(PRESIGN_TTL_SECONDS)],
    ["X-Amz-SignedHeaders", "host"],
    ["partNumber", String(partNumber)],
    ["uploadId", uploadId],
  ];
  const canonicalQuery = query
    .map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(value)] as const)
    .sort(([aKey, aValue], [bKey, bValue]) =>
      aKey === bKey ? aValue.localeCompare(bValue) : aKey.localeCompare(bKey),
    )
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    `host:${host}`,
    "",
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", date, scope, await sha256(canonicalRequest)].join("\n");

  const dateKey = await hmac(
    new TextEncoder().encode(`AWS4${env.R2_SECRET_ACCESS_KEY}`),
    dateStamp,
  );
  const regionKey = await hmac(dateKey, "auto");
  const serviceKey = await hmac(regionKey, "s3");
  const signingKey = await hmac(serviceKey, "aws4_request");
  const signature = hex(await hmac(signingKey, stringToSign));

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

function sanitizeFilename(value: string): string {
  const cleaned = value
    .normalize("NFKC")
    .split("/")
    .join("_")
    .split(String.fromCharCode(92))
    .join("_")
    .split("")
    .map((char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 ? "_" : char))
    .join("")
    .trim()
    .slice(0, 180);
  return cleaned || "media";
}

function mediaTypeToAssetType(mimeType: string): "source_video" | "source_audio" | null {
  if (mimeType.startsWith("video/")) return "source_video";
  if (mimeType.startsWith("audio/")) return "source_audio";
  return null;
}

async function findSession(db: D1Database, assetId: string): Promise<UploadSession | null> {
  return db
    .prepare(
      `SELECT s.id, s.asset_id, s.owner_id, a.object_key, a.original_filename, a.mime_type,
              s.expected_bytes, s.provider_upload_id, s.status, s.expires_at
       FROM upload_sessions s
       JOIN media_assets a ON a.id = s.asset_id
       WHERE s.asset_id = ? AND s.owner_id = ? LIMIT 1`,
    )
    .bind(assetId, "owner")
    .first<UploadSession>();
}

function isExpired(session: UploadSession): boolean {
  return Date.parse(session.expires_at) <= Date.now();
}

const RENDER_RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-disposition",
  "x-render-time-ms",
  "x-total-server-time-ms",
  "x-input-bytes",
  "x-output-bytes",
  "x-source-video-codec",
  "x-output-video-codec",
  "x-output-duration-ms",
  "x-process-rss-after-render-bytes",
];

export async function handleRenderApi(
  request: Request,
  env: Env,
  url: URL,
): Promise<Response> {
  const path = url.pathname;
  const healthRequest = path === "/api/render/health" && request.method === "GET";
  const jobMatch = path.match(
    /^\/api\/render\/jobs\/([a-zA-Z0-9_-]{8,80})(?:\/(video|audio|render))?$/,
  );
  const validJobRequest = Boolean(
    jobMatch &&
      (((jobMatch[2] === "video" ||
        jobMatch[2] === "audio" ||
        jobMatch[2] === "render") &&
        request.method === "POST") ||
        (!jobMatch[2] && request.method === "DELETE")),
  );
  if (!healthRequest && !validJobRequest) {
    return json({ error: jobMatch ? "method_not_allowed" : "not_found" }, jobMatch ? 405 : 404);
  }

  if (!env.FFMPEG_SERVICE_URL) {
    return json({ error: "render_service_unavailable", retryable: true }, 503);
  }

  let serviceBase: URL;
  try {
    serviceBase = new URL(env.FFMPEG_SERVICE_URL);
    if (
      serviceBase.protocol !== "https:" ||
      serviceBase.username ||
      serviceBase.password ||
      serviceBase.search ||
      serviceBase.hash
    ) {
      return json({ error: "render_service_misconfigured" }, 503);
    }
  } catch {
    return json({ error: "render_service_misconfigured" }, 503);
  }

  const servicePath = path.slice("/api/render".length) + url.search;
  const target = new URL(servicePath, serviceBase);
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  const accessAssertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (contentType) headers.set("content-type", contentType);
  if (accessAssertion) headers.set("Cf-Access-Jwt-Assertion", accessAssertion);

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      signal: request.signal,
      redirect: "manual",
    });
    const responseHeaders = new Headers();
    for (const name of RENDER_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set("cache-control", "no-store");
    responseHeaders.set("x-content-type-options", "nosniff");
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return json({ error: "render_service_unreachable", retryable: true }, 502);
  }
}

async function handleMediaApi(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname;

  if (path === "/api/media/health" && request.method === "GET") {
    if (!env.DB || !env.MEDIA) {
      return json({ status: "unavailable", d1: Boolean(env.DB), r2: Boolean(env.MEDIA) }, 503);
    }

    let d1 = false;
    let r2 = false;
    try {
      const tables = await env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('media_assets', 'upload_sessions', 'upload_parts')",
      ).all<{ name: string }>();
      const names = new Set(tables.results.map((table) => table.name));
      d1 = names.has("media_assets") && names.has("upload_sessions") && names.has("upload_parts");
    } catch {
      d1 = false;
    }
    try {
      await env.MEDIA.list({ limit: 1, prefix: "private/" });
      r2 = true;
    } catch {
      r2 = false;
    }

    const signer = Boolean(
      env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME,
    );
    const ready = d1 && r2 && signer;
    return json(
      {
        status: ready ? "ok" : "incomplete",
        d1: d1 ? "ready" : "unavailable",
        migration: d1 ? "applied" : "missing_or_unreadable",
        r2: r2 ? "reachable" : "unavailable",
        signer: signer ? "configured" : "missing",
      },
      ready ? 200 : 503,
    );
  }

  if (!requiredStorage(env)) return json({ error: "storage_not_configured" }, 503);

  const db = env.DB;
  const media = env.MEDIA;
  const now = new Date().toISOString();

  if (path === "/api/media/uploads" && request.method === "POST") {
    const input = await readJson<{ filename?: string; mimeType?: string; size?: number }>(request);
    if (
      !input ||
      typeof input.filename !== "string" ||
      typeof input.mimeType !== "string" ||
      !Number.isSafeInteger(input.size) ||
      !input.size ||
      input.size < 1 ||
      input.size > MAX_FILE_SIZE ||
      !ALLOWED_MIME_TYPES.has(input.mimeType)
    ) {
      return json({ error: "invalid_file", maxBytes: MAX_FILE_SIZE }, 400);
    }

    const assetType = mediaTypeToAssetType(input.mimeType);
    if (!assetType) return json({ error: "unsupported_media_type" }, 415);

    const assetId = crypto.randomUUID();
    const sessionId = crypto.randomUUID();
    const filename = sanitizeFilename(input.filename);
    const extension = filename.includes(".") ? filename.split(".").pop()!.toLowerCase() : "bin";
    const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? extension : "bin";
    const objectKey = `private/owner/assets/${assetId}/original.${safeExtension}`;
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

    let multipart: R2MultipartUpload;
    try {
      multipart = await media.createMultipartUpload(objectKey, {
        httpMetadata: { contentType: input.mimeType },
      });
    } catch {
      return json({ error: "r2_upload_init_failed" }, 502);
    }

    try {
      await db
        .prepare(
          `INSERT INTO media_assets
           (id, owner_id, asset_type, original_filename, object_key, mime_type, byte_size, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'uploading', ?, ?)`,
        )
        .bind(
          assetId,
          "owner",
          assetType,
          filename,
          objectKey,
          input.mimeType,
          input.size,
          now,
          now,
        )
        .run();
      await db
        .prepare(
          `INSERT INTO upload_sessions
           (id, asset_id, owner_id, upload_mode, provider_upload_id, expected_bytes, expected_mime_type, status, expires_at, created_at, updated_at)
           VALUES (?, ?, ?, 'multipart', ?, ?, ?, 'uploading', ?, ?, ?)`,
        )
        .bind(
          sessionId,
          assetId,
          "owner",
          multipart.uploadId,
          input.size,
          input.mimeType,
          expiresAt,
          now,
          now,
        )
        .run();
    } catch {
      await multipart.abort().catch(() => undefined);
      await db
        .prepare("DELETE FROM media_assets WHERE id = ?")
        .bind(assetId)
        .run()
        .catch(() => undefined);
      return json({ error: "upload_session_persist_failed" }, 500);
    }

    return json(
      {
        assetId,
        uploadId: sessionId,
        partSize: PART_SIZE,
        partCount: Math.ceil(input.size / PART_SIZE),
        expiresAt,
        status: "uploading",
      },
      201,
    );
  }

  const match = path.match(
    /^\/api\/media\/uploads\/([0-9a-f-]{36})(?:\/parts\/(\d+)\/(url|confirm)|\/(status|complete))?$/i,
  );
  if (!match) return json({ error: "not_found" }, 404);

  const assetId = match[1]!;
  const partNumber = match[2] ? Number(match[2]) : null;
  const partAction = match[3] ?? null;
  const action = match[4] ?? null;
  const session = await findSession(db, assetId);
  if (!session) return json({ error: "upload_not_found" }, 404);
  if (isExpired(session) && session.status !== "completed") {
    return json({ error: "upload_expired", canRestart: true }, 410);
  }
  if (session.status === "completed" && action !== "status") {
    return json({ error: "upload_already_completed" }, 409);
  }

  if (request.method === "GET" && (action === "status" || (!action && !partAction))) {
    const result = await db
      .prepare(
        "SELECT part_number, etag, byte_size FROM upload_parts WHERE upload_session_id = ? ORDER BY part_number",
      )
      .bind(session.id)
      .all<UploadPart>();
    return json({
      assetId,
      status: session.status,
      expectedBytes: session.expected_bytes,
      partSize: PART_SIZE,
      parts: result.results,
    });
  }

  if (request.method === "POST" && partAction === "url" && partNumber !== null) {
    const expectedPartCount = Math.ceil(session.expected_bytes / PART_SIZE);
    if (
      session.status !== "uploading" ||
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > expectedPartCount ||
      partNumber > 10000
    ) {
      return json({ error: "invalid_part_number" }, 400);
    }

    const uploadUrl = await presignUploadPart(
      env,
      session.object_key,
      session.provider_upload_id,
      partNumber,
    );
    return json({ url: uploadUrl, method: "PUT", expiresIn: PRESIGN_TTL_SECONDS });
  }

  if (request.method === "POST" && partAction === "confirm" && partNumber !== null) {
    const input = await readJson<{ etag?: string; size?: number }>(request);
    const expectedPartCount = Math.ceil(session.expected_bytes / PART_SIZE);
    const expectedSize = Math.min(PART_SIZE, session.expected_bytes - (partNumber - 1) * PART_SIZE);
    const etag = typeof input?.etag === "string" ? input.etag.replace(/^"|"$/g, "") : "";
    if (
      session.status !== "uploading" ||
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > expectedPartCount ||
      !input ||
      !etag ||
      !Number.isSafeInteger(input.size) ||
      input.size !== expectedSize
    ) {
      return json({ error: "invalid_part_confirmation" }, 400);
    }

    await db
      .prepare(
        `INSERT INTO upload_parts (upload_session_id, part_number, etag, byte_size, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(upload_session_id, part_number) DO UPDATE SET
           etag = excluded.etag, byte_size = excluded.byte_size, updated_at = excluded.updated_at`,
      )
      .bind(session.id, partNumber, etag, input.size, now)
      .run();
    return json({ partNumber, confirmed: true });
  }

  if (request.method === "POST" && action === "complete") {
    if (session.status !== "uploading") return json({ error: "upload_not_active" }, 409);
    const result = await db
      .prepare(
        "SELECT part_number, etag, byte_size FROM upload_parts WHERE upload_session_id = ? ORDER BY part_number",
      )
      .bind(session.id)
      .all<UploadPart>();
    const parts = result.results;
    const expectedPartCount = Math.ceil(session.expected_bytes / PART_SIZE);
    const totalBytes = parts.reduce((sum, part) => sum + part.byte_size, 0);
    const contiguous =
      parts.length === expectedPartCount &&
      parts.every((part, index) => part.part_number === index + 1);
    if (!contiguous || totalBytes !== session.expected_bytes) {
      return json(
        {
          error: "upload_incomplete",
          expectedParts: expectedPartCount,
          receivedParts: parts.length,
          expectedBytes: session.expected_bytes,
          receivedBytes: totalBytes,
        },
        409,
      );
    }

    try {
      let head = await media.head(session.object_key);
      if (!head || head.size !== session.expected_bytes) {
        await media
          .resumeMultipartUpload(session.object_key, session.provider_upload_id)
          .complete(parts.map(({ part_number, etag }) => ({ partNumber: part_number, etag })));
        head = await media.head(session.object_key);
      }
      if (!head || head.size !== session.expected_bytes) {
        return json({ error: "uploaded_object_verification_failed" }, 502);
      }
      await db
        .prepare("UPDATE media_assets SET status = 'uploaded', updated_at = ? WHERE id = ?")
        .bind(now, assetId)
        .run();
      await db
        .prepare("UPDATE upload_sessions SET status = 'completed', updated_at = ? WHERE id = ?")
        .bind(now, session.id)
        .run();
      await db
        .prepare(
          `INSERT INTO audit_events (id, actor_id, action, entity_type, entity_id, details_json, created_at)
           VALUES (?, 'owner', 'media.upload.completed', 'media_asset', ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), assetId, JSON.stringify({ bytes: head.size }), now)
        .run()
        .catch(() => undefined);
      return json({ assetId, status: "uploaded", bytes: head.size });
    } catch {
      await db
        .prepare("UPDATE media_assets SET status = 'failed', updated_at = ? WHERE id = ?")
        .bind(now, assetId)
        .run();
      return json({ error: "upload_completion_failed", canRetry: true }, 502);
    }
  }

  if (request.method === "DELETE" && !action && !partAction) {
    try {
      await media.resumeMultipartUpload(session.object_key, session.provider_upload_id).abort();
    } catch {
      // The upload may already have expired or been aborted by R2.
    }
    await db.prepare("DELETE FROM media_assets WHERE id = ?").bind(assetId).run();
    return json({ assetId, status: "aborted" });
  }

  return json({ error: "method_not_allowed" }, 405);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ status: "ok", service: "eds-clip-factory-api" });
    }

    if (url.pathname.startsWith("/api/")) {
      if (!(await verifyAccessToken(request, env))) {
        return json({ error: "unauthorized" }, 401);
      }

      if (url.pathname.startsWith("/api/render/")) {
        return handleRenderApi(request, env, url);
      }

      if (url.pathname.startsWith("/api/media/")) {
        try {
          return await handleMediaApi(request, env, url);
        } catch {
          return json({ error: "media_api_failure", retryable: true }, 500);
        }
      }

      if (url.pathname === "/api/private" && request.method === "GET") {
        return json({ status: "authenticated" });
      }

      return json({ error: "not_found" }, 404);
    }

    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
  },
};

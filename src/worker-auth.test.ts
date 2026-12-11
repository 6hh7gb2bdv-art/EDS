import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import worker from "./worker";

const teamDomain = "team.example.cloudflareaccess.com";
const audience = "eds-preview-audience";
const issuer = `https://${teamDomain}`;
const keyId = "eds-test-signing-key";

let signingKey: CryptoKey;
let wrongSigningKey: CryptoKey;
let publicJwk: JsonWebKey;

function encodeBase64Url(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

async function createToken(
  claims: Record<string, unknown>,
  options: { key?: CryptoKey; kid?: string; algorithm?: string } = {},
): Promise<string> {
  const header = encodeBase64Url(
    JSON.stringify({
      alg: options.algorithm ?? "RS256",
      typ: "JWT",
      kid: options.kid ?? keyId,
    }),
  );
  const payload = encodeBase64Url(JSON.stringify(claims));
  const signedContent = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    options.key ?? signingKey,
    new TextEncoder().encode(signedContent),
  );

  return `${signedContent}.${encodeBase64Url(new Uint8Array(signature))}`;
}

function validClaims(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);

  return {
    iss: issuer,
    aud: [audience],
    exp: now + 300,
    nbf: now - 30,
    ...overrides,
  };
}

function mockJwks(status = 200) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      JSON.stringify({
        keys: [{ ...publicJwk, kid: keyId, alg: "RS256", use: "sig" }],
      }),
      {
        status,
        headers: { "content-type": "application/json" },
      },
    ),
  );
}

async function callPrivateApi(
  token: string,
  envOverrides: Record<string, string> = {},
  path = "/api/private",
) {
  const request = new Request(`https://example.test${path}`, {
    headers: { "Cf-Access-Jwt-Assertion": token },
  });

  return worker.fetch(request, {
    ACCESS_TEAM_DOMAIN: teamDomain,
    ACCESS_AUD: audience,
    ...envOverrides,
  });
}

describe("Cloudflare Access JWT verification", () => {
  beforeAll(async () => {
    const keyPair = (await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;

    const wrongKeyPair = (await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;

    signingKey = keyPair.privateKey;
    wrongSigningKey = wrongKeyPair.privateKey;
    publicJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("accepts a correctly signed token with the expected issuer and audience", async () => {
    mockJwks();
    const token = await createToken(validClaims());
    const response = await callPrivateApi(token);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "authenticated" });
  });

  it("reports D1 migration and R2 binding health for an authenticated request", async () => {
    mockJwks();
    const token = await createToken(validClaims());
    const request = new Request("https://example.test/api/media/health", {
      headers: { "Cf-Access-Jwt-Assertion": token },
    });
    const env = {
      ACCESS_TEAM_DOMAIN: teamDomain,
      ACCESS_AUD: audience,
      R2_ACCOUNT_ID: "account",
      R2_ACCESS_KEY_ID: "key",
      R2_SECRET_ACCESS_KEY: "secret",
      R2_BUCKET_NAME: "preview-bucket",
      DB: {
        prepare: () => ({
          all: async () => ({
            results: [
              { name: "media_assets" },
              { name: "upload_sessions" },
              { name: "upload_parts" },
            ],
          }),
        }),
      },
      MEDIA: { list: async () => ({ objects: [] }) },
    } as never;

    const response = await worker.fetch(request, env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      migration: "applied",
      r2: "reachable",
      signer: "configured",
    });
  });

  it("requires configured D1, R2 bindings, and signing credentials for media uploads", async () => {
    mockJwks();
    const token = await createToken(validClaims());
    const response = await callPrivateApi(token, {}, "/api/media/uploads");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "storage_not_configured" });
  });
  it("rejects a missing Access token", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/private"), {
      ACCESS_TEAM_DOMAIN: teamDomain,
      ACCESS_AUD: audience,
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("rejects requests when Access configuration is missing", async () => {
    const token = await createToken(validClaims());
    const response = await worker.fetch(
      new Request("https://example.test/api/private", {
        headers: { "Cf-Access-Jwt-Assertion": token },
      }),
      {},
    );

    expect(response.status).toBe(401);
  });

  it("rejects a token with the wrong issuer", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected JWKS request"));
    const token = await createToken(validClaims({ iss: "https://other.example.com" }));
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a token with the wrong audience", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected JWKS request"));
    const token = await createToken(validClaims({ aud: ["different-audience"] }));
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects an expired token", async () => {
    const token = await createToken(validClaims({ exp: Math.floor(Date.now() / 1000) - 1 }));
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
  });

  it("rejects a token that is not valid yet", async () => {
    const token = await createToken(validClaims({ nbf: Math.floor(Date.now() / 1000) + 60 }));
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
  });

  it("rejects a token signed by a key that is not in the JWKS", async () => {
    mockJwks();
    const token = await createToken(validClaims(), { key: wrongSigningKey });
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
  });

  it("fails closed when the Access JWKS endpoint is unavailable", async () => {
    mockJwks(503);
    const token = await createToken(validClaims());
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
  });

  it("rejects a token that declares an unsupported algorithm", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected JWKS request"));
    const token = await createToken(validClaims(), { algorithm: "HS256" });
    const response = await callPrivateApi(token);

    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a token with extra segments", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected JWKS request"));
    const token = await createToken(validClaims());
    const response = await callPrivateApi(`${token}.unexpected`);

    expect(response.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a malformed token", async () => {
    const response = await callPrivateApi("not-a-jwt");

    expect(response.status).toBe(401);
  });
});

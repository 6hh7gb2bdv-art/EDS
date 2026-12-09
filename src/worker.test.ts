import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import worker from "./worker";

const accessEnv = {
  ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
  ACCESS_AUD: "test-access-audience",
};

const issuer = "https://team.cloudflareaccess.com";
let privateKey: CryptoKey;
let publicJwk: JsonWebKey & { kid: string; alg: string; use: string };

function encodeBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function encodeJson(value: unknown): string {
  return encodeBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function createAccessToken(
  claims: Record<string, unknown>,
  algorithm = "RS256",
): Promise<string> {
  const encodedHeader = encodeJson({ alg: algorithm, kid: "test-key", typ: "JWT" });
  const encodedPayload = encodeJson(claims);
  const signedContent = encodedHeader + "." + encodedPayload;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(signedContent),
  );
  return signedContent + "." + encodeBase64Url(new Uint8Array(signature));
}

function installJwksResponse(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ keys: [publicJwk] }), {
        headers: { "content-type": "application/json" },
      }),
    ),
  );
}

async function requestPrivate(token: string): Promise<Response> {
  return worker.fetch(
    new Request("https://example.test/api/private", {
      headers: { "Cf-Access-Jwt-Assertion": token },
    }),
    accessEnv,
  );
}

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
  privateKey = keyPair.privateKey;
  publicJwk = {
    ...(await crypto.subtle.exportKey("jwk", keyPair.publicKey)),
    kid: "test-key",
    alg: "RS256",
    use: "sig",
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Worker API", () => {
  it("exposes a minimal health endpoint", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/health"), {});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      service: "eds-clip-factory-api",
    });
  });

  it("rejects private API requests without Access configuration", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/private"), {});
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "unauthorized" });
  });

  it("accepts a valid signed Access JWT", async () => {
    installJwksResponse();
    const now = Math.floor(Date.now() / 1000);
    const token = await createAccessToken({
      iss: issuer,
      aud: ["another-audience", accessEnv.ACCESS_AUD],
      exp: now + 300,
      nbf: now - 1,
    });

    const response = await requestPrivate(token);

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: "not_implemented" });
  });

  it("rejects invalid Access claims and signatures", async () => {
    installJwksResponse();
    const now = Math.floor(Date.now() / 1000);
    const validClaims = {
      iss: issuer,
      aud: accessEnv.ACCESS_AUD,
      exp: now + 300,
      nbf: now - 1,
    };
    const invalidClaims = [
      { ...validClaims, iss: "https://wrong.cloudflareaccess.com" },
      { ...validClaims, aud: "wrong-audience" },
      { ...validClaims, exp: now - 1 },
      { ...validClaims, nbf: now + 60 },
    ];

    for (const claims of invalidClaims) {
      const response = await requestPrivate(await createAccessToken(claims));
      expect(response.status).toBe(401);
    }

    const wrongAlgorithm = await createAccessToken(validClaims, "HS256");
    expect((await requestPrivate(wrongAlgorithm)).status).toBe(401);

    const validToken = await createAccessToken(validClaims);
    const segments = validToken.split(".");
    segments[2] = (segments[2][0] === "A" ? "B" : "A") + segments[2].slice(1);
    expect((await requestPrivate(segments.join("."))).status).toBe(401);
  });

  it("does not expose unknown non-API paths", async () => {
    const response = await worker.fetch(new Request("https://example.test/unknown"), {});
    expect(response.status).toBe(404);
  });
});

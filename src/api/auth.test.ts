import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./core", async () => {
  const actual = await vi.importActual<typeof import("./core")>("./core");
  return {
    ...actual,
    buildHeaders: vi.fn(async () => ({
      "Content-Type": "application/json",
      Accept: "application/json",
    })),
    readJson: actual.readJson,
    cacheAccessToken: vi.fn(),
    clearLegacyStoredTokens: vi.fn(),
    API_BASE: "http://127.0.0.1:8001/api/v1",
  };
});

import { loginWithPassword, registerTextileTenant } from "./auth";
import { cacheAccessToken, clearLegacyStoredTokens } from "./core";

describe("auth API helpers", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("loginWithPassword posts credentials and caches the access token", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ tokens: { access: "access-token-123" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await loginWithPassword({ mobile: "9000000101", password: "secret12" });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8001/api/v1/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ mobile: "9000000101", password: "secret12" }),
      }),
    );
    expect(result.tokens.access).toBe("access-token-123");
    expect(cacheAccessToken).toHaveBeenCalledWith("access-token-123");
    expect(clearLegacyStoredTokens).toHaveBeenCalled();
  });

  it("registerTextileTenant sends registration payload and caches token", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          tokens: { access: "register-token-456" },
          business: { id: "biz-1", name: "Test Textile" },
        }),
        {
          status: 201,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await registerTextileTenant({
      businessName: "Test Textile",
      ownerName: "Owner",
      mobile: "9000000102",
      password: "secret12",
      invoicePrefix: "TST",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8001/api/v1/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          business_name: "Test Textile",
          owner_name: "Owner",
          mobile: "9000000102",
          email: "",
          gstin: "",
          state: "Tamil Nadu",
          city: "",
          pincode: "",
          address: "",
          invoice_prefix: "TST",
          password: "secret12",
        }),
      }),
    );
    expect(result.tokens.access).toBe("register-token-456");
    expect(cacheAccessToken).toHaveBeenCalledWith("register-token-456");
  });
});

import { describe, expect, it } from "vitest";
import { createLlmProvider, createStubLlm } from "../src/services/llm/provider.js";

describe("LLM Provider Adapter", () => {
  it("none provider throws LLM_DISABLED immediately without network calls", async () => {
    const llm = createLlmProvider({ provider: "none" });
    expect(llm.name).toBe("none");
    await expect(
      llm.complete({ system: "sys", user: "hi", timeoutMs: 500 })
    ).rejects.toMatchObject({ code: "LLM_DISABLED" });
  });

  it("gemini adapter sends key via header (not URL), supports JSON mode, and parses response", async () => {
    let seenUrl = "";
    let seenOptions = null;

    const fakeFetch = async (url, options) => {
      seenUrl = url;
      seenOptions = options;
      return {
        ok: true,
        async json() {
          return {
            candidates: [
              { content: { parts: [{ text: '{"allowed":true,"category":"clean"}' }] } },
            ],
          };
        },
      };
    };

    const llm = createLlmProvider({
      provider: "gemini",
      apiKey: "secret-gem-key",
      model: "gemini-2.0-flash",
      fetchImpl: fakeFetch,
    });

    const res = await llm.complete({
      system: "moderate",
      user: "great shot",
      json: true,
      timeoutMs: 1500,
    });

    expect(res).toEqual({
      text: '{"allowed":true,"category":"clean"}',
      model: "gemini-2.0-flash",
      provider: "gemini",
    });
    expect(seenUrl).not.toContain("secret-gem-key");
    expect(seenOptions.headers["x-goog-api-key"]).toBe("secret-gem-key");
    expect(JSON.parse(seenOptions.body).generationConfig.responseMimeType).toBe(
      "application/json"
    );
  });

  it("groq and openrouter adapters normalize responses and support JSON mode", async () => {
    for (const provider of ["groq", "openrouter"]) {
      let seenAuth = "";
      let seenBody = null;

      const fakeFetch = async (_url, options) => {
        seenAuth = options.headers.Authorization;
        seenBody = JSON.parse(options.body);
        return {
          ok: true,
          async json() {
            return {
              choices: [{ message: { content: '{"ok":true}' } }],
            };
          },
        };
      };

      const llm = createLlmProvider({
        provider,
        apiKey: `key-${provider}`,
        fetchImpl: fakeFetch,
      });

      const res = await llm.complete({
        system: "sys",
        user: "usr",
        json: true,
        timeoutMs: 1000,
      });

      expect(res).toEqual({ text: '{"ok":true}' });
      expect(seenAuth).toBe(`Bearer key-${provider}`);
      expect(seenBody.response_format).toEqual({ type: "json_object" });
    }
  });

  it("handles non-200 responses, malformed JSON, timeouts, and redacts API keys", async () => {
    const non200 = createLlmProvider({
      provider: "groq",
      apiKey: "super-secret-123",
      fetchImpl: async () => ({ ok: false, status: 503 }),
    });
    await expect(
      non200.complete({ user: "hi", timeoutMs: 500 })
    ).rejects.toThrow("groq API returned HTTP 503");

    const leaked = createLlmProvider({
      provider: "gemini",
      apiKey: "my-private-api-key",
      fetchImpl: async () => {
        throw new Error("Failure with my-private-api-key inside");
      },
    });
    await expect(
      leaked.complete({ user: "hi", timeoutMs: 500 })
    ).rejects.toThrow("Failure with [REDACTED] inside");

    const badJson = createLlmProvider({
      provider: "openrouter",
      apiKey: "k",
      fetchImpl: async () => ({
        ok: true,
        async json() {
          return { choices: [{ message: { content: "not-json{" } }] };
        },
      }),
    });
    await expect(
      badJson.complete({ user: "hi", json: true, timeoutMs: 500 })
    ).rejects.toMatchObject({ code: "LLM_ERROR" });

    const timeout = createLlmProvider({
      provider: "groq",
      apiKey: "k",
      fetchImpl: async () => {
        const err = new Error("Aborted");
        err.name = "TimeoutError";
        throw err;
      },
    });
    await expect(
      timeout.complete({ user: "hi", timeoutMs: 50 })
    ).rejects.toMatchObject({ code: "LLM_TIMEOUT" });

    const stub = createStubLlm(async () => ({ text: "ok" }));
    expect(await stub.complete({ user: "hi" })).toEqual({ text: "ok" });
  });
});

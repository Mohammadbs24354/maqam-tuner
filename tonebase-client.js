(() => {
  "use strict";

  const DEFAULT_TIMEOUT_MS = 12000;
  let runtimeConfig = { ...(window.TONEBASE_CONFIG || {}) };

  function configure(next = {}) {
    runtimeConfig = { ...runtimeConfig, ...next };
    return getConfig();
  }

  function getConfig() {
    return Object.freeze({
      apiBaseUrl: String(runtimeConfig.apiBaseUrl || "").trim().replace(/\\/+$/, ""),
      timeoutMs: Number(runtimeConfig.timeoutMs) > 0 ? Number(runtimeConfig.timeoutMs) : DEFAULT_TIMEOUT_MS,
      enabled: Boolean(String(runtimeConfig.apiBaseUrl || "").trim())
    });
  }

  function requireBaseUrl() {
    const { apiBaseUrl } = getConfig();
    if (!apiBaseUrl) {
      throw new Error("ToneBase is not configured. Set TONEBASE_CONFIG.apiBaseUrl to the deployed /api/v1 URL.");
    }
    let parsed;
    try { parsed = new URL(apiBaseUrl); }
    catch { throw new Error("ToneBase apiBaseUrl must be an absolute HTTP(S) URL."); }
    if (!["https:", "http:"].includes(parsed.protocol)) {
      throw new Error("ToneBase apiBaseUrl must use HTTP or HTTPS.");
    }
    if (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
      throw new Error("ToneBase must use HTTPS outside local development.");
    }
    return apiBaseUrl;
  }

  async function request(path, { query = {}, signal } = {}) {
    const baseUrl = requireBaseUrl();
    const url = new URL(baseUrl + "/" + String(path).replace(/^\\/+/, ""));
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), getConfig().timeoutMs);
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload && (payload.error || payload.message);
        throw new Error(message || "ToneBase request failed with HTTP " + response.status + ".");
      }
      if (!payload || !Array.isArray(payload.data)) {
        throw new Error("ToneBase returned an unexpected collection response.");
      }
      return {
        data: payload.data.map(item => normalizeItem(item, baseUrl)),
        meta: payload.meta || { page: 1, limit: payload.data.length, total: payload.data.length }
      };
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function normalizeItem(item, baseUrl) {
    if (!item || typeof item !== "object") return item;
    const normalized = { ...item };
    if (typeof normalized.audioUrl === "string" && normalized.audioUrl) {
      normalized.audioUrl = new URL(normalized.audioUrl, baseUrl + "/").toString();
    }
    return normalized;
  }

  const client = {
    configure,
    getConfig,
    request,
    listFamilies(options = {}) {
      return request("families", options);
    },
    listInstruments({ familyId, ...options } = {}) {
      return request("instruments", { ...options, query: { ...(options.query || {}), familyId } });
    },
    listLibraries(options = {}) {
      return request("libraries", options);
    },
    listPresets(options = {}) {
      return request("presets", options);
    },
    listSamples({ instrumentId, libraryId, ...options } = {}) {
      return request("samples", { ...options, query: { ...(options.query || {}), instrumentId, libraryId } });
    }
  };

  window.ToneBaseClient = Object.freeze(client);
})();

import { parseHistoryHtml, parseProfileHtml, parseResultHtml } from "./parsers";
import {
  AnalysisRecord,
  HealthResponse,
  QualityMetrics,
  UserProfile,
  UserStats,
} from "./types";

export class ApiError extends Error {
  status: number;
  quality?: QualityMetrics;

  constructor(message: string, status: number, quality?: QualityMetrics) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.quality = quality;
  }
}

async function rawFetch(baseUrl: string, path: string, options: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${baseUrl}${path}`, {
      ...options,
      credentials: "include",
    });
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
    throw new ApiError(
      `Unable to reach the Skin Detective website at ${baseUrl}${detail}. Make sure the server is running and check Server Settings.`,
      0
    );
  }
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await rawFetch(baseUrl, path, { ...options, headers });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!response.ok || payload.ok === false) {
    const msg =
      (typeof payload.error === "string" && payload.error) ||
      `Request failed (${response.status}).`;
    throw new ApiError(msg, response.status, payload.quality as QualityMetrics | undefined);
  }

  return payload as unknown as T;
}

export function buildMediaUrl(
  baseUrl: string,
  relativePath: string | null | undefined,
  _token?: string | null
): string | null {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  return `${baseUrl}${relativePath}`;
}

/**
 * Talks directly to the UNMODIFIED https://github.com/meha182006/skindetective
 * Flask website & database using session cookies + existing routes.
 */
export const dermaApi = {
  /** Verify the unmodified website is reachable via its public /api/search JSON endpoint. */
  async health(baseUrl: string): Promise<HealthResponse> {
    const res = await requestJson<{ results: Array<unknown> }>(
      baseUrl,
      "/api/search?q=mel"
    );
    return {
      ok: true,
      app: "Skin Detective (Derma AI)",
      version: "web-sync",
      model_loaded: true,
      classes_count: 9,
      realtime: true,
      timestamp: new Date().toISOString(),
      disclaimer: res ? undefined : undefined,
    };
  },

  async login(baseUrl: string, email: string, password: string): Promise<UserProfile> {
    await requestJson<{ message: string }>(baseUrl, "/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return this.getProfile(baseUrl, email);
  },

  async register(
    baseUrl: string,
    fullName: string,
    email: string,
    password: string
  ): Promise<UserProfile> {
    await requestJson<{ message: string }>(baseUrl, "/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    // Establish session cookie immediately using unmodified JSON /login
    await requestJson<{ message: string }>(baseUrl, "/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    // Save full name on the unmodified /profile form endpoint
    if (fullName.trim().length >= 2) {
      await this.updateProfile(baseUrl, fullName.trim()).catch(() => {});
    }
    return this.getProfile(baseUrl, email, fullName.trim());
  },

  async logout(baseUrl: string): Promise<void> {
    await rawFetch(baseUrl, "/logout", {
      method: "GET",
      headers: { Accept: "application/json" },
    }).catch(() => {});
  },

  async getProfile(
    baseUrl: string,
    fallbackEmail?: string,
    fallbackName?: string
  ): Promise<UserProfile> {
    const res = await rawFetch(baseUrl, "/profile", {
      method: "GET",
      headers: { Accept: "text/html" },
    });
    if (res.status === 401 || res.url?.includes("/login")) {
      throw new ApiError("Session expired. Please sign in again.", 401);
    }
    const html = await res.text();
    const parsed = parseProfileHtml(html);
    const email = parsed.email || fallbackEmail || "";
    return {
      id: 0,
      email,
      full_name: parsed.full_name || fallbackName || email.split("@")[0] || "Member",
      is_admin: Boolean(parsed.is_admin),
      created_at: parsed.member_since || null,
      analyses_total: parsed.analyses_total ?? 0,
    };
  },

  async stats(baseUrl: string, _token?: string | null): Promise<{ ok: true; stats: UserStats }> {
    return requestJson<{ ok: true; stats: UserStats }>(baseUrl, "/api/stats/user", {
      method: "GET",
    });
  },

  async listAnalyses(
    baseUrl: string,
    _token?: string | null
  ): Promise<{ ok: true; analyses: AnalysisRecord[]; count: number }> {
    const [statsRes, historyRes] = await Promise.all([
      this.stats(baseUrl).catch(() => null),
      rawFetch(baseUrl, "/history", {
        method: "GET",
        headers: { Accept: "text/html" },
      }),
    ]);

    if (historyRes.status === 401 || historyRes.url?.includes("/login")) {
      throw new ApiError("Please sign in again to view your history.", 401);
    }

    const uncertainById = new Map<number, boolean>();
    statsRes?.stats.recent.forEach((r) => uncertainById.set(r.id, r.is_uncertain));

    const html = await historyRes.text();
    const analyses = parseHistoryHtml(html, uncertainById);
    return { ok: true, analyses, count: analyses.length };
  },

  async getAnalysis(
    baseUrl: string,
    _token: string | null,
    id: number
  ): Promise<{ ok: true; analysis: AnalysisRecord }> {
    const res = await rawFetch(baseUrl, `/result/${id}`, {
      method: "GET",
      headers: { Accept: "text/html" },
    });
    if (res.status === 401 || res.url?.includes("/login")) {
      throw new ApiError("Please sign in again.", 401);
    }
    if (res.status === 404) {
      throw new ApiError("Analysis not found.", 404);
    }
    if (!res.ok) {
      throw new ApiError(`Could not load analysis #${id}.`, res.status);
    }
    const html = await res.text();
    return { ok: true, analysis: parseResultHtml(id, html) };
  },

  async uploadAnalysis(
    baseUrl: string,
    _token: string | null,
    image: { uri: string; fileName?: string | null; mimeType?: string | null },
    symptoms: string[]
  ): Promise<{ ok: true; analysis: AnalysisRecord }> {
    // Normalize extension & MIME type strictly for Android OkHttp + Flask validate_upload
    const rawName = (image.fileName || `scan_${Date.now()}.jpg`).replace(/[^a-zA-Z0-9._-]/g, "_");
    const isPng =
      /\.png$/i.test(rawName) || (image.mimeType && /png/i.test(image.mimeType));
    const safeName = /\.(jpe?g|png)$/i.test(rawName)
      ? rawName
      : `${rawName}.${isPng ? "png" : "jpg"}`;
    const mimeType = isPng ? "image/png" : "image/jpeg";

    // Ensure local path URI has a scheme on Android
    const safeUri =
      image.uri.startsWith("file://") ||
      image.uri.startsWith("content://") ||
      image.uri.startsWith("http")
        ? image.uri
        : `file://${image.uri}`;

    const form = new FormData();
    form.append("file", {
      uri: safeUri,
      name: safeName,
      type: mimeType,
    } as unknown as Blob);
    if (symptoms.length > 0) {
      form.append("symptoms_json", JSON.stringify({ selected: symptoms }));
    }

    // Use XMLHttpRequest (withCredentials) for reliable Android multipart FormData uploads
    const { status, text } = await new Promise<{ status: number; text: string }>(
      (resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${baseUrl}/detect`);
        xhr.withCredentials = true;
        xhr.timeout = 60000;
        xhr.setRequestHeader("Accept", "application/json");

        xhr.onload = () => {
          resolve({ status: xhr.status, text: xhr.responseText || "" });
        };
        xhr.ontimeout = () => {
          reject(
            new ApiError(
              "Upload timed out after 60s. Check that the laptop is awake and not busy.",
              0
            )
          );
        };
        xhr.onerror = () => {
          reject(
            new ApiError(
              `Upload connection failed to ${baseUrl}/detect. Confirm the laptop server is running and on the same Wi-Fi/hotspot.`,
              0
            )
          );
        };

        try {
          xhr.send(form);
        } catch (sendErr) {
          const msg = sendErr instanceof Error ? sendErr.message : "Could not send photo";
          reject(new ApiError(`Upload error: ${msg}`, 0));
        }
      }
    );

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Non-JSON response (e.g., redirected to /login HTML or server 500)
    }

    if (status === 401 || (status === 200 && text.includes("Sign in") && !payload.ok)) {
      throw new ApiError("Your session expired. Please sign out and sign in again.", 401);
    }

    if (status < 200 || status >= 300 || payload.ok === false) {
      const msg =
        (typeof payload.error === "string" && payload.error) ||
        `Upload failed (HTTP ${status || "network"}).`;
      throw new ApiError(msg, status, payload.quality as QualityMetrics | undefined);
    }

    const data = payload as unknown as AnalysisRecord & { ok: true };
    const record: AnalysisRecord = {
      ...data,
      image_url: `/analysis/image/${data.id}`,
      gradcam_url: data.has_gradcam ? `/analysis/gradcam/${data.id}` : null,
      pdf_url: `/report/${data.id}/pdf`,
    };
    return { ok: true, analysis: record };
  },

  async deleteAnalysis(
    baseUrl: string,
    _token: string | null,
    id: number
  ): Promise<{ ok: true; deleted_id: number }> {
    const res = await rawFetch(baseUrl, `/history/delete/${id}`, {
      method: "POST",
    });
    if (res.status === 401) {
      throw new ApiError("Please sign in again.", 401);
    }
    if (!res.ok && res.status !== 302) {
      throw new ApiError("Could not delete analysis.", res.status);
    }
    return { ok: true, deleted_id: id };
  },

  async updateProfile(
    baseUrl: string,
    fullName: string
  ): Promise<{ ok: true; user: UserProfile }> {
    const body = new URLSearchParams({
      action: "profile",
      full_name: fullName,
    }).toString();

    const res = await rawFetch(baseUrl, "/profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/html",
      },
      body,
    });
    if (res.status === 401) {
      throw new ApiError("Please sign in again.", 401);
    }
    const html = await res.text();
    const parsed = parseProfileHtml(html);
    return {
      ok: true,
      user: {
        id: 0,
        email: parsed.email || "",
        full_name: parsed.full_name || fullName,
        is_admin: Boolean(parsed.is_admin),
        created_at: parsed.member_since || null,
        analyses_total: parsed.analyses_total ?? 0,
      },
    };
  },

  async submitFeedback(
    baseUrl: string,
    rating: number,
    comments: string
  ): Promise<{ ok: true; message: string }> {
    const body = new URLSearchParams({
      rating: String(rating),
      comments,
    }).toString();

    const res = await rawFetch(baseUrl, "/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/html",
      },
      body,
    });
    if (!res.ok) {
      throw new ApiError("Could not submit feedback.", res.status);
    }
    return { ok: true, message: "Thank you for your feedback!" };
  },
};

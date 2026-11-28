import { API_BASE_URL } from "../config";

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

export function setUnauthorizedHandler(
  handler: (() => void) | null
) {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401) {
    if (authToken) {
      unauthorizedHandler?.();
    }

    const data = await response.json().catch(() => null);
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : "Please sign in again.";

    throw new ApiError(401, detail);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : `Server returned ${response.status}`;

    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

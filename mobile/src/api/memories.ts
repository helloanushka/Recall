import { API_BASE_URL } from "../config";
import type { Memory, Person } from "../navigation/types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail =
      data && typeof data.detail === "string"
        ? data.detail
        : `Server returned ${response.status}`;

    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export function fetchMemories(
  filters: { q?: string; personId?: number; saved?: boolean } = {}
): Promise<Memory[]> {
  const params = new URLSearchParams();

  if (filters.q?.trim()) {
    params.set("q", filters.q.trim());
  }

  if (filters.personId !== undefined) {
    params.set("person_id", String(filters.personId));
  }

  if (filters.saved !== undefined) {
    params.set("saved", String(filters.saved));
  }

  const query = params.toString();

  return request<Memory[]>(`/memories${query ? `?${query}` : ""}`);
}

export function fetchPeople(): Promise<Person[]> {
  return request<Person[]>("/people");
}

export function setMemorySaved(
  memoryId: number,
  saved: boolean
): Promise<Memory> {
  return request<Memory>(`/memories/${memoryId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ is_saved: saved }),
  });
}

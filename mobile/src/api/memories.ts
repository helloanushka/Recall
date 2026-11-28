import { apiRequest } from "./client";
import type { Memory, Person } from "../navigation/types";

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

  return apiRequest<Memory[]>(`/memories${query ? `?${query}` : ""}`);
}

export function fetchPeople(): Promise<Person[]> {
  return apiRequest<Person[]>("/people");
}

export function setMemorySaved(
  memoryId: number,
  saved: boolean
): Promise<Memory> {
  return apiRequest<Memory>(`/memories/${memoryId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ is_saved: saved }),
  });
}

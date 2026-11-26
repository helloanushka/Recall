// Turns "Asha, Rohan,  asha " into ["Asha", "Rohan"].
// Trims each entry, drops blanks and removes case-insensitive duplicates.
export function parseLabels(value: string): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const part of value.split(",")) {
    const name = part.trim();

    if (!name) {
      continue;
    }

    const key = name.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    labels.push(name);
  }

  return labels;
}

// Turns ["Asha", "Rohan"] into "Asha, Rohan" for a prefilled text input.
export function formatLabels(names: { name: string }[]): string {
  return names.map((item) => item.name).join(", ");
}

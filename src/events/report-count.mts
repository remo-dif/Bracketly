export function parseReportCount(value: string) {
  if (!/^(0|[1-9]\d{0,9})$/.test(value)) return null;
  const count = Number(value);
  return count <= 2147483647 ? count : null;
}

export function exceedsReportCapacity(value: string, capacity: number | null) {
  const count = parseReportCount(value);
  return count !== null && capacity !== null && count > capacity;
}

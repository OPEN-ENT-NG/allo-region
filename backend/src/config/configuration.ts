const parsePositiveInteger = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
};

export default () => ({
  showInternalErrorTrace:
    process.env.SHOW_INTERNAL_ERROR_TRACE?.toLowerCase() === "true",
  ticketing: {
    url: process.env.TICKETING_API_URL ?? "",
    user: process.env.TICKETING_API_USER ?? "",
    password: process.env.TICKETING_API_PASSWORD ?? "",
    timeoutMs: parsePositiveInteger("TICKETING_API_TIMEOUT_MS", 10000),
  },
});

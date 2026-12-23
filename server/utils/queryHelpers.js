/**
 * Escapes special regular-expression characters to safely construct
 * MongoDB $regex filters from untrusted user input.
 */
const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Parses pagination query parameters with safe bounds.
 */
const parsePagination = (query, defaultLimit = 10, maxLimit = 100) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);

  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, maxLimit)
      : defaultLimit;

  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

/**
 * Converts a YYYY-MM-DD (or ISO date) string into a UTC full-day range
 * [startOfDay, endOfDay]. Returns null if invalid.
 */
const parseDayRange = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') {
    return null;
  }

  const trimmed = dateStr.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (ymdMatch) {
    const [, year, month, day] = ymdMatch;
    const start = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 0, 0, 0, 0));
    const end = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999));

    if (
      start.getUTCFullYear() !== Number(year) ||
      start.getUTCMonth() !== Number(month) - 1 ||
      start.getUTCDate() !== Number(day)
    ) {
      return null;
    }

    return { start, end };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const start = new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0)
  );
  const end = new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 23, 59, 59, 999)
  );

  return { start, end };
};

module.exports = {
  escapeRegex,
  parsePagination,
  parseDayRange,
};

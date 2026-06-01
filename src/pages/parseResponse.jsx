export const parseResponse = (data) => {
  try {
    if (!data) return [];

    // If API returns { body: "..." }
    if (typeof data.body === "string") {
      return JSON.parse(data.body);
    }

    // If already array
    if (Array.isArray(data)) {
      return data;
    }

    // fallback
    return [];
  } catch (e) {
    console.error("Parse error:", e);
    return [];
  }
};
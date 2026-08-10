export async function getHealth() {
  const response = await fetch("/api/health");
  if (!response.ok) throw new Error("Il motore DEM non risponde.");
  return response.json();
}

export async function analyzePoint({ latitude, longitude, localTime }) {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      latitude,
      longitude,
      local_time: localTime.length === 5 ? `${localTime}:00` : localTime,
      max_distance_km: 120,
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.detail || "Il calcolo TinItaly non è riuscito.");
  }
  return payload;
}

import { SUPABASE_URL } from "./supabase";
export async function logDelivery(
  entry: { destination: string; status: string; http_status: number | null },
  key: string,
) {
  const res = await fetch(SUPABASE_URL + "/rest/v1/delivery_history", {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(entry),
    signal: AbortSignal.timeout(2000),
  });
  if (!res.ok) throw Error("Registro indisponível");
}

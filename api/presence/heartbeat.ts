import { heartbeat, json, readId } from "../../lib/presence.js";

export const config = { runtime: "edge" };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return json({ error: "method not allowed" }, 405);
  }

  const id = await readId(req);
  if (!id) return json({ error: "missing id" }, 400);

  try {
    const count = await heartbeat(id);
    return json({ count });
  } catch (err) {
    console.error("presence heartbeat failed", err);
    return json({ error: "presence unavailable" }, 503);
  }
}

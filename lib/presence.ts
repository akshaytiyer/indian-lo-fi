import { Redis } from "@upstash/redis";

export const PRESENCE_KEY = "baithak:presence";
/** Sessions expire after this many ms without a heartbeat. */
export const TTL_MS = 15_000;

function env(name: string): string | undefined {
  // Edge / Node serverless both expose process.env at runtime.
  const value = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.[name];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (redis) return redis;

  const url = env("KV_REST_API_URL") ?? env("UPSTASH_REDIS_REST_URL");
  const token = env("KV_REST_API_TOKEN") ?? env("UPSTASH_REDIS_REST_TOKEN");

  if (!url || !token) {
    throw new Error("Missing Upstash Redis credentials");
  }

  redis = new Redis({ url, token });
  return redis;
}

export async function heartbeat(id: string): Promise<number> {
  const client = getRedis();
  const now = Date.now();
  const pipeline = client.pipeline();
  pipeline.zadd(PRESENCE_KEY, { score: now, member: id });
  pipeline.zremrangebyscore(PRESENCE_KEY, 0, now - TTL_MS);
  pipeline.zcard(PRESENCE_KEY);
  const results = await pipeline.exec();
  const count = results[2];
  return typeof count === "number" ? count : 1;
}

export async function leave(id: string): Promise<number> {
  const client = getRedis();
  const now = Date.now();
  const pipeline = client.pipeline();
  pipeline.zrem(PRESENCE_KEY, id);
  pipeline.zremrangebyscore(PRESENCE_KEY, 0, now - TTL_MS);
  pipeline.zcard(PRESENCE_KEY);
  const results = await pipeline.exec();
  const count = results[2];
  return typeof count === "number" ? count : 0;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export async function readId(req: Request): Promise<string | null> {
  try {
    const body = (await req.json()) as { id?: unknown };
    return typeof body?.id === "string" && body.id.length > 0 ? body.id : null;
  } catch {
    return null;
  }
}

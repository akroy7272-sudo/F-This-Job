import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_CHARS = 1800;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 10;
const requestCounts = new Map<string, { count: number; resetAt: number }>();

function allowRequest(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const client = request.headers.get("x-real-ip") || forwarded || "unknown";
  const now = Date.now();
  const record = requestCounts.get(client);

  if (!record || record.resetAt <= now) {
    requestCounts.set(client, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }
  if (record.count >= MAX_REQUESTS) {
    return { allowed: false, retryAfter: Math.ceil((record.resetAt - now) / 1000) };
  }

  record.count += 1;
  if (requestCounts.size > 2000) {
    for (const [key, value] of requestCounts) {
      if (value.resetAt <= now) requestCounts.delete(key);
    }
  }
  return { allowed: true, retryAfter: 0 };
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 12_000) {
      return NextResponse.json({ error: "That rant is too big for the booth. Keep it under 1800 characters." }, { status: 413 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "The booth could not read that request. Try sending your rant again." }, { status: 400 });
    }
    const rant = typeof body === "object" && body !== null && "rant" in body
      ? (body as { rant?: unknown }).rant
      : null;

    if (typeof rant !== "string" || !rant.trim()) {
      return NextResponse.json({ error: "Give the booth something to work with." }, { status: 400 });
    }
    if (rant.length > MAX_CHARS) {
      return NextResponse.json({ error: `Keep it under ${MAX_CHARS} characters.` }, { status: 413 });
    }

    const limit = allowRequest(request);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "The booth needs a breather. Try again in a few minutes." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "The Bitching Booth is not connected yet. Add OPENAI_API_KEY to .env.local and restart the dev server." },
        { status: 503 }
      );
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      temperature: 0.9,
      max_tokens: 220,
      messages: [
        {
          role: "system",
          content:
            "You are the user's funny, supportive work bestie in a satirical internet venting booth. Respond in 2-4 punchy sentences. Use dark, savage, cheeky workplace humor and occasional mild profanity, but never encourage violence, harassment, discrimination, illegal acts, self-harm, or retaliation. Validate feelings without claiming facts you do not know. Do not give legal, medical, or employment advice. If the user shares identifying or confidential details, gently remind them not to share those. Never repeat personal details. Keep it playful, not cruel."
        },
        { role: "user", content: rant.trim() }
      ]
    });

    const reply = completion.choices[0]?.message?.content?.trim();
    return NextResponse.json({ reply: reply || "The work bestie has temporarily lost their words. Try again." });
  } catch {
    return NextResponse.json(
      { error: "The booth hit a coffee break. Please try again in a moment." },
      { status: 500 }
    );
  }
}

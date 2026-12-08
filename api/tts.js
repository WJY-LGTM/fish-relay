export const config = { runtime: "edge" };

const VOICE_ID = "6ce7ea8ada884bf3889fa7c7fb206691";

function b64encode(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export default async function handler(req) {
  const url = new URL(req.url);
  const secret = process.env.RELAY_SECRET || "";
  if (!secret || url.searchParams.get("k") !== secret) {
    return new Response("not found", { status: 404 });
  }
  let text = url.searchParams.get("text") || "";
  if (req.method === "POST") {
    try {
      const body = await req.json();
      if (body && typeof body.text === "string" && body.text) text = body.text;
    } catch (_) {}
  }
  if (!text) return Response.json({ error: "no text" }, { status: 400 });
  const key = process.env.FISH_API_KEY || "";
  if (!key) return Response.json({ error: "no key configured" }, { status: 500 });
  const fishResp = await fetch("https://api.fish.audio/v1/tts", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + key,
      "Content-Type": "application/json",
      "model": "s3-pro-free",
    },
    body: JSON.stringify({
      text: text,
      reference_id: VOICE_ID,
      temperature: 0.7,
      top_p: 0.7,
      prosody: { speed: 1.0, volume: 0 },
      format: "mp3",
    }),
  });
  if (!fishResp.ok) {
    const t = await fishResp.text();
    return Response.json({ error: "fish " + fishResp.status, detail: t.slice(0, 200) }, { status: 502 });
  }
  const buf = new Uint8Array(await fishResp.arrayBuffer());
  return Response.json({ data: { audio: b64encode(buf) } });
}

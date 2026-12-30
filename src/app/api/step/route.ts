import { stepLine } from "@/lib/steps";

export async function POST(request: Request) {
  const text = await request.text().catch(() => "");
  if (text.length > 0 && text.length < 500) {
    try {
      const line = stepLine(JSON.parse(text), request.headers.get("user-agent") ?? "");
      if (line) console.log(JSON.stringify(line));
    } catch {
      // Not ours. Ignore it.
    }
  }
  return new Response(null, { status: 204 });
}

import { siteOrigin } from "@/lib/origin";
import { agentDocs, getItem } from "@/registry";

/** Markdown docs for AI coding agents: install, usage and the full source. */
export async function GET(_req: Request, { params }: RouteContext<"/components/[slug]/docs.md">) {
  const item = getItem((await params).slug);
  if (!item) return new Response("Not found", { status: 404 });
  return new Response(agentDocs(item, await siteOrigin()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}

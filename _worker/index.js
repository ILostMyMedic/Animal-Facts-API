// Cloudflare Worker that returns one fact at a time from the JSON files on GitHub Pages.
//   /dogs/random   a random fact
//   /dogs/42       the fact at index 42
// New animals and facts work as soon as their JSON is live, with no change here.

const SITE = "https://ilostmymedic.github.io/Animal-Facts-API/";

function json(data, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": cache
    }
  });
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "Only GET is supported" }, 405);
    }

    const path = new URL(request.url).pathname;
    if (path === "/") return Response.redirect(SITE, 302);

    const match = path.match(/^\/([a-z]+)\/(random|\d+)\/?$/i);
    if (!match) return json({ error: "Use /{animal}/random or /{animal}/{index}" }, 404);
    const animal = match[1].toLowerCase();
    const pick = match[2].toLowerCase();

    // Cloudflare keeps a copy for as long as GitHub Pages allows (10 minutes).
    const response = await fetch(`${SITE}animals/${animal}.json`, { cf: { cacheEverything: true } });
    if (response.status === 404) return json({ error: `Unknown animal "${animal}"` }, 404);
    if (!response.ok) return json({ error: "Could not load the facts" }, 502);
    const facts = await response.json();

    const random = pick === "random";
    const index = random ? Math.floor(Math.random() * facts.length) : Number(pick);
    if (index >= facts.length) {
      return json({ error: `Index must be from 0 to ${facts.length - 1}` }, 404);
    }

    // Random answers must never be cached, or callers would get the same fact again.
    return json({ animal, index, fact: facts[index] }, 200, random ? "no-store" : "max-age=600");
  }
};

export const onRequestGet = async () =>
  new Response(JSON.stringify({ ok: true, runtime: 'cloudflare-pages-functions' }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

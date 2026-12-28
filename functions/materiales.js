export async function onRequestGet({ request, env, next }) {
    const url = new URL(request.url);
    const id = parseInt(url.searchParams.get("id") ?? "", 10);
    if (!Number.isInteger(id) || id <= 0) return next();

    try {
        const cfg = await (await env.ASSETS.fetch(new URL("/appsettings.json", url))).json();
        const r = await fetch(
            `${cfg["Supabase:Url"]}/rest/v1/materiales?id=eq.${id}&select=nombre,descripcion,foto&limit=1`,
            { headers: { apikey: cfg["Supabase:Key"] }, cf: { cacheTtl: 3600, cacheEverything: true } }
        );
        if (!r.ok) return next();
        const [p] = await r.json();
        if (!p) return next();

        const res = await next();
        // Tarjeta con logo generada en el despliegue; si aún no existe, se usa la foto
        const tarjeta = await env.ASSETS.fetch(new URL(`/img/m/${id}.jpg`, url));
        const hayTarjeta = tarjeta.ok && (tarjeta.headers.get("content-type") ?? "").startsWith("image/");
        const imagen = hayTarjeta ? `${url.origin}/img/m/${id}.jpg?v=3` : p.foto;
        const titulo = `${p.nombre} - Materiales - Muebles Elohim`;
        const desc = (p.descripcion || "").replace(/\s+/g, " ").trim().slice(0, 200);
        const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const canonical = `${cfg.Contacto?.SitioUrl ?? url.origin}/materiales?id=${id}`;

        return new HTMLRewriter()
            .on("title", { element(e) { e.setInnerContent(titulo); } })
            .on('meta[name="description"]', { element(e) { e.setAttribute("content", desc); } })
            .on('meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]', { element(e) { e.remove(); } })
            .on("head", {
                element(e) {
                    e.append(
                        `<link rel="canonical" href="${esc(canonical)}">` +
                        `<meta property="og:type" content="website">` +
                        `<meta property="og:title" content="${esc(titulo)}">` +
                        `<meta property="og:description" content="${esc(desc)}">` +
                        `<meta property="og:image" content="${esc(imagen)}">` +
                        (hayTarjeta ? `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : "") +
                        `<meta property="og:url" content="${esc(canonical)}">` +
                        `<meta property="og:site_name" content="Muebles Elohim">` +
                        `<meta name="twitter:card" content="summary_large_image">`,
                        { html: true }
                    );
                }
            })
            .transform(res);
    } catch {
        return next();
    }
}
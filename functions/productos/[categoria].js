const CATS = {
    entretenimiento: "Centros de entretenimiento",
    cocina: "Cocinas integrales",
    bano: "Muebles de baño",
    muebles: "Muebles a medida",
    closet: "Closets a medida"
};

export async function onRequestGet({ request, params, next }) {
    const clave = String(params.categoria ?? "").toLowerCase().replace("ñ", "n");
    const nombre = CATS[clave];
    if (!nombre) return next();

    const url = new URL(request.url);
    const titulo = `${nombre} - Muebles Elohim`;
    const desc = `Mira nuestra galería de ${nombre.toLowerCase()} en Cartagena. Cotiza por WhatsApp.`;
    const imagen = `${url.origin}/img/preview-${clave}.jpg?v=3`;

    const res = await next();
    return new HTMLRewriter()
        .on("title", { element(e) { e.setInnerContent(titulo); } })
        .on('meta[name="description"]', { element(e) { e.setAttribute("content", desc); } })
        .on('meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]', { element(e) { e.remove(); } })
            .on("head", {
            element(e) {
                e.append(
                    `<meta property="og:type" content="website">` +
                    `<meta property="og:title" content="${titulo}">` +
                    `<meta property="og:description" content="${desc}">` +
                    `<meta property="og:image" content="${imagen}">` +
                    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` +
                    `<meta name="twitter:card" content="summary_large_image">` +
                    `<meta property="og:url" content="${url.origin}/productos/${clave}">`,
                    { html: true }
                );
            }
        })
        .transform(res);
}
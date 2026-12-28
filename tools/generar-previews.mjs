import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const cfg = JSON.parse(fs.readFileSync("wwwroot/appsettings.json", "utf8").replace(/^\uFEFF/, ""));
const BASE = cfg["Supabase:Url"], KEY = cfg["Supabase:Key"];
const FUENTE = path.join(path.dirname(fileURLToPath(import.meta.url)), "fonts", "Montserrat.ttf");
const W = 1200, H = 630, FONDO = "#1c1815", NARANJA = "#f28c28";
const CATS = {
    entretenimiento: "Centros de entretenimiento", cocina: "Cocinas integrales",
    bano: "Muebles de baño", muebles: "Muebles a medida", closet: "Closets a medida"
};

const claveDe = c => { const n = (c ?? "").toLowerCase().replace(/ñ/g, "n"); return Object.keys(CATS).find(k => n.includes(k)); };
const bajar = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return Buffer.from(await r.arrayBuffer()); };

// Convierte el blanco del logo en transparencia (también dentro del círculo y las letras)
async function sinFondo(buf) {
    const { data, info } = await sharp(buf).flatten({ background: "#fff" }).toColourspace("srgb")
        .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
        const a = Math.min(1, Math.max(0, (255 - Math.min(data[i], data[i + 1], data[i + 2]) - 8) / 90));
        for (let c = 0; c < 3; c++) data[i + c] = a ? Math.max(0, Math.round((data[i + c] - 255 * (1 - a)) / a)) : 0;
        data[i + 3] = Math.round(a * 255);
    }
    return sharp(data, { raw: info }).png().toBuffer().then(b => sharp(b).trim().png().toBuffer());
}

async function texto(t, { color = "#ffffff", px = 30, peso = "Bold", ancho = 360, alto = 200 }) {
    const seguro = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const hacer = dpi => sharp({ text: {
        text: `<span foreground="${color}">${seguro}</span>`, font: `Montserrat ${peso}`,
        fontfile: FUENTE, width: ancho, dpi, rgba: true, wrap: "word"
    } }).png().toBuffer({ resolveWithObject: true });
    let dpi = px * 72 / 12, r = await hacer(dpi);
    // Si el título es muy largo, se reduce la letra hasta que quepa
    while ((r.info.height > alto || r.info.width > ancho) && dpi > 80) r = await hacer(dpi *= 0.9);
    return { input: r.data, height: r.info.height };
}

// Foto completa (sin recortar el mueble) sobre la misma foto desenfocada
async function foto(buf, w, h, completa) {
    const img = await sharp(buf).rotate().toBuffer();
    if (!completa) return sharp(img).resize(w, h, { fit: "cover", position: "attention" }).png().toBuffer();
    const fondo = await sharp(img).resize(w, h, { fit: "cover" }).blur(24).modulate({ brightness: 0.6 }).toBuffer();
    const frente = await sharp(img).resize(w, h, { fit: "inside" }).toBuffer();
    return sharp(fondo).composite([{ input: frente, gravity: "center" }]).png().toBuffer();
}

const redondear = (img, w, h, r = 18) => sharp(img)
    .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}"/></svg>`), blend: "dest-in" }])
    .png().toBuffer();

// Panel izquierdo: logo, título, línea naranja y llamado a cotizar. Derecha: fotos
async function armar(salida, titulo, fotos, logo, completa) {
    const capas = [];
    const l = await sharp(logo).resize({ width: 320, height: 230, fit: "inside" }).toBuffer({ resolveWithObject: true });
    capas.push({ input: l.data, left: 40 + Math.round((360 - l.info.width) / 2), top: 40 });

    const t = await texto(titulo, { px: 40, alto: 170 });
    capas.push({ input: t.input, left: 48, top: 310 });
    capas.push({ input: { create: { width: 72, height: 6, channels: 3, background: NARANJA } }, left: 48, top: 330 + t.height });
    const c = await texto("Cotiza por WhatsApp", { color: NARANJA, px: 25 });
    capas.push({ input: c.input, left: 48, top: 520 });
    const u = await texto("Cartagena, Colombia", { color: "#cfc6bd", px: 21, peso: "Medium" });
    capas.push({ input: u.input, left: 48, top: 562 });

    // Zona de fotos: 1 grande, 2 lado a lado, 3 (una grande y dos) o 4
    const x = 430, y = 24, w = W - x - 24, h = H - 48, g = 14;
    const mw = (w - g) / 2, mh = (h - g) / 2;
    const cajas = {
        1: [[0, 0, w, h]],
        2: [[0, 0, mw, h], [mw + g, 0, mw, h]],
        3: [[0, 0, mw, h], [mw + g, 0, mw, mh], [mw + g, mh + g, mw, mh]],
        4: [[0, 0, mw, mh], [mw + g, 0, mw, mh], [0, mh + g, mw, mh], [mw + g, mh + g, mw, mh]]
    }[Math.min(fotos.length, 4)] ?? [];
    for (const [i, [cx, cy, cw, ch]] of cajas.entries()) {
        const [a, b] = [Math.round(cw), Math.round(ch)];
        capas.push({ input: await redondear(await foto(fotos[i], a, b, completa), a, b), left: x + Math.round(cx), top: y + Math.round(cy) });
    }

    fs.mkdirSync(path.dirname(salida), { recursive: true });
    await sharp({ create: { width: W, height: H, channels: 3, background: FONDO } })
        .composite(capas).jpeg({ quality: 82, mozjpeg: true }).toFile(salida);
}

async function varias(urls, max) {
    const fotos = [];
    for (const u of urls) {
        try { const b = await bajar(u); await sharp(b).metadata(); fotos.push(b); }
        catch (e) { console.log("salto", u, e.message); }
        if (fotos.length === max) break;
    }
    return fotos;
}

const leer = async consulta => {
    const r = await fetch(`${BASE}/rest/v1/${consulta}`, { headers: { apikey: KEY } });
    if (!r.ok) throw new Error(`${consulta}: ${r.status}`);
    return r.json();
};

const logo = await sinFondo(await bajar(`${BASE}/storage/v1/object/public/Logo/logo_MC_completo.png`));
const productos = await leer("catalogo_fotos?select=id,foto,titulo,categoria&order=id.desc");

const por = Object.fromEntries(Object.keys(CATS).map(k => [k, []]));
for (const p of productos) { const k = claveDe(p.categoria); if (k && p.foto) por[k].push(p.foto); }
for (const [k, urls] of Object.entries(por)) {
    const fotos = await varias(urls, 4);
    if (fotos.length) await armar(`wwwroot/img/preview-${k}.jpg`, CATS[k], fotos, logo);
}
const mezcla = Object.values(por).map(u => u[0]).filter(Boolean);
await armar("wwwroot/img/preview-todos.jpg", "Muebles a medida", await varias(mezcla, 4), logo);

await armar("wwwroot/img/preview-contacto.jpg", "Contáctanos", await varias(mezcla, 4), logo);
await armar("wwwroot/img/preview-privacidad.jpg", "Términos y privacidad", await varias(mezcla, 1), logo);

// Una tarjeta por producto y por material
async function tarjetas(carpeta, filas, nombre) {
    for (const f of filas) {
        const fotos = f.foto ? await varias([f.foto], 1) : [];
        if (!fotos.length) continue;
        try { await armar(`wwwroot/img/${carpeta}/${f.id}.jpg`, f[nombre] || "Muebles Elohim", fotos, logo, true); }
        catch (e) { console.log("salto", carpeta, f.id, e.message); }
    }
    console.log("listo", carpeta, filas.length);
}
await tarjetas("p", productos, "titulo");
try {
    const materiales = await leer("materiales?select=id,foto,nombre");
    const fotos = await varias(materiales.map(m => m.foto).filter(Boolean), 4);
    if (fotos.length) await armar("wwwroot/img/preview-materiales.jpg", "Materiales", fotos, logo);
    await tarjetas("m", materiales, "nombre");
}
catch (e) { console.log("materiales omitidos", e.message); }

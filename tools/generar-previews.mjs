import fs from "node:fs";
import sharp from "sharp";

const cfg = JSON.parse(fs.readFileSync("wwwroot/appsettings.json", "utf8").replace(/^\uFEFF/, ""));
const URL = cfg["Supabase:Url"], KEY = cfg["Supabase:Key"];
const LOGO = `${URL}/storage/v1/object/public/Logo/logo_MC_completo.png`;
const CATS = { entretenimiento: ["entretenimiento"], cocina: ["cocina"], bano: ["baño", "bano"], muebles: ["muebles"], closet: ["closet"] };
const W = 1200, H = 630;

const claveDe = c => { const n = (c ?? "").toLowerCase(); return Object.keys(CATS).find(k => CATS[k].some(p => n.includes(p))); };
const bajar = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return Buffer.from(await r.arrayBuffer()); };

function cajas(n) {
    const [c, f] = n >= 6 ? [3, 2] : n >= 4 ? [2, 2] : [Math.max(n, 1), 1];
    const w = Math.floor(W / c), h = Math.floor(H / f);
    return Array.from({ length: c * f }, (_, i) => ({ left: (i % c) * w, top: Math.floor(i / c) * h, w, h }));
}

async function armar(clave, urls, logoBuf) {
    const fotos = [];
    for (const u of urls) {
        try { fotos.push(await bajar(u)); } catch (e) { console.log("salto", u, e.message); }
        if (fotos.length === 6) break;
    }
    const cs = cajas(fotos.length);
    const capas = await Promise.all(fotos.slice(0, cs.length).map(async (b, i) => ({
        input: await sharp(b).resize(cs[i].w, cs[i].h, { fit: "cover" }).toBuffer(),
        left: cs[i].left, top: cs[i].top
    })));

    const logo = await sharp(logoBuf).resize({ width: 520, height: 200, fit: "inside" }).toBuffer();
    const { width, height } = await sharp(logo).metadata();
    const panel = await sharp({ create: { width: width + 60, height: height + 40, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.92 } } })
        .composite([{ input: logo, left: 30, top: 20 }]).png().toBuffer();
    capas.push({ input: panel, left: Math.round((W - width - 60) / 2), top: Math.round((H - height - 40) / 2) });

    await sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } })
        .composite(capas).jpeg({ quality: 82, mozjpeg: true })
        .toFile(`wwwroot/img/preview-${clave}.jpg`);
    console.log("listo", clave, fotos.length);
}

const filas = await (await fetch(`${URL}/rest/v1/catalogo_fotos?select=id,foto,categoria&order=id.desc`, { headers: { apikey: KEY } })).json();
const por = Object.fromEntries(Object.keys(CATS).map(k => [k, []]));
for (const f of filas) { const k = claveDe(f.categoria); if (k && f.foto) por[k].push(f.foto); }

fs.mkdirSync("wwwroot/img", { recursive: true });
const logoBuf = await bajar(LOGO);
for (const [k, u] of Object.entries(por)) await armar(k, u, logoBuf);

const mezcla = [0, 1].flatMap(i => Object.values(por).filter(u => u.length > i).map(u => u[i]));
await armar("todos", mezcla, logoBuf);
/**
 * Stream overlay (OBS / Streamlabs / Twitch Studio browser source, 800 x 200, transparent) and website embed widget for a
 * campus or station. Plain HTML from route handlers: no site layout, no analytics, no cookies, no login. Data comes from
 * /api/v1/campus/live (same delay and review rules as station pages; protected species and test stations never appear).
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The few words the overlay and widget show, per site language (?lang=). */
const WORDS: Record<string, { heard: string; live: string; species: string; more: string; none: string; protectedNote: string }> = {
  en: { heard: "Just heard at {name}", live: "Live from {name}", species: "species heard so far", more: "See all on wlnw.org", none: "Listening. Nothing heard yet in the time we keep.", protectedNote: "Protected species are never shown." },
  es: { heard: "Recién escuchado en {name}", live: "En directo desde {name}", species: "especies escuchadas hasta ahora", more: "Ver todo en wlnw.org", none: "Escuchando. Aún no se ha oído nada en el periodo que guardamos.", protectedNote: "Las especies protegidas nunca se muestran." },
  fr: { heard: "Entendu à l'instant : {name}", live: "En direct de {name}", species: "espèces entendues jusqu'ici", more: "Tout voir sur wlnw.org", none: "À l'écoute. Rien d'entendu pour l'instant sur la période conservée.", protectedNote: "Les espèces protégées ne sont jamais affichées." },
  de: { heard: "Gerade gehört bei {name}", live: "Live von {name}", species: "Arten bisher gehört", more: "Alles auf wlnw.org", none: "Hört zu. Im gespeicherten Zeitraum noch nichts gehört.", protectedNote: "Geschützte Arten werden nie gezeigt." },
  pt: { heard: "Acabado de ouvir em {name}", live: "Em direto de {name}", species: "espécies ouvidas até agora", more: "Ver tudo em wlnw.org", none: "A ouvir. Ainda nada ouvido no período que guardamos.", protectedNote: "As espécies protegidas nunca são mostradas." },
  hi: { heard: "अभी {name} में सुना गया", live: "{name} से लाइव", species: "प्रजातियाँ अब तक सुनी गईं", more: "सब कुछ wlnw.org पर देखें", none: "सुन रहे हैं। रखे गए समय में अभी कुछ नहीं सुना गया।", protectedNote: "संरक्षित प्रजातियाँ कभी नहीं दिखाई जातीं।" },
  ta: { heard: "இப்போது {name} இல் கேட்டது", live: "{name} இலிருந்து நேரலை", species: "இதுவரை கேட்ட இனங்கள்", more: "அனைத்தையும் wlnw.org இல் பாருங்கள்", none: "கேட்டுக்கொண்டிருக்கிறது. வைத்திருக்கும் காலத்தில் இன்னும் எதுவும் கேட்கவில்லை.", protectedNote: "பாதுகாக்கப்பட்ட இனங்கள் ஒருபோதும் காட்டப்படுவதில்லை." },
};
export const wordsFor = (lang: string | null) => WORDS[lang ?? "en"] ?? WORDS.en;
export const langOf = (lang: string | null) => (lang && WORDS[lang] ? lang : "en");

/** Headers for both pages: may be framed anywhere, never cached by browsers for long, no referrer leaks. */
export const htmlHeaders = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "public, max-age=60, s-maxage=300",
  "referrer-policy": "no-referrer",
};

export interface OverlayOpts { kind: "campus" | "station"; slug: string; name: string; lang: string; sound: boolean; minConf: number }

export function overlayHtml(o: OverlayOpts): string {
  const w = wordsFor(o.lang);
  const cfg = JSON.stringify({ kind: o.kind, slug: o.slug, lang: o.lang, sound: o.sound, minConf: o.minConf, heard: w.heard.replace("{name}", o.name) }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="${esc(o.lang)}"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.name)} · overlay</title>
<style>
html,body{margin:0;padding:0;background:transparent;overflow:hidden;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#stage{position:relative;width:100vw;height:100vh}
.card{position:absolute;left:16px;bottom:16px;display:flex;align-items:center;gap:16px;max-width:calc(100vw - 32px);box-sizing:border-box;
 padding:14px 20px 14px 14px;border-radius:18px;background:rgba(2,6,23,.86);border:1px solid rgba(34,211,238,.45);color:#f1f5f9;
 box-shadow:0 8px 30px rgba(0,0,0,.35);transform:translateX(-110%);opacity:0;transition:transform .6s cubic-bezier(.2,.8,.2,1),opacity .6s}
.card.in{transform:none;opacity:1}
.card img,.card .ph{width:120px;height:120px;border-radius:12px;object-fit:cover;flex:none;background:#0f172a}
.k{font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#22d3ee}
.n{font-size:34px;font-weight:700;line-height:1.1;margin-top:4px}
.s{font-size:16px;font-style:italic;color:#94a3b8;margin-top:2px}
.c{font-size:12px;color:#64748b;margin-top:6px}
.i{font-style:italic}
</style></head><body><div id="stage"></div>
<script>
(function(){
var C=${cfg};var seen=null,queue=[],busy=false,stage=document.getElementById("stage");
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function show(r){busy=true;var card=el("div","card");
 if(r.photo){var i=el("img");i.src=r.photo;i.alt="";card.appendChild(i)}else card.appendChild(el("div","ph"));
 var b=el("div");b.appendChild(el("div","k",C.heard));b.appendChild(el("div",r.common?"n":"n i",r.common||r.sci));
 if(r.common)b.appendChild(el("div","s",r.sci));b.appendChild(el("div","c","wlnw.org"));card.appendChild(b);stage.appendChild(card);
 requestAnimationFrame(function(){requestAnimationFrame(function(){card.classList.add("in")})});
 if(C.sound)fetch("/api/v1/campus/clip?"+C.kind+"="+encodeURIComponent(C.slug)+"&species="+encodeURIComponent(r.sci)).then(function(x){return x.json()}).then(function(j){
  if(j&&j.clip){var a=new Audio(j.clip.src);a.play().catch(function(){})}}).catch(function(){});
 setTimeout(function(){card.classList.remove("in");setTimeout(function(){card.remove();busy=false;next()},700)},12000)}
function next(){if(!busy&&queue.length)show(queue.shift())}
function poll(){fetch("/api/v1/campus/live?"+C.kind+"="+encodeURIComponent(C.slug)+"&overlay=1&limit=5&lang="+C.lang+(C.minConf?"&minconf="+C.minConf:""),{credentials:"omit"})
 .then(function(x){return x.ok?x.json():null}).then(function(j){if(!j||!j.rows)return;var rows=j.rows.slice().reverse();
  if(seen===null){seen=rows.length?rows[rows.length-1].t:"";return}
  rows.forEach(function(r){if(r.t>seen){queue.push(r);seen=r.t}});if(queue.length>5)queue=queue.slice(-5);next()}).catch(function(){})}
poll();setInterval(poll,20000);
})();
</script></body></html>`;
}

export interface EmbedOpts { kind: "campus" | "station"; slug: string; name: string; href: string; lang: string; species: number }

export function embedHtml(o: EmbedOpts): string {
  const w = wordsFor(o.lang);
  const cfg = JSON.stringify({ kind: o.kind, slug: o.slug, lang: o.lang, none: w.none }).replace(/</g, "\\u003c");
  const link = `https://wlnw.org${o.href}`;
  return `<!doctype html><html lang="${esc(o.lang)}"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(w.live.replace("{name}", o.name))}</title>
<style>
html,body{margin:0;background:#020617;color:#cbd5e1;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:14px}
.w{box-sizing:border-box;min-width:0;padding:14px;border:1px solid rgba(255,255,255,.1);border-radius:14px;max-width:100%}
.top{display:flex;align-items:center;gap:8px}.dot{width:9px;height:9px;border-radius:50%;background:#7fd320;flex:none}
h1{font-size:16px;margin:0;color:#f1f5f9;overflow-wrap:anywhere}
.big{margin:10px 0 4px;font-size:13px;color:#94a3b8}.big b{font-size:24px;color:#f1f5f9;margin-right:6px}
ul{list-style:none;margin:8px 0 0;padding:0}li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid rgba(255,255,255,.06)}
li span:first-child{color:#f1f5f9;overflow-wrap:anywhere;min-width:0}li span:last-child{color:#64748b;white-space:nowrap;font-size:12px}
a{color:#22d3ee;text-decoration:none}a:hover{text-decoration:underline}.f{margin-top:10px;font-size:12px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
.m{color:#64748b}
</style></head><body><div class="w">
<div class="top"><span class="dot"></span><h1>${esc(w.live.replace("{name}", o.name))}</h1></div>
<p class="big"><b>${o.species.toLocaleString("en-GB")}</b>${esc(w.species)}</p>
<ul id="rows"></ul>
<div class="f"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(w.more)}</a><span class="m">${esc(w.protectedNote)}</span></div>
</div>
<script>
(function(){var C=${cfg};var ul=document.getElementById("rows");
var rtf=new Intl.RelativeTimeFormat(C.lang==="en"?"en-GB":C.lang,{numeric:"auto"});
function ago(t){var s=Math.max(0,(Date.now()-Date.parse(t))/1000);if(s<3600)return rtf.format(-Math.round(s/60),"minute");if(s<172800)return rtf.format(-Math.round(s/3600),"hour");return rtf.format(-Math.round(s/86400),"day")}
function li(a,b,it){var e=document.createElement("li"),x=document.createElement("span"),y=document.createElement("span");x.textContent=a;if(it)x.style.fontStyle="italic";y.textContent=b;e.appendChild(x);e.appendChild(y);return e}
function load(){fetch("/api/v1/campus/live?"+C.kind+"="+encodeURIComponent(C.slug)+"&overlay=1&limit=5&lang="+C.lang,{credentials:"omit"}).then(function(x){return x.ok?x.json():null}).then(function(j){
 if(!j)return;ul.textContent="";if(!j.rows.length){ul.appendChild(li(C.none,""));return}
 j.rows.forEach(function(r){ul.appendChild(li(r.common||r.sci,ago(r.t),!r.common))})}).catch(function(){})}
load();setInterval(load,60000);})();
</script></body></html>`;
}

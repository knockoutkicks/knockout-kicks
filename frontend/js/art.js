// Product drawings used when a product has no photo (moved from the original index.html).
// Every function returns an SVG/IMG string. Values must already be HTML-escaped.
/* ---------- illustrated sneaker (placeholder for product photo) ---------- */
let gid = 0;
const UPPER = {
  low:"M38,134 C34,112 38,92 50,78 C62,72 84,74 104,86 C118,92 132,90 146,72 L164,58 C172,56 178,60 180,66 C210,82 250,96 300,104 C340,110 368,116 376,126 L378,134 Z",
  mid:"M38,134 C33,106 36,78 50,52 C68,48 92,50 112,56 L136,40 C144,38 150,42 150,48 C158,62 168,70 184,76 C220,90 255,98 300,104 C340,110 368,116 376,126 L378,134 Z",
  high:"M38,134 C32,100 36,60 50,28 C70,24 96,26 116,30 L132,18 C140,16 146,20 146,26 C150,48 160,64 182,72 C220,88 255,98 300,104 C340,110 368,116 376,126 L378,134 Z",
};
UPPER.runner = UPPER.low;
const ANKLE = {
  mid:"M50,52 C68,48 92,50 112,56 C110,72 106,84 100,96 C82,94 62,90 42,86 C42,74 45,62 50,52 Z",
  high:"M50,28 C70,24 96,26 116,30 C112,52 108,72 104,90 C84,88 62,86 42,86 C40,64 44,44 50,28 Z",
};
const EYESTAY = {low:[172,64],runner:[172,64],mid:[150,50],high:[146,30]};
const SHOE_DEFAULT = {upper:"#E9E6DF",overlay:"#1C1D21",toe:"#E9E6DF",collar:"#1C1D21",lace:"#F5F5F6",accent:"#D3262E",mid:"#F5F5F6",out:"#3A3B40"};
export function shoeSVG(p){
  if(p.img) return `<img class="ph" src="${p.img}" alt="" loading="lazy" decoding="async" draggable="false">`;
  if(!p.c) p = {...p, c:SHOE_DEFAULT, profile:p.profile||"low"};
  const id = "g"+(gid++), c = p.c, pr = p.profile;
  const runner = pr==="runner";
  const t = runner?120:128, b = runner?158:150;
  const [ex,ey] = EYESTAY[pr];
  // laces along eyestay
  let laces = "";
  for(let i=0;i<5;i++){
    const k=(i+0.6)/5.4, x=ex+(266-ex)*k, y=ey+(98-ey)*(k*0.8+k*k*0.2);
    laces += `<path d="M${x-7},${y-6} L${x+7},${y+5}" stroke="${c.lace}" stroke-width="4" stroke-linecap="round"/>`;
  }
  const collarPad = pr==="low"||runner ? `<path d="M50,78 C62,72 84,74 104,86 C118,92 132,90 146,72" fill="none" stroke="${c.collar}" stroke-width="7" stroke-linecap="round"/>` : `<path d="${ANKLE[pr]}" fill="${c.collar}"/>`;
  return `<svg viewBox="0 0 412 176" aria-hidden="true">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient></defs>
  <path d="${UPPER[pr]}" fill="${c.upper}" stroke="rgba(20,22,27,.18)" stroke-width="1"/>
  <path d="M70,134 C86,114 116,104 156,100 C196,98 226,110 248,134 Z" fill="${c.overlay}"/>
  <path d="M292,103 C302,112 304,124 302,134 L378,134 L376,126 C368,116 340,110 292,103 Z" fill="${c.toe}"/>
  <path d="M38,134 C34,114 36,98 42,86 C58,98 72,116 98,134 Z" fill="${c.overlay}"/>
  ${collarPad}
  <path d="M${ex},${ey} C${ex+30},${ey+22} 220,90 268,99" fill="none" stroke="${c.collar}" stroke-width="12" stroke-linecap="round"/>
  ${laces}
  <path d="M60,126 C140,120 240,118 372,128" fill="none" stroke="${c.accent}" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="3 3"/>
  <path d="M36,98 L45,97 L49,126 L39,128 Z" fill="${c.accent}"/>
  <path d="${UPPER[pr]}" fill="url(#${id})"/>
  <path d="M30,${t} L382,${t} C390,${t} 392,${b-6} 386,${b-2} C360,${b+2} 70,${b+3} 40,${b} C28,${b-2} 25,${t+4} 30,${t} Z" fill="${c.mid}" stroke="rgba(20,22,27,.15)"/>
  ${runner?`<path d="M44,${t+18} C120,${t+6} 220,${t+28} 378,${t+12}" fill="none" stroke="${c.overlay}" stroke-width="3" stroke-opacity=".6"/>`:""}
  <path d="M38,${b-2} C100,${b+2} 330,${b+2} 386,${b-4} L388,${b+4} C330,${b+12} 100,${b+12} 38,${b+6} Z" fill="${c.out}"/>
</svg>`;
}

export function shade(hex,p){
  const n=parseInt(hex.slice(1),16); let r=n>>16,g=(n>>8)&255,b=n&255;
  const t=Math.abs(p)/100, f=p<0?0:255;
  r=Math.round((f-r)*t+r); g=Math.round((f-g)*t+g); b=Math.round((f-b)*t+b);
  return `rgb(${r},${g},${b})`;
}
let sid=0;

/* ---------- garments (front / back on a hanger) ---------- */
export function garmentSVG(p,ci,side){
  const col=p.colors[ci], c=col.c, d=shade(c,-22), tr=col.trim||shade(c,-12), id="gs"+(sid++);
  const t=p.kind, long=t!=="tee", back=side==="back";
  const sleeves = long
    ? `<path d="M64,46 L46,60 L36,140 L34,208 L54,210 L58,146 L62,96 Z" fill="${c}"/><path d="M136,46 L154,60 L164,140 L166,208 L146,210 L142,146 L138,96 Z" fill="${c}"/>
       <path d="M34,198 L54,200 L54,212 L34,210 Z" fill="${tr}"/><path d="M166,198 L146,200 L146,212 L166,210 Z" fill="${tr}"/>`
    : `<path d="M64,46 L46,60 L36,100 L58,108 L62,84 Z" fill="${c}"/><path d="M136,46 L154,60 L164,100 L142,108 L138,84 Z" fill="${c}"/>`;
  const hemY = long?226:208;
  const torso = `M64,46 L84,38 C92,47 108,47 116,38 L136,46 L146,64 L148,${hemY} C120,${hemY+6} 80,${hemY+6} 52,${hemY} L54,64 Z`;
  let extra="", behind="";
  if(t==="hoodie"||t==="zip"){
    behind = `<path d="M70,46 C68,14 132,14 130,46 Z" fill="${d}"/>`;
    if(back) extra += `<path d="M72,42 C70,20 130,20 128,42 C128,72 116,88 100,90 C84,88 72,72 72,42 Z" fill="${shade(c,-8)}"/><path d="M100,22 L100,90" stroke="${d}" stroke-width="1.2"/>`;
    else extra += `<path d="M78,40 C82,64 118,64 122,40 C112,52 88,52 78,40 Z" fill="${shade(c,-34)}"/>`;
    if(!back && t==="hoodie") extra += `<path d="M93,58 L91,98 M107,58 L109,98" stroke="#ECECEC" stroke-width="2.2" stroke-linecap="round"/><path d="M68,154 L132,154 L140,200 L60,200 Z" fill="none" stroke="${d}" stroke-width="2"/>`;
    if(!back && t==="zip") extra += `<path d="M100,56 L100,${hemY}" stroke="#C9CBD0" stroke-width="2.6"/><path d="M93,58 L91,96 M107,58 L109,96" stroke="#ECECEC" stroke-width="2" stroke-linecap="round"/><path d="M64,170 L82,150 M136,170 L118,150" stroke="${d}" stroke-width="2.4"/>`;
  }
  if(t==="sweat"||t==="tee") extra += `<path d="M84,38 C92,49 108,49 116,38" fill="none" stroke="${tr}" stroke-width="5"/>`;
  if(t==="jacket"){
    extra += back ? `<path d="M80,40 L120,40 L118,50 L82,50 Z" fill="${tr}"/>` :
      `<path d="M84,38 L100,64 L116,38 L126,44 L100,76 L74,44 Z" fill="${tr}"/><path d="M100,76 L100,${hemY}" stroke="${d}" stroke-width="2"/>${[96,124,152,180,206].map(y=>`<circle cx="100" cy="${y}" r="2.2" fill="#D9DADC"/>`).join("")}<path d="M62,160 L80,160 M120,160 L138,160" stroke="${d}" stroke-width="2.4"/>`;
  }
  const rib = (long) ? `<path d="M52,214 L148,214 L148,${hemY} C120,${hemY+6} 80,${hemY+6} 52,${hemY} Z" fill="${tr}"/>` : "";
  const print = (!back && col.print) ? `<text x="100" y="${t==="tee"?118:124}" text-anchor="middle" font-family="Archivo, 'Arial Black', sans-serif" font-weight="900" font-stretch="120%" font-size="${col.print.length>8?15:20}" letter-spacing="1" fill="${col.ink||'#F2EEE4'}">${col.print}</text>${col.sub?`<text x="100" y="${t==="tee"?132:139}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="7" letter-spacing="2" fill="${col.ink||'#F2EEE4'}">${col.sub}</text>`:""}` : "";
  return `<svg viewBox="0 0 200 250" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".28" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
  <path d="M100,3 C107,3 110,11 103,15 L100,19" fill="none" stroke="#9AA0A8" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M100,18 L40,45 L44,51 L100,26 L156,51 L160,45 Z" fill="#6E4B2E"/>
  ${behind}${sleeves}<path d="${torso}" fill="${c}"/>${rib}${extra}${print}
  <path d="M78,120 C82,160 80,190 76,214 M122,130 C118,170 121,196 124,214" fill="none" stroke="#000" stroke-opacity=".07" stroke-width="2"/>
  <path d="${torso}" fill="url(#${id})"/></svg>`;
}

/* ---------- accessories ---------- */
export function accSVG(p,ci){
  const col=p.colors[ci], c=col.c, d=shade(c,-25), l=shade(c,30), id="as"+(sid++), k=p.kind;
  const metal = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient></defs>`;
  let s="";
  if(k==="tophandle") s=`<path d="M72,62 C72,22 128,22 128,62" fill="none" stroke="${d}" stroke-width="7"/><path d="M38,62 L162,62 L170,144 Q170,152 162,152 L38,152 Q30,152 30,144 Z" fill="${c}"/><path d="M38,62 L162,62 L162,92 Q100,112 38,92 Z" fill="${d}"/><rect x="93" y="94" width="14" height="11" rx="2" fill="#D4AF37"/><path d="M42,70 L158,70" stroke="${l}" stroke-opacity=".4" stroke-dasharray="3 3"/>`;
  if(k==="crossbody") s=`<path d="M48,70 C30,10 170,10 152,70" fill="none" stroke="${d}" stroke-width="3"/><rect x="44" y="66" width="112" height="78" rx="14" fill="${c}"/><path d="M44,80 Q44,66 58,66 L142,66 Q156,66 156,80 L156,104 Q100,124 44,104 Z" fill="${d}"/><circle cx="100" cy="108" r="6" fill="#D4AF37"/>`;
  if(k==="tote") s=`<path d="M62,64 C62,24 88,24 88,64 M112,64 C112,24 138,24 138,64" fill="none" stroke="${d}" stroke-width="6"/><path d="M34,64 L166,64 L156,152 L44,152 Z" fill="${c}"/><path d="M34,64 L166,64 L165,72 L35,72 Z" fill="${d}"/><path d="M60,64 L54,152 M140,64 L146,152" stroke="${d}" stroke-width="2"/>`;
  if(k==="cuban") s=`${metal}<ellipse cx="100" cy="100" rx="66" ry="30" fill="none" stroke="url(#${id})" stroke-width="13"/><ellipse cx="100" cy="100" rx="66" ry="30" fill="none" stroke="${d}" stroke-width="13" stroke-dasharray="7 5" stroke-opacity=".55"/><rect x="152" y="92" width="18" height="14" rx="3" fill="url(#${id})"/>`;
  if(k==="beaded") s=Array.from({length:18},(_,i)=>{const a=i/18*Math.PI*2;return `<circle cx="${(100+64*Math.cos(a)).toFixed(1)}" cy="${(100+28*Math.sin(a)).toFixed(1)}" r="${9+3*Math.sin(a)}" fill="${i%6===0?'#D4AF37':c}" stroke="${d}" stroke-width="1"/>`}).sort((a,b)=>0).join("")+`<ellipse cx="96" cy="94" rx="40" ry="12" fill="#fff" opacity=".08"/>`;
  if(k==="cuff") s=`${metal}<path d="M38,96 C38,62 162,62 162,96 L162,112 C162,80 38,80 38,112 Z" fill="url(#${id})"/><path d="M38,112 C38,140 162,140 162,112 L162,100 C162,128 38,128 38,100 Z" fill="${d}"/>`;
  if(k==="cubanchain") s=`${metal}<path d="M40,40 C40,140 80,150 100,150 C120,150 160,140 160,40" fill="none" stroke="url(#${id})" stroke-width="12"/><path d="M40,40 C40,140 80,150 100,150 C120,150 160,140 160,40" fill="none" stroke="${d}" stroke-width="12" stroke-dasharray="6 4" stroke-opacity=".5"/>`;
  if(k==="rope") s=`${metal}<path d="M40,40 C40,140 80,150 100,150 C120,150 160,140 160,40" fill="none" stroke="url(#${id})" stroke-width="8"/><path d="M40,40 C40,140 80,150 100,150 C120,150 160,140 160,40" fill="none" stroke="${l}" stroke-width="8" stroke-dasharray="2 4"/>`;
  if(k==="pendant") s=`${metal}<path d="M46,30 C46,110 80,122 100,122 C120,122 154,110 154,30" fill="none" stroke="url(#${id})" stroke-width="4"/><circle cx="100" cy="138" r="16" fill="url(#${id})"/><circle cx="100" cy="138" r="10" fill="none" stroke="${d}" stroke-width="2"/><rect x="97" y="118" width="6" height="8" rx="2" fill="url(#${id})"/>`;
  if(k==="bifold") s=`<rect x="36" y="56" width="128" height="86" rx="10" fill="${c}"/><path d="M100,56 L100,142" stroke="${d}" stroke-width="2"/><rect x="44" y="64" width="112" height="70" rx="6" fill="none" stroke="${l}" stroke-opacity=".5" stroke-dasharray="3 3"/><path d="M48,56 L92,56 L92,50 L48,50 Z" fill="#E9E4D8"/>`;
  if(k==="card") s=`<rect x="50" y="52" width="100" height="72" rx="8" fill="${c}"/><path d="M50,72 Q100,84 150,72" fill="none" stroke="${d}" stroke-width="3"/><path d="M60,52 L140,52 L140,44 L60,44 Z" fill="#2A5C9E"/><rect x="56" y="58" width="88" height="60" rx="5" fill="none" stroke="${l}" stroke-opacity=".5" stroke-dasharray="3 3"/>`;
  if(k==="zipw") s=`<rect x="34" y="58" width="132" height="80" rx="12" fill="${c}"/><path d="M40,64 L160,64" stroke="#C9CBD0" stroke-width="3"/><rect x="150" y="60" width="16" height="9" rx="2" fill="#C9CBD0"/>`;
  const lens = col.lens||"#1A1C20";
  if(k==="square") s=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lens}" stop-opacity=".85"/><stop offset="1" stop-color="${lens}"/></linearGradient></defs><path d="M10,70 L28,66 M190,70 L172,66" stroke="${c}" stroke-width="5"/><rect x="26" y="62" width="64" height="44" rx="8" fill="url(#${id})" stroke="${c}" stroke-width="7"/><rect x="110" y="62" width="64" height="44" rx="8" fill="url(#${id})" stroke="${c}" stroke-width="7"/><path d="M90,72 Q100,64 110,72" fill="none" stroke="${c}" stroke-width="6"/><path d="M36,70 L52,70" stroke="#fff" stroke-opacity=".3" stroke-width="3"/>`;
  if(k==="aviator") s=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lens}" stop-opacity=".75"/><stop offset="1" stop-color="${lens}"/></linearGradient></defs><path d="M8,62 L30,60 M192,62 L170,60" stroke="${c}" stroke-width="3"/><path d="M30,60 Q60,54 88,60 Q92,96 66,110 Q36,114 30,88 Z" fill="url(#${id})" stroke="${c}" stroke-width="3"/><path d="M170,60 Q140,54 112,60 Q108,96 134,110 Q164,114 170,88 Z" fill="url(#${id})" stroke="${c}" stroke-width="3"/><path d="M88,62 Q100,56 112,62 M84,56 Q100,50 116,56" fill="none" stroke="${c}" stroke-width="3"/>`;
  if(k==="perfrect"||k==="perfround"||k==="perftall"){
    const cap=col.cap||"#C9A54A", liq=c;
    const gid2=id+"g";
    const defs=`<defs><linearGradient id="${gid2}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".25" stop-color="#fff" stop-opacity=".08"/><stop offset=".8" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient></defs>`;
    if(k==="perfrect") s=`${defs}<rect x="56" y="64" width="88" height="94" rx="10" fill="${liq}" opacity=".9"/><rect x="56" y="64" width="88" height="22" rx="10" fill="#fff" opacity=".22"/><rect x="56" y="64" width="88" height="94" rx="10" fill="url(#${gid2})" stroke="${d}" stroke-opacity=".4"/><rect x="88" y="50" width="24" height="16" rx="2" fill="#D9DADC"/><rect x="80" y="20" width="40" height="32" rx="4" fill="${cap}"/><rect x="74" y="104" width="52" height="26" rx="2" fill="#F4F1EA" opacity=".92"/><text x="100" y="116" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="7" letter-spacing="1.5" fill="#1A1A1A">KNOCKOUT</text><text x="100" y="125" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="5.5" fill="#1A1A1A">N°1 · EAU DE PARFUM</text>`;
    if(k==="perfround") s=`${defs}<circle cx="100" cy="112" r="46" fill="${liq}" opacity=".9"/><circle cx="100" cy="112" r="46" fill="url(#${gid2})" stroke="${d}" stroke-opacity=".4"/><rect x="90" y="54" width="20" height="14" fill="#D9DADC"/><circle cx="100" cy="42" r="16" fill="${cap}"/><text x="100" y="116" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="7" letter-spacing="1.5" fill="#fff" opacity=".9">KNOCKOUT</text>`;
    if(k==="perftall") s=`${defs}<rect x="72" y="52" width="56" height="106" rx="6" fill="${liq}" opacity=".9"/><rect x="72" y="52" width="56" height="106" rx="6" fill="url(#${gid2})" stroke="${d}" stroke-opacity=".4"/><rect x="92" y="40" width="16" height="14" fill="#D9DADC"/><rect x="86" y="8" width="28" height="34" rx="3" fill="${cap}"/><path d="M80,140 L120,140" stroke="#fff" stroke-opacity=".6"/><text x="100" y="134" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="6.5" letter-spacing="1.2" fill="#fff" opacity=".9">KNOCKOUT</text>`;
  }
  if(k==="oval") s=`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lens}" stop-opacity=".8"/><stop offset="1" stop-color="${lens}"/></linearGradient></defs><path d="M12,74 L30,72 M188,74 L170,72" stroke="${c}" stroke-width="5"/><ellipse cx="60" cy="84" rx="32" ry="22" fill="url(#${id})" stroke="${c}" stroke-width="6"/><ellipse cx="140" cy="84" rx="32" ry="22" fill="url(#${id})" stroke="${c}" stroke-width="6"/><path d="M92,80 Q100,72 108,80" fill="none" stroke="${c}" stroke-width="5"/>`;
  return `<svg viewBox="0 0 200 170" aria-hidden="true">${s}<ellipse cx="100" cy="164" rx="60" ry="4" fill="#000" opacity=".08"/></svg>`;
}

/* ---------- watches (hands show the real time) ---------- */
export function watchSVG(w,ci,strapName){
  const col=w.colors[ci], id="ws"+(sid++), strap=strapName||w.sizes[0];
  const cs=w.caseC, dl=col.c, ix=col.ix||"#F2F2F2", st=w.strapC||"#3A2A1E";
  let band="";
  const top="M72,6 L128,6 L125,92 L75,92 Z", bot="M75,208 L125,208 L128,294 L72,294 Z";
  if(strap==="Steel"){ band=`<path d="${top}" fill="${cs}"/><path d="${bot}" fill="${cs}"/>${[16,34,52,70,226,244,262,280].map(y=>`<path d="M74,${y} L126,${y}" stroke="${shade(cs.startsWith('#')?cs:'#C9CCD2',-30)}" stroke-width="2"/>`).join("")}<path d="M90,6 L90,92 M110,6 L110,92 M90,208 L90,294 M110,208 L110,294" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`; }
  else if(strap==="Rubber"){ band=`<path d="${top}" fill="#1D1E22"/><path d="${bot}" fill="#1D1E22"/>${[20,40,60,240,260,280].map(y=>`<path d="M80,${y} L120,${y}" stroke="#2E3036" stroke-width="5" stroke-linecap="round"/>`).join("")}`; }
  else { band=`<path d="${top}" fill="${st}"/><path d="${bot}" fill="${st}"/><path d="M78,8 L80,92 M122,8 L120,92 M80,208 L78,292 M120,208 L122,292" stroke="#E9DCC6" stroke-opacity=".6" stroke-dasharray="3 3"/>${[230,248,266].map(y=>`<circle cx="100" cy="${y}" r="2.6" fill="#1A120C"/>`).join("")}`; }
  const ticks = Array.from({length:12},(_,i)=>{const a=i*30, maj=i%3===0;return `<path d="M100,${maj?104:106} L100,${maj?116:112}" stroke="${ix}" stroke-width="${maj?4:2}" transform="rotate(${a} 100 150)"/>`}).join("");
  const bez = w.bezel ? (w.bezel2
      ? `<path d="M100,92 A58,58 0 0 1 100,208" fill="none" stroke="${w.bezel}" stroke-width="10"/><path d="M100,208 A58,58 0 0 1 100,92" fill="none" stroke="${w.bezel2}" stroke-width="10"/>`
      : `<circle cx="100" cy="150" r="58" fill="none" stroke="${w.bezel}" stroke-width="10"/>`) + Array.from({length:12},(_,i)=>`<circle cx="100" cy="94" r="1.6" fill="#E9E9E9" transform="rotate(${i*30} 100 150)"/>`).join("") : "";
  const subs = w.chrono ? [[78,150],[122,150],[100,174]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10" fill="${col.sub||shade(dl.startsWith('#')?dl:'#222222',-20)}" stroke="${ix}" stroke-opacity=".5"/>`).join("") : "";
  const date = w.date ? `<rect x="126" y="144" width="14" height="12" rx="1.5" fill="#F4F4F2"/><text x="133" y="153.5" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8" fill="#111">${new Date().getDate()}</text>` : "";
  return `<svg viewBox="0 0 200 300" class="watch" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  ${band}<rect x="70" y="84" width="60" height="16" rx="4" fill="${cs}"/><rect x="70" y="200" width="60" height="16" rx="4" fill="${cs}"/>
  <rect x="160" y="143" width="10" height="14" rx="2" fill="${cs}"/>
  <circle cx="100" cy="150" r="64" fill="${cs}"/>${bez}<circle cx="100" cy="150" r="${w.bezel?52:56}" fill="${dl}"/>${ticks}${subs}${date}
  <text x="100" y="128" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="7" letter-spacing="1.5" fill="${ix}" opacity=".85">KNOCKOUT</text>
  <g class="hh"><path d="M100,152 L100,122" stroke="${ix}" stroke-width="5" stroke-linecap="round"/></g>
  <g class="mh"><path d="M100,152 L100,108" stroke="${ix}" stroke-width="3.4" stroke-linecap="round"/></g>
  <g class="sh"><path d="M100,160 L100,104" stroke="${w.acc||'#D3262E'}" stroke-width="1.4"/></g>
  <circle cx="100" cy="150" r="3.4" fill="${w.acc||'#D3262E'}"/>
  <circle cx="100" cy="150" r="64" fill="url(#${id})"/></svg>`;
}
export function setHands(root){
  const d=new Date(), s=d.getSeconds(), m=d.getMinutes()+s/60, h=(d.getHours()%12)+m/60;
  root.querySelectorAll("svg.watch").forEach(svg=>{
    svg.querySelector(".hh")?.setAttribute("transform",`rotate(${h*30} 100 150)`);
    svg.querySelector(".mh")?.setAttribute("transform",`rotate(${m*6} 100 150)`);
    svg.querySelector(".sh")?.setAttribute("transform",`rotate(${s*6} 100 150)`);
  });
}

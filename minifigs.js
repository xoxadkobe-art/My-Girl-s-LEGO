// Minifigures come from the free Rebrickable API. Each visitor enters their own key once.
const FIG_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffcf00" stroke="#191919" d="M10 2h4v2h2v6H8V4h2zM7 11h10l3 6-2 1-2-3v3H8v-3l-2 3-2-1zM8 19h3.5v4H8zm4.500 0H16v4h-3.5z"/></svg>';
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let figKey=store.get('rbKey')||'', figCache={}, figBusy=false, figError='';
try{figCache=JSON.parse(store.get('figs'))||{}}catch(e){}
const figQueue=[];

function setFigKey(){const k=prompt('Paste your free Rebrickable API key (rebrickable.com → Settings → API):',figKey);if(k===null)return;figKey=k.trim();figError='';store.set('rbKey',figKey);figQueue.length=0;document.querySelectorAll('.figs').forEach(paint);countFigs()}

function want(n){if(figKey&&!figError&&!figCache[n]&&!figQueue.includes(n)){figQueue.push(n);runQueue()}}

async function runQueue(){if(figBusy)return;figBusy=true;
 while(figQueue.length&&!figError){const n=figQueue[0];
  try{const r=await fetch(`https://rebrickable.com/api/v3/lego/sets/${encodeURIComponent(n)}/minifigs/?page_size=100&key=${encodeURIComponent(figKey)}`);
   if(r.status===429){await new Promise(x=>setTimeout(x,5000));continue}
   if(r.status===401||r.status===403)figError='Rebrickable rejected the key. Use “Minifigure key” to fix it.';
   else if(r.ok||r.status===404){const list=r.ok?(await r.json()).results:[];figCache[n]=list.map(f=>({name:f.set_name,qty:f.quantity,img:f.set_img_url}));store.set('figs',JSON.stringify(figCache))}
   else figError='Rebrickable is not responding. Reload to try again.';
  }catch(e){figError='Could not reach Rebrickable. Check your connection and reload.'}
  figQueue.shift();document.querySelectorAll('.figs').forEach(el=>{if(el.dataset.set===n||figError)paint(el)});countFigs();
  await new Promise(x=>setTimeout(x,1100));
 }
 figBusy=false}

function paint(el){const list=figCache[el.dataset.set];
 if(!list){el.innerHTML=`<button class="figbtn" title="${esc(figError||(figKey?'Loading minifigures…':'Add your key to see minifigures'))}">${FIG_ICON}</button>`;return}
 const shown=list.slice(0,list.length>3?2:3);
 el.innerHTML=shown.map(f=>`<button class="figbtn" title="${esc(f.name)} × ${f.qty}">${f.img?`<img src="${esc(f.img)}" alt="${esc(f.name)}" loading="lazy">`:FIG_ICON}</button>`).join('')+(list.length>3?`<button class="figbtn" title="Show all minifigures">+${list.length-2}</button>`:'')}

function showFigs(n){const list=figCache[n];if(!list){if(!figKey||figError)setFigKey();return}
 showDialog(`<div class="dialoghead"><h3>Minifigures in ${esc(n)}</h3><button class="secondary small" onclick="closeDialog()">✕</button></div><div class="figlist">${list.map(f=>`<div>${f.img?`<img src="${esc(f.img)}" alt="">`:''}<b>${esc(f.name)}</b><br>Quantity: ${f.qty}</div>`).join('')}</div>`)}

document.addEventListener('click',e=>{const b=e.target.closest('.figbtn');if(b)showFigs(b.parentElement.dataset.set)});

// Put the minifigure strip beside every set picture
const setPhoto=photo;
photo=(s,cls)=>`<div class="withfigs">${setPhoto(s,cls)}<div class="figs" data-set="${esc(s.setNumber)}"></div></div>`;

// Only look up sets that scroll into view
const seen=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){want(e.target.dataset.set);seen.unobserve(e.target)}}));
new MutationObserver(()=>document.querySelectorAll('.figs:empty').forEach(el=>{paint(el);seen.observe(el)})).observe(document.body,{childList:true,subtree:true});

// Dashboard total for owned sets
document.querySelector('.stats').insertAdjacentHTML('beforeend','<div class="stat"><label><i class="dot"></i>Minifigures owned</label><strong id="statFigs">–</strong></div>');
function countFigs(){const ids=[...owned.keys()],done=ids.filter(n=>figCache[n]);
 const total=done.reduce((t,n)=>t+figCache[n].reduce((a,f)=>a+f.qty,0),0);
 $('statFigs').textContent=done.length===ids.length?fmt(total):done.length?fmt(total)+'+':'–';
 $('statFigs').title=figError||(figKey?'':'Add your Rebrickable key to count minifigures')}
const dashFigs=renderDashboard;
renderDashboard=function(){dashFigs();owned.forEach((s,n)=>want(n));countFigs()};

document.querySelector('.topright').insertAdjacentHTML('beforeend','<button class="secondary small" onclick="setFigKey()">Minifigure key</button>');

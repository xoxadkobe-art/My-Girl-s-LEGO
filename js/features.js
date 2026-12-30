const KEYS=FIELDS.map(f=>f[1]),blank=v=>/^\s*(unknown|not available|n\/a)?\s*$/i.test(v??'');
const fix=s=>{if(s.pieceCount==='0'||s.pieceCount===0)s.pieceCount='Unknown';return s};
CATALOGUE.forEach(fix);
const byNum=new Map(CATALOGUE.map(s=>[s.setNumber,s])),year=s=>(String(s.releaseDate).match(/(19|20)\d\d/)||[''])[0];
let total=0;const dirs={explore:1,collection:1,wishlist:1};
function merge(s){const c=byNum.get(s.setNumber);if(c)Object.assign(c,s);else{CATALOGUE.push(s);byNum.set(s.setNumber,s)}}
async function init(){try{db=await openDB();const saved=await all('catalogue'),mine=saved.filter(s=>s.custom);
 if(saved.length>mine.length){const st=tx('catalogue','readwrite');st.clear();mine.forEach(s=>st.put(s))}
 mine.forEach(s=>merge({...s}));controls();await refresh();$('dbstatus').textContent='● Saved on this device'}catch(e){$('dbstatus').textContent='Database error';console.error(e)}}
async function refresh(){const load=async n=>new Map((await all(n)).map(x=>{const c=byNum.get(x.setNumber)||{};KEYS.forEach(k=>{if(blank(x[k])&&!blank(c[k]))x[k]=c[k]});return[x.setNumber,fix(x)]}));
 owned=await load('owned');wishlist=await load('wishlist');renderDashboard();renderExplore();renderCollection();renderWishlist();
 $('ownedBadge').textContent=owned.size?`(${owned.size})`:'';$('wishBadge').textContent=wishlist.size?`(${wishlist.size})`:''}
const dash=renderDashboard;
renderDashboard=function(){dash();const n=[...owned.values()].filter(s=>!parseInt(s.pieceCount)).length;$('pieceNote').textContent=n?`Piece total excludes ${n} owned set(s) with an unknown count.`:''};
function view(rows,tab){const q=$(tab+'Search').value,y=$(tab+'Year').value,f=tab==='wishlist'?'all':$(tab+'Filter').value,k=$(tab+'Sort').value,d=dirs[tab];
 const val=s=>k==='year'?year(s):k==='pieces'?String(parseInt(s.pieceCount)||''):String(s[k==='number'?'setNumber':'setName']);
 return rows.filter(s=>matches(s,q)&&(!y||year(s)===y)&&(f==='all'||(f==='available'?isAvailable(s):f==='retired'?isRetired(s):blank(s.availability))))
 .sort((a,b)=>{const i=val(a),j=val(b);return !i||!j?(!i)-(!j):d*i.localeCompare(j,undefined,{numeric:true,sensitivity:'base'})})}
function renderExplore(){const rows=view(CATALOGUE,'explore');total=rows.length;explorePage=Math.min(explorePage,Math.max(0,Math.ceil(total/pageSize)-1));const start=explorePage*pageSize;
 $('exploreResults').innerHTML=total?rows.slice(start,start+pageSize).map(s=>{const n=esc(s.setNumber);return `<div class="setrow">${photo(s)}<div class="setmain"><div class="setname">${esc(s.setName)}</div><div class="setmeta">${n} · ${esc(s.releaseDate)} · ${esc(s.pieceCount)} pieces · ${esc(s.availability)}</div></div><div class="setactions"><button class="secondary small" onclick="details('${n}')">Details</button>${owned.has(s.setNumber)?'<button class="secondary small" disabled>✓ Owned</button>':`<button class="primary small" onclick="addOwned('${n}')">+ Own</button>${wishlist.has(s.setNumber)?'':`<button class="secondary small" onclick="addWish('${n}')">♡</button>`}`}</div></div>`}).join(''):'<div class="empty"><b>No matching LEGO sets found</b>Try a different search or filter.</div>';
 $('exploreCount').textContent=total?`${fmt(start+1)}–${fmt(Math.min(start+pageSize,total))} of ${fmt(total)} results`:'0 results'}
function pageExplore(n){explorePage=Math.max(0,explorePage+n);renderExplore()}
function grid(tab,map,msg){const rows=view([...map.values()],tab);$(tab+'Results').innerHTML=rows.length?rows.map(s=>card(s,false)).join(''):`<div class="empty" style="grid-column:1/-1"><b>${map.size?'No matching sets':msg}</b></div>`}
function renderCollection(){grid('collection',owned,'Your collection is empty')}
function renderWishlist(){grid('wishlist',wishlist,'Your wishlist is empty')}
card=(orig=>(s,a)=>orig(s,a).replace(/<div class="muted" style="font-size:11px">.*?<\/div>/,''))(card);
async function addOwned(n){if(owned.has(n))return;const s=wishlist.get(n)||byNum.get(n);if(!s)return;await put('owned',{...s,addedAt:Date.now()});await del('wishlist',n);await refresh()}
async function removeSet(n,store){const old=(store==='owned'?owned:wishlist).get(n);await del(store,n);await refresh();const u=$('undo');u.textContent='Set removed. ';const b=document.createElement('button');b.className='yellow small';b.textContent='Undo';b.onclick=async()=>{await put(store,old);u.style.display='none';await refresh()};u.append(b);u.style.display='block';clearTimeout(u.t);u.t=setTimeout(()=>u.style.display='none',7000)}
function backup(maps,name){const rows=maps.flatMap(([m,l])=>[...m.values()].map(s=>[...KEYS.map(k=>s[k]),l,s.addedAt?new Date(s.addedAt).toISOString():'']));
 download(name,'\ufeff'+[[...FIELDS.map(f=>f[0]),'List','Added'],...rows].map(r=>r.map(csvEscape).join(',')).join('\r\n'))}
function exportData(){backup([[owned,'Collection'],[wishlist,'Wishlist']],'brickfolio-backup.csv')}
function exportList(w){backup([w==='collection'?[owned,'Collection']:[wishlist,'Wishlist']],`brickfolio-${w}.csv`)}
const norm=x=>String(x).toLowerCase().replace(/[^a-z]/g,'');
const ALIAS={setnumber:'setNumber',setno:'setNumber',setnum:'setNumber',setname:'setName',name:'setName',retirementdate:'retirementDate',releasedateoryear:'releaseDate',releasedate:'releaseDate',releaseyear:'releaseDate',year:'releaseDate',availability:'availability',manufacturer:'manufacturer',piecescount:'pieceCount',piececount:'pieceCount',pieces:'pieceCount',recommendedage:'recommendedAge',agerange:'recommendedAge',list:'list',added:'added'};
function toObjects(g){const h=g.findIndex(r=>r.some(c=>ALIAS[norm(c)]==='setNumber'));if(h<0)return[];const head=g[h].map(c=>ALIAS[norm(c)]);
 return g.slice(h+1).map(r=>{const s={};head.forEach((k,i)=>{const v=String(r[i]??'').trim();if(k&&v)s[k]=v});return s}).filter(s=>s.setNumber)}
$('importFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const rows=toObjects(parseCSV(await f.text()));if(!rows.length)return alert('No sets found. The file needs a “Set Number” column.');
 for(const r of rows){const{list,added,...v}=r,to=/wish/i.test(list||f.name)?'wishlist':'owned',s={...byNum.get(v.setNumber),...v};KEYS.forEach(k=>s[k]??='Not Available');s.addedAt=Date.parse(added)||Date.now();await put(to,s);await del(to==='owned'?'wishlist':'owned',s.setNumber)}
 await refresh();alert(`Restored ${rows.length} entries.`)});
function xlsxLib(){return window.XLSX?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=res;s.onerror=rej;document.head.append(s)})}
$('setFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{let grids;
 if(/\.csv$/i.test(f.name))grids=[parseCSV(await f.text())];else{await xlsxLib();const wb=XLSX.read(await f.arrayBuffer(),{cellDates:true});grids=wb.SheetNames.map(n=>XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false,dateNF:'yyyy-mm-dd'}))}
 const rows=grids.flatMap(toObjects);if(!rows.length)return alert('No sets found. The file needs a “Set Number” column.');
 const out=rows.map(({list,added,...v})=>{Object.keys(v).forEach(k=>{if(blank(v[k])||(k==='pieceCount'&&v[k]==='0'))delete v[k]});if(v.pieceCount)v.pieceCount=v.pieceCount.replace(/,/g,'');const s={...byNum.get(v.setNumber),...v,custom:true};KEYS.forEach(k=>s[k]||=k==='availability'?'Unknown':'Not Available');return fix(s)});
 const st=tx('catalogue','readwrite');out.forEach(s=>st.put(s));await new Promise((res,rej)=>{st.transaction.oncomplete=res;st.transaction.onerror=rej});out.forEach(s=>merge({...s}));years();await refresh();alert(`Imported ${out.length} rows.`)}catch(err){alert('That file could not be imported.')}});
function years(){const list=[...new Set(CATALOGUE.map(year).filter(Boolean))].sort().reverse();Object.keys(dirs).forEach(t=>{const el=$(t+'Year'),v=el.value;el.innerHTML='<option value="">All years</option>'+list.map(y=>`<option>${y}</option>`).join('');el.value=v})}
function controls(){const bar=t=>$(t+'Search').closest('.toolbar'),make=(tag,id,html)=>{const el=document.createElement(tag);el.id=id;el.innerHTML=html||'';if(tag==='select')el.className='field';return el};
 bar('wishlist').append(make('select','wishlistSort','<option value="name">Sort: Set name</option><option value="number">Set number</option><option value="year">Release year</option><option value="pieces">Piece count</option>'));
 bar('collection').append(make('select','collectionFilter',$('exploreFilter').innerHTML));
 const renders={explore:renderExplore,collection:renderCollection,wishlist:renderWishlist};
 for(const t in dirs){bar(t).append(make('select',t+'Year'));const b=make('button',t+'Dir','A→Z / low→high');b.className='secondary';b.onclick=()=>{dirs[t]*=-1;b.textContent=dirs[t]>0?'A→Z / low→high':'Z→A / high→low';explorePage=0;renderers()};bar(t).append(b);
  const renderers=()=>renders[t]();let timer;bar(t).addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{explorePage=0;renderers()},250)})}
 years();
 const top=document.querySelector('.topright'),btn=(text,fn)=>{const b=document.createElement('button');b.className='secondary small';b.textContent=text;b.onclick=fn;top.append(b);return b};
 btn('Import set database',()=>$('setFile').click());btn('Restore backup',()=>$('importFile').click());
 let pics=true;try{pics=localStorage.getItem('pics')!=='0'}catch(e){}
 const p=btn('',()=>{pics=!pics;show();try{localStorage.setItem('pics',pics?'1':'0')}catch(e){}}),show=()=>{document.body.classList.toggle('nopics',!pics);p.textContent=pics?'Hide pictures':'Show pictures'};show();
 top.style.flexWrap='wrap';const note=make('p','pieceNote');note.className='muted';document.querySelector('.stats').after(note)}
init();

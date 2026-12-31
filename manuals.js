// Building instructions: LEGO links, your own links and uploaded PDFs, stored in IndexedDB on this device.
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const STATES=['Not Yet Checked','Available','Unavailable','Link Broken'];
let mdb;
const manualDB=()=>mdb||(mdb=new Promise((res,rej)=>{const r=indexedDB.open('brickfolio-manuals',1);r.onupgradeneeded=()=>r.result.createObjectStore('sets',{keyPath:'setNumber'});r.onsuccess=()=>res(r.result);r.onerror=()=>{mdb=null;rej(r.error)}}));
async function getRec(n){const d=await manualDB();return new Promise((res,rej)=>{const r=d.transaction('sets').objectStore('sets').get(n);r.onsuccess=()=>res(r.result||{setNumber:n,status:'',books:[]});r.onerror=()=>rej(r.error)})}
async function saveRec(rec){const d=await manualDB();return new Promise((res,rej)=>{const t=d.transaction('sets','readwrite');t.objectStore('sets').put(rec);t.oncomplete=res;t.onabort=t.onerror=()=>rej(t.error)})}
const statusOf=r=>r.status||(r.books.some(b=>b.file)?'Available':STATES[0]);
const legoURL=n=>'https://www.lego.com/en-us/service/building-instructions/'+encodeURIComponent(n.replace(/-\d+$/,''));
const ext=(href,text,cls='secondary')=>`<a href="${esc(href)}" target="_blank" rel="noopener"><button class="${cls} small" tabindex="-1">${text}</button></a>`;
let current=null, fileURLs=[];

async function showManuals(n){const box=$('manuals');if(!box||box.dataset.set!==n)return;
 let rec;try{rec=await getRec(n)}catch(e){box.textContent='Manual storage is unavailable. Private browsing can block it.';return}
 current=rec;fileURLs.forEach(URL.revokeObjectURL);fileURLs=[];
 const s=byNum.get(n)||{},status=statusOf(rec);
 const books=rec.books.map((b,i)=>{let href=b.url;if(b.file){href=URL.createObjectURL(b.file);fileURLs.push(href)}
  return `<div class="book"><b>${esc(b.name)}</b><br>Language: ${esc(b.lang)} · Format: PDF · Source: ${b.file?'Uploaded by you':esc(new URL(b.url).hostname)}<div class="row"><button class="primary small" onclick="openViewer(${i})">View Instructions</button>${ext(href,'Open in New Tab')}${b.file?`<a href="${href}" download="${esc(n+' '+b.name)}.pdf"><button class="secondary small" tabindex="-1">Download PDF</button></a>`:ext(href,'Download PDF')}<label class="secondary small">Replace PDF <input type="file" accept="application/pdf" onchange="addPDF(this.files[0],${i})"></label><button class="danger small" onclick="removeBook(${i})">Remove</button></div></div>`}).join('');
 box.innerHTML=`<h3>Building Instructions</h3><div>${esc(n)} · ${esc(s.setName)}<br>Instruction manuals saved: ${rec.books.length}</div><div class="row">Manual availability: <select onchange="setStatus(this.value)">${STATES.map(x=>`<option${x===status?' selected':''}>${x}</option>`).join('')}</select></div>
 ${books||'<p>No manual saved yet. Get the PDF from LEGO, then upload it here to read it inside Brickfolio.</p>'}
 <div class="row">${ext(legoURL(n),'Find on LEGO.com','yellow')}${ext('https://rebrickable.com/sets/'+encodeURIComponent(n)+'/','Check Rebrickable')}</div>
 <div class="row"><input id="bookName" placeholder="Booklet name, e.g. Book 2"><input id="bookLang" placeholder="Language" value="Not specified"></div>
 <div class="row"><label>Upload PDF <input type="file" accept="application/pdf" multiple onchange="addPDF(this.files)"></label></div>
 <div class="row"><input id="bookURL" type="url" placeholder="Or paste a direct PDF link (https://…)"><button class="secondary small" onclick="addLink()">Save link</button></div>`}

async function commit(rec){try{await saveRec(rec);navigator.storage?.persist?.()}catch(e){alert('Could not save. This device may be out of storage space.')}showManuals(rec.setNumber)}
const newBook=(name,i)=>({name:$('bookName').value.trim()||name||`Booklet ${i}`,lang:$('bookLang').value.trim()||'Not specified'});
async function addPDF(files,at){const rec=current,list=files instanceof File?[files]:[...files];
 for(const f of list){if(await f.slice(0,5).text()!=='%PDF-'){alert(f.name+' is not a PDF.');continue}
  const old=rec.books[at],b=old?{name:old.name,lang:old.lang,file:f}:{...newBook(f.name.replace(/\.pdf$/i,''),rec.books.length+1),file:f};
  if(old)rec.books[at]=b;else rec.books.push(list.length>1?{...b,name:f.name.replace(/\.pdf$/i,'')}:b)}
 rec.status='';await commit(rec)}
async function addLink(){let u;try{u=new URL($('bookURL').value.trim())}catch(e){}if(!u||u.protocol!=='https:')return alert('Paste a full link that starts with https://');
 current.books.push({...newBook('',current.books.length+1),url:u.href});current.status='';await commit(current)}
async function removeBook(i){if(!confirm('Remove this manual from Brickfolio?'))return;current.books.splice(i,1);current.status='';await commit(current)}
async function setStatus(v){current.status=v;await commit(current)}

const loadPDFJS=()=>window.pdfjsLib?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=PDFJS+'pdf.min.js';s.onload=()=>{pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';res()};s.onerror=()=>{s.remove();rej()};document.head.append(s)});

async function openViewer(i){const rec=current,b=rec.books[i],href=b.file?URL.createObjectURL(b.file):b.url;
 const v=document.createElement('div');v.className='viewer';
 v.innerHTML=`<div class="row"><b>${esc(b.name)}</b><button class="secondary small" data-a="full">Full screen</button>${ext(href,'Open original PDF')}${b.file?`<a href="${href}" download="${esc(b.name)}.pdf"><button class="secondary small">Download PDF</button></a>`:ext(href,'Download PDF')}<button class="yellow small" data-a="close">Close</button></div><div class="pages"><p>Loading manual…</p><canvas></canvas></div><div class="row"><button class="secondary" data-a="prev">‹ Previous</button><span aria-live="polite"></span><button class="secondary" data-a="next">Next ›</button><button class="secondary" data-a="out" aria-label="Zoom out">−</button><button class="secondary" data-a="in" aria-label="Zoom in">+</button></div>`;
 document.body.append(v);
 const area=v.querySelector('.pages'),canvas=v.querySelector('canvas'),note=v.querySelector('p'),count=v.querySelector('span');
 let pdf,task,num=1,zoom=1,pinch=0,ratio=1,closed=false;
 async function draw(){if(!pdf||closed)return;const page=await pdf.getPage(num);task?.cancel();
  const base=page.getViewport({scale:1}),view=page.getViewport({scale:(area.clientWidth-12)/base.width*zoom});
  const d=Math.min(devicePixelRatio||1,2,Math.sqrt(12e6/(view.width*view.height))); // stay within iOS canvas limits
  canvas.width=view.width*d;canvas.height=view.height*d;canvas.style.width=view.width+'px';canvas.style.height=view.height+'px';
  task=page.render({canvasContext:canvas.getContext('2d'),viewport:view,transform:[d,0,0,d,0,0]});task.promise.catch(()=>{});count.textContent=`Page ${num} of ${pdf.numPages}`}
 const setZoom=z=>{zoom=Math.min(5,Math.max(.5,z));draw()};
 const go=k=>{if(!pdf)return;num=Math.min(pdf.numPages,Math.max(1,num+k));area.scrollTo(0,0);draw()};
 const close=()=>{closed=true;pdf?.destroy();v.remove();removeEventListener('keydown',keys);removeEventListener('resize',draw);if(document.fullscreenElement)document.exitFullscreen();if(b.file)setTimeout(()=>URL.revokeObjectURL(href),60000)};
 const keys=e=>({ArrowLeft:()=>go(-1),ArrowRight:()=>go(1),Escape:close})[e.key]?.();
 const acts={close,prev:()=>go(-1),next:()=>go(1),in:()=>setZoom(zoom*1.25),out:()=>setZoom(zoom/1.25),full:()=>document.fullscreenElement?document.exitFullscreen():v.requestFullscreen?.()};
 v.onclick=e=>acts[e.target.closest('[data-a]')?.dataset.a]?.();
 if(!v.requestFullscreen)v.querySelector('[data-a=full]').remove(); // iPhone: the viewer already fills the screen
 addEventListener('keydown',keys);addEventListener('resize',draw);
 const gap=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 area.addEventListener('touchstart',e=>{if(e.touches.length===2){pinch=gap(e.touches);ratio=1}},{passive:true});
 area.addEventListener('touchmove',e=>{if(pinch&&e.touches.length===2){e.preventDefault();ratio=gap(e.touches)/pinch;canvas.style.transform=`scale(${ratio})`}},{passive:false});
 area.addEventListener('touchend',()=>{if(!pinch)return;pinch=0;canvas.style.transform='';setZoom(zoom*ratio)});
 try{await loadPDFJS();const source=b.file?{data:await b.file.arrayBuffer()}:{url:b.url};pdf=await pdfjsLib.getDocument({...source,isEvalSupported:false}).promise;
  if(closed)return pdf.destroy();note.remove();await draw();if(!b.file&&!rec.status){rec.status='Available';await commit(rec)}
 }catch(e){canvas.remove();note.textContent=b.file?'The viewer could not load this file. Use “Open original PDF”.':'This site does not allow the PDF to be shown here, or the link is broken. Use “Open original PDF”. If it opens, download it and upload it to read it here.';v.querySelectorAll('.row:last-child button').forEach(x=>x.disabled=true)}}

// Add the section to the Details window
const setDetails=details;
details=function(n){setDetails(n);const d=document.querySelector('#dialogHost .dialog');if(!d)return;const box=document.createElement('section');box.id='manuals';box.className='manuals';box.dataset.set=n;d.querySelector('.dialogactions').before(box);showManuals(n)};
// Collection and Wishlist cards get a Details button too
const baseCard=card;
card=(s,a)=>baseCard(s,a).replace(/<\/div><\/article>$/,`<button class="secondary small" onclick="details('${esc(s.setNumber)}')">Details and instructions</button></div></article>`);

// Bulk import: choose a folder, match each PDF to a set by folder or file name, confirm, then save.
let bulk=[];
function findSet(path){const parts=path.split('/');if(parts.length>1)parts.shift(); // skip the chosen folder itself
 for(const part of parts.reverse())for(const t of part.replace(/\.pdf$/i,'').match(/(?<![A-Za-z\d])\d{3,6}(-\d+)?(?![A-Za-z\d])/g)||[]){
  const n=byNum.has(t)?t:byNum.has(t+'-1')?t+'-1':'';if(n)return n}
 return''}
const picker=(folder)=>{const i=document.createElement('input');i.type='file';i.multiple=true;i.accept='application/pdf,.pdf';if(folder)i.webkitdirectory=true;i.onchange=()=>preview([...i.files]);i.click()};
function preview(files){const pdfs=files.filter(f=>/\.pdf$/i.test(f.name));
 bulk=pdfs.map(f=>({f,n:findSet(f.webkitRelativePath||f.name)}));const ok=bulk.filter(x=>x.n),no=bulk.filter(x=>!x.n);
 showDialog(`<div class="dialoghead"><h3>Import manuals</h3><button class="secondary small" onclick="closeDialog()">✕</button></div><p>${ok.length} of ${pdfs.length} PDFs matched a set. Check the matches before saving.</p>
 ${ok.map(x=>`<div class="book"><b>${esc(x.n)}</b> ${esc(byNum.get(x.n).setName)}<br>${esc(x.f.webkitRelativePath||x.f.name)}</div>`).join('')}
 ${no.length?`<h4>Not matched (these will be skipped)</h4>${no.map(x=>`<div class="book">${esc(x.f.webkitRelativePath||x.f.name)}</div>`).join('')}`:''}
 <div class="dialogactions"><button class="secondary" onclick="closeDialog()">Cancel</button>${ok.length?'<button class="primary" onclick="saveBulk(this)">Save matched manuals</button>':''}</div>`)}
async function saveBulk(btn){btn.disabled=true;let saved=0,skipped=0,failed=0;
 for(const{f,n}of bulk.filter(x=>x.n)){btn.textContent=`Saving ${saved+skipped+failed+1}…`;
  try{if(await f.slice(0,5).text()!=='%PDF-'){failed++;continue}
   const rec=await getRec(n);if(rec.books.some(b=>b.file&&b.file.name===f.name&&b.file.size===f.size)){skipped++;continue}
   rec.books.push({name:f.name.replace(/\.pdf$/i,''),lang:'Not specified',file:f});rec.status='';await saveRec(rec);saved++}catch(e){failed++}}
 navigator.storage?.persist?.();closeDialog();alert(`Saved ${saved}. Already there: ${skipped}. Failed: ${failed}.${failed?' Failures can mean a damaged file or full storage.':''}`)}
for(const[text,folder]of[['Import manuals folder',true],['Import manual files',false]]){const b=document.createElement('button');b.className='secondary small';b.textContent=text;b.onclick=()=>picker(folder);document.querySelector('.topright').append(b)}

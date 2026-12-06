(() => {
// music: switch the featured track
const tracksEl=document.getElementById('tracks');
if(tracksEl){
const T=JSON.parse(tracksEl.textContent),$=id=>document.getElementById(id),trk=$('trk'),fc=$('fcover'),fi=$('finfo'),pad=n=>String(n).padStart(2,'0');
function fill(i){const t=T[i],im=document.createElement('img');im.src=t.image;im.alt=t.title;im.style.objectPosition=t.focus;fc.replaceChildren(im);$('fno').textContent='No. '+pad(i+1)+' / '+pad(T.length);$('fkind').textContent=t.kind;$('ftitle').textContent=t.title;$('fdesc').textContent=t.desc;[...trk.children].forEach((b,j)=>b.classList.toggle('on',j==i))}
[...trk.children].forEach((b,i)=>{b.onclick=()=>{fi.classList.add('sw');setTimeout(()=>{fill(i);fi.classList.remove('sw')},450)}});
const w=$('wave');for(let i=0;i<64;i++){const e=document.createElement('i');e.style.setProperty('--h',20+Math.abs(Math.sin(i*.45)*Math.cos(i*.13))*80);e.style.setProperty('--dl',(i%9)*-.3+'s');w.appendChild(e)}
}
// headlines: reveal line by line
document.querySelectorAll('section h2').forEach(x=>{x.classList.remove('rv');x.classList.add('hl');x.innerHTML=x.innerHTML.split(/<br\s*\/?>/).map((t,i)=>`<span class="ln" style="--i:${i}"><span>${t}</span></span>`).join('')});
// content blocks: children follow one another
['.it .l:not(.note)','.it .r:not(.pic)','.big','.ev','.card','.list','.paper','.pc','.tags','.st','.fg>div','.sg article','.head>div'].forEach(s=>document.querySelectorAll(s).forEach(b=>{let i=0;[...b.children].forEach(c=>{if(['rv','mask','hl','imgs'].some(k=>c.classList.contains(k)))return;c.classList.add('rv');c.style.setProperty('--d',(.12+i++*.11).toFixed(2)+'s')})}));
const RV=[...document.querySelectorAll('.rv,.mask,.it,.hl')];
const reveal=e=>e.classList.add('in');
let io=null;
if('IntersectionObserver' in window){io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){reveal(e.target);io.unobserve(e.target)}}),{threshold:.15,rootMargin:'0px 0px -6% 0px'});RV.forEach(e=>io.observe(e))}
// fallback: reveal by position (works in iframes, previews, import tools, full-page screenshots)
function chk(){const h=innerHeight||document.documentElement.clientHeight;RV.forEach(e=>{if(!e.classList.contains('in')&&e.getBoundingClientRect().top<h*.94)reveal(e)})}
addEventListener('scroll',chk,{passive:true});addEventListener('resize',chk);addEventListener('load',()=>setTimeout(chk,600));setTimeout(chk,1500);
// last resort: browsers without IntersectionObserver show everything
if(!io)RV.forEach(reveal);
// timeline progress + gentle hero parallax
const tl=document.getElementById('tl');
function sc(){if(!tl)return;const r=tl.getBoundingClientRect(),h=innerHeight;tl.style.setProperty('--p',Math.min(1,Math.max(0,(h*.6-r.top)/r.height)));}
addEventListener('scroll',sc,{passive:true});sc();
const txt=document.querySelector('.hero .txt'),hero=document.querySelector('.hero');
function fx(){if(!hero)return;const p=Math.min(1,Math.max(0,scrollY/hero.offsetHeight*1.5));txt.style.setProperty('--hy',(p*60).toFixed(1)+'px');txt.style.setProperty('--ho',(1-p).toFixed(3));}
addEventListener('scroll',fx,{passive:true});fx();
// phone menu: close after choosing a link
const menu=document.getElementById('menu');if(menu)document.querySelectorAll('.snav div a').forEach(a=>a.addEventListener('click',()=>{menu.checked=false}));
window.__ok=1;
})()

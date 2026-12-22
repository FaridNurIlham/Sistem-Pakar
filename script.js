'use strict';
/* ===== Basis pengetahuan (dari data.pdf) ===== */
const SYM=[
['G01','Bercak cekung','Bercak atau luka cekung pada permukaan buah.'],
['G02','Bercak cokelat kehitaman','Bercak berwarna cokelat hingga kehitaman.'],
['G03','Massa spora berwarna jingga','Kumpulan spora merah muda, jingga, atau salmon pada bercak.'],
['G04','Pola lingkaran konsentris','Bercak berpola lingkaran atau bertingkat.'],
['G05','Bercak semakin membesar','Bercak makin luas atau menyatu dengan bercak lain.'],
['G06','Bekas tusukan pada buah','Titik atau lubang kecil pada kulit buah, terkait peletakan telur.'],
['G07','Terdapat larva di dalam buah','Larva atau belatung ditemukan saat buah dibelah.'],
['G08','Kerusakan jaringan bagian dalam','Bekas gerekan atau kerusakan pada daging buah.'],
['G09','Daging buah menjadi lunak','Bagian dalam buah melunak atau membusuk (pendukung).'],
['G10','Buah berubah warna sebelum waktunya','Perubahan warna atau pematangan lebih awal (pendukung).'],
['G11','Buah gugur sebelum waktunya','Buah jatuh sebelum matang normal (pendukung).']];
const DIAG={P01:{n:'Antraknosa',c:'Colletotrichum spp.'},P02:{n:'Serangan lalat buah',c:'Bactrocera spp.'},P00:{n:'Belum dapat ditentukan',c:'Bukti gejala belum mencukupi'}};
const RULES=[['R01',['G01','G03'],'P01'],['R02',['G01','G04'],'P01'],['R03',['G01','G02','G05'],'P01'],
['R04',['G06','G07'],'P02'],['R05',['G07','G08'],'P02'],['R06',['G06','G08','G09'],'P02']].map(([id,cond,then])=>({id,cond,then}));
const sn=g=>SYM.find(s=>s[0]==g)[1];
const rtxt=r=>r.cond.join(' AND ');
const $=id=>document.getElementById(id);

/* ===== Kesimpulan dari aturan aktif (dipakai bersama; bukan mesin inferensi) ===== */
function conclude(activeIds){
 const th=new Set(activeIds.map(id=>RULES.find(r=>r.id==id).then));
 return th.has('P01')&&th.has('P02')?'MIX':th.has('P01')?'P01':th.has('P02')?'P02':'P00';
}

/* ===== Forward Chaining: fakta -> aturan -> kesimpulan ===== */
function forwardChaining(facts){
 const wm=[...facts], steps=[];
 for(const r of RULES){
  const missing=r.cond.filter(g=>!wm.includes(g));
  steps.push({id:r.id,txt:rtxt(r),met:missing.length==0,missing});
 }
 const active=steps.filter(s=>s.met).map(s=>s.id);
 return {method:'Forward Chaining',facts:wm,steps,active,checked:steps.length,asked:SYM.length,result:conclude(active)};
}

/* ===== Backward Chaining: hipotesis -> aturan -> tanya gejala (generator) ===== */
function* backwardChaining(log){
 const known={}, active=[]; let checked=0, asked=0;
 for(const h of ['P01','P02']){
  log.push({t:'h',h}); let ok=false;
  for(const r of RULES.filter(x=>x.then==h)){
   checked++; let pass=true;
   for(const g of r.cond){
    if(!(g in known)){known[g]=yield {g,r:r.id,h}; asked++;}
    log.push({t:'q',r:r.id,g,a:known[g]});
    if(!known[g]){pass=false;break;}
   }
   log.push({t:'r',r:r.id,pass});
   if(pass){active.push(r.id);ok=true;break;}
  }
  log.push({t:'d',h,ok});
 }
 return {method:'Backward Chaining',facts:Object.keys(known).filter(g=>known[g]),active,checked,asked,result:conclude(active),log};
}
function runBCwith(facts){ // jalankan generator dengan jawaban dari kasus uji
 const log=[],it=backwardChaining(log); let s=it.next();
 while(!s.done) s=it.next(facts.includes(s.value.g));
 return s.value;
}

function fcText(f){return f.steps.map(s=>`<li>${s.id} (${s.txt}): ${s.met?'<span class="ok">terpenuhi</span>':'tidak terpenuhi, kurang '+s.missing.join(', ')}</li>`).join('');}
function bcText(log){return log.map(e=>e.t=='h'?`<li><b>Hipotesis ${e.h} ${DIAG[e.h].n}</b></li>`:e.t=='q'?`<li>${e.r} menanyakan ${e.g} ${sn(e.g)}: ${e.a?'Ya':'Tidak'}</li>`:e.t=='r'?`<li>${e.r} ${e.pass?'<span class="ok">terbukti</span>':'<span class="bad">gagal</span>'}</li>`:`<li>Hipotesis ${e.h} <b>${e.ok?'DITERIMA':'DITOLAK'}</b></li>`).join('');}
/* ===== Input gejala, hasil FC dan BC langsung ===== */
const nm=k=>k=='MIX'?'Campuran (P01 + P02)':`${k} ${DIAG[k].n}`;
$('in').innerHTML=SYM.map(s=>`<label><input type="checkbox" value="${s[0]}"><span><b>${s[0]}</b> ${s[1]}</span></label>`).join('');
function card(title,desc,r,list){return `<div class="card res"><h3>${title}</h3><p class="note">${desc}</p><p class="q"><b>${nm(r.result)}</b></p><p>Aturan diperiksa: ${r.checked}<br>Gejala ditanyakan: ${r.asked}</p><ul>${list}</ul></div>`;}
function run(){
 const g=[...document.querySelectorAll('#in input:checked')].map(x=>x.value);
 if(!g.length){$('out').innerHTML='<div class="card">Centang gejala untuk melihat hasil FC dan BC.</div>';return;}
 const f=forwardChaining(g),b=runBCwith(g);
 $('out').innerHTML=`<div class="card res"><h3>Hasil diagnosis</h3><p class="q"><b>${nm(f.result)}</b></p><p>Gejala dipilih: ${g.join(', ')}</p></div><div class="flows">${card('Forward Chaining','Dari gejala menuju diagnosis.',f,fcText(f))}${card('Backward Chaining','Dari hipotesis menuju pemeriksaan gejala.',b,bcText(b.log))}</div><div class="card"><b>Diagnosis FC dan BC ${f.result==b.result?'sama':'berbeda'}.</b> Perbedaannya ada pada cara penelusuran.</div>`;
}
$('in').onchange=run;
$('go').onclick=()=>{run();$('out').scrollIntoView({behavior:'smooth'});};
$('reset').onclick=()=>{document.querySelectorAll('#in input').forEach(x=>x.checked=false);run();scrollTo(0,0);};
run();

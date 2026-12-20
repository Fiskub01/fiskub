(function(root){
const T=s=>s.toUpperCase().replace(/İ/g,'I').replace(/Ş/g,'S').replace(/Ğ/g,'G').replace(/Ü/g,'U').replace(/Ö/g,'O').replace(/Ç/g,'C');
const AMT=/(\d{1,3}(?:\.\d{3})+,\d{2}|\d+[,.]\d{2})(?!\d)/g;
function toNum(s){if(/,\d{2}$/.test(s))return parseFloat(s.replace(/\./g,'').replace(',','.'));return parseFloat(s)}
const amts=l=>[...l.matchAll(AMT)].map(m=>toNum(m[1]));
const r2=x=>Math.round(x*100)/100;
const DEFAULT_RULES=[
['770.01','Yemek Gideri','RESTORAN,LOKANTA,KAFE,CAFE,KEBAP,DONER,PIDE,PIZZA,BURGER,YEMEK,LAHMACUN,PASTANE,FIRIN,BUFE,KOFTE,CORBA'],
['770.02','Akaryakıt Gideri','AKARYAKIT,PETROL,OPET,SHELL,TOTAL,ALPET,AYGAZ,BENZIN,MOTORIN,DIZEL,KURSUNSUZ,LPG,LUKOIL,KADOIL,TURKUAZ'],
['770.03','Ulaşım / Otopark / Geçiş Gideri','OTOPARK,HGS,OGS,OTOYOL,KOPRU,TAKSI,OTOBUS'],
['770.04','Kırtasiye / Ofis Gideri','KIRTASIYE,TONER,OFIS'],
['770.05','Market / Mutfak Gideri','MARKET,MIGROS,A101,CARREFOUR,MANAV,KASAP,BIM BIRLESIK'],
['770.99','Diğer Genel Yönetim Gideri','']];
function parse(raw){
 const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),U=lines.map(T),flags=[];
 let tarih='';
 for(const l of lines){const m=l.match(/(\d{2})[.\/-](\d{2})[.\/-](\d{4}|\d{2})(?!\d)/);if(m&&+m[1]>=1&&+m[1]<=31&&+m[2]>=1&&+m[2]<=12){tarih=m[1]+'.'+m[2]+'.'+(m[3].length==2?'20'+m[3]:m[3]);break}}
 let fisNo='';
 for(const u of U){const m=u.match(/(FIS|BELGE)\s*(NO|NUMARASI)\s*[:.;]?\s*([A-Z]?\d[\dA-Z-]*)/);if(m){fisNo=m[3];break}}
 let vkn='';
 for(const u of U){const m=u.match(/(VKN|V\.?K\.?N|VERGI\s*(KIMLIK)?\s*(NO|NUMARASI)|V\.?D\.?\s*NO|VD)\D{0,14}(\d{10})(?!\d)/);if(m){vkn=m[4];break}}
 if(!vkn)for(const u of U){const m=u.match(/(?<!\d)(\d{10})(?!\d)/);if(m&&!/TEL|FAX|GSM/.test(u)){vkn=m[1];break}}
 const isKdv=u=>/KDV/.test(u);
 let pref=[],sec=[],all=[];
 lines.forEach((l,i)=>{const a=amts(l);if(!a.length)return;all.push(...a);const u=U[i];if(isKdv(u))return;
  if(/GENEL\s*TOPLAM|TOPLAM\s*TUTAR|^\*?\s*TOPLAM|TOPLAM\b/.test(u))pref.push(...a);
  else if(/ODENEN|NAKIT|KREDI|K\.?\s*KART|TUTAR/.test(u))sec.push(...a)});
 let toplam=pref.length?Math.max(...pref):sec.length?Math.max(...sec):all.length?Math.max(...all):0;
 if(!pref.length)flags.push('Toplam satırı net bulunamadı; tutarı kontrol et');
 const kd=[];let topkdv=0;
 lines.forEach((l,i)=>{const u=U[i];if(!isKdv(u))return;const a=amts(l);if(!a.length)return;
  const rm=u.match(/%\s*(\d{1,2})/)||u.match(/KDV\W{0,3}(\d{1,2})(?![\d,.])/);
  const v=a.length>1?Math.min(...a):a[0];
  if(/TOPKDV|TOPLAM\s*KDV|KDV\s*TOPLAM/.test(u)||!rm)topkdv=Math.max(topkdv,a[a.length-1]);else kd.push({rate:+rm[1],amt:v})});
 let kdv=0,oran='';
 if(kd.length){kdv=r2(kd.reduce((s,k)=>s+k.amt,0));const rates=[...new Set(kd.map(k=>k.rate))];
  oran=rates.length>1?'Karışık':String(rates[0]);if(rates.length>1)flags.push('Birden fazla KDV oranı var; bölerek girmen gerekebilir')}
 else if(topkdv){kdv=topkdv;const c=[1,10,20].find(r=>toplam&&Math.abs(toplam*r/(100+r)-kdv)<=Math.max(0.05,toplam*0.003));if(c){oran=String(c);flags.push('KDV oranı tutardan çıkarıldı (%'+c+'); kontrol et')}else flags.push('KDV oranı okunamadı')}
 else flags.push('KDV bilgisi okunamadı');
 if(oran&&oran!=='Karışık'){if(![0,1,10,20].includes(+oran))flags.push('KDV oranı %'+oran+' olağan dışı; kontrol et');
  const ex=toplam*(+oran)/(100+(+oran));if(kdv&&toplam&&Math.abs(ex-kdv)>Math.max(0.5,toplam*0.02))flags.push('KDV tutarı toplamla uyuşmuyor')}
 if(oran&&oran!=='Karışık'&&!kdv&&toplam)kdv=r2(toplam*(+oran)/(100+(+oran)));
 if(kdv>toplam&&toplam){flags.push('KDV toplamdan büyük okundu');}
 let firma='';
 const bad=/FIS|TARIH|SAAT|VKN|VERGI|ADRES|CAD|SOK|MAH|TEL|NO\b|^\W*\d/;
 for(let i=0;i<Math.min(U.length,8);i++){const u=U[i];if((u.match(/[A-Z]/g)||[]).length>=4&&!bad.test(u)){firma=lines[i];
   if(U[i+1]&&/\b(A\.?S\.?|LTD|STI|SAN|TIC|TURIZM|PAZ|GIDA)\b/.test(U[i+1])&&!bad.test(U[i+1]))firma+=' '+lines[i+1];break}}
 if(!firma)flags.push('Firma unvanı okunamadı');
 if(!tarih)flags.push('Tarih okunamadı');if(!fisNo)flags.push('Fiş no okunamadı');if(!vkn)flags.push('VKN okunamadı');
 return {tarih,fisNo,firma,vkn,toplam,kdvOran:oran,kdv,matrah:r2(toplam-kdv),flags,top:U.slice(0,10).join(' ')}}
function parseRules(txt){return txt.split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split(';');return[p[0].trim(),(p[1]||'').trim(),(p[2]||'')]})}
function categorize(rec,rules,learned){
 if(rec.vkn&&learned&&learned[rec.vkn])return{kod:learned[rec.vkn],src:'öğrenilmiş'};
 const hay=T(rec.firma+' '+rec.top);let best=null,bs=0;
 for(const r of rules){const k=r[2].split(',').map(s=>s.trim()).filter(Boolean);const s=k.filter(w=>hay.includes(w)).length;if(s>bs){bs=s;best=r}}
 if(best)return{kod:best[0],src:'tahmin'};
 if(rec.kdvOran==='20'&&/AKARYAKIT|PETROL/.test(hay))return{kod:rules[1][0],src:'tahmin'};
 return{kod:'',src:'seçilmedi'}}

const okd=(d,m,y)=>(+d>=1&&+d<=31&&+m>=1&&+m<=12&&+y>=2000)?d+'.'+m+'.'+y:'';
function nd(s){let m;s=String(s).trim();
 if(m=s.match(/^(\d{2})[.\/-](\d{2})[.\/-](\d{4})/))return okd(m[1],m[2],m[3]);
 if(m=s.match(/^(\d{4})[.\/-](\d{2})[.\/-](\d{2})/))return okd(m[3],m[2],m[1]);
 if(m=s.match(/^(\d{8})(?!\d)/)){const d=m[1];return(/^(19|20)\d{6}$/.test(d)&&okd(d.slice(6),d.slice(4,6),d.slice(0,4)))||okd(d.slice(0,2),d.slice(2,4),d.slice(4))}
 return''}
function parseQR(raw){const o={raw,vkn:'',tarih:'',fisNo:'',fuel:false,ok:false};if(!raw)return o;
 let j=null;try{j=JSON.parse(raw)}catch(e){}
 if(j&&typeof j==='object'){const g=(...k)=>{for(const x of k)for(const y in j)if(y.toLowerCase()===x)return String(j[y]);return''};
  o.vkn=(g('vkntckn','vkn','mukellefvkn').match(/\d{10}/)||[''])[0];o.tarih=nd(g('tarih','date'));o.fisNo=g('no','fisno','belgeno');o.ok=!!(o.vkn&&(o.tarih||o.fisNo));return o}
 const tk=raw.split(/[\s;|]+/).filter(Boolean);let di=-1;
 tk.forEach((t,i)=>{if(di<0){const d=nd(t);if(d){o.tarih=d;di=i}}});
 const vi=tk.findIndex(t=>/^\d{10}$/.test(t));if(vi>=0)o.vkn=tk[vi];
 if(di>=0&&tk[di+1]&&/\d/.test(tk[di+1])&&/^[A-Za-z0-9-]{1,20}$/.test(tk[di+1]))o.fisNo=tk[di+1];
 o.fuel=tk.length>=5&&/^\d+([.,]\d+)?$/.test(tk[tk.length-1])&&/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(tk[tk.length-2]||'');
 o.ok=!!(o.vkn&&(o.tarih||o.fisNo));return o}
const api={parseQR,parse,parseRules,categorize,DEFAULT_RULES,T};
if(typeof module!=='undefined')module.exports=api;else root.FK=api;
})(this);

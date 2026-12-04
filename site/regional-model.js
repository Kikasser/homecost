/* General-rate scenarios only; source snapshot September 2026, checked 4 December 2026.
   Never use this as an eligibility or tax-return engine. Currency is never converted. */
(function(root){
const H='https://www.hacienda.gob.es/es-ES/Areas%20Tematicas/Financiacion%20Autonomica/Paginas/Tributacion-Autonomica-2026.aspx';
const AE='https://sede.agenciatributaria.gob.es/Sede/iva/iva-operaciones-inmobiliarias/compro-vivienda-tengo-que-pagar-itp.html';
const B='https://www.boe.es/buscar/act.php?id=BOE-A-1993-25359';
const UK='https://www.gov.uk/stamp-duty-land-tax/residential-property-rates';
const LAU='https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003';
const INE='https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177110&idp=1254735976607';
const M='https://www.boe.es/buscar/act.php?id=BOE-A-2019-3814';
const IBI='https://www.boe.es/buscar/act.php?id=BOE-A-2004-4214';
const regions={
 and:['Andalucía',7,1.2],ara:['Aragón',[[400000,8],[450000,8.5],[500000,9],[750000,9.5],[Infinity,10]],1.5,'https://www.aragon.es/-/transmisiones-patrimoniales-onerosas'],
 ast:['Asturias',{thresholds:[[300000,8],[500000,9],[Infinity,10]]},1.2,'https://www.boe.es/buscar/act.php?id=BOE-A-2015-945'],
 bal:['Illes Balears',[[400000,8],[600000,9],[1000000,10],[2000000,12],[Infinity,13]],1.5,'https://atib.es/General/Mostrar_TextoLargo.aspx?idTexto=16198&lang=es'],
 can:['Canarias',6.5,.75],cant:['Cantabria',9,1.5],clm:['Castilla-La Mancha',9,1.5],
 cyl:['Castilla y León',[[250000,8],[Infinity,10]],1.5,'https://www.boe.es/buscar/act.php?id=BOCL-h-2013-90254'],
 cat:['Cataluña',[[600000,10],[900000,11],[1500000,12],[Infinity,13]],1.5,'https://atc.gencat.cat/es/tributs/itpajd/tpo/tarifes-tipus/'],
 val:['Comunitat Valenciana',{thresholds:[[1000000,9],[Infinity,11]]},1.4,'https://www.hacienda.gob.es/sgfal/financiacionterritorial/autonomica/capitulo-iv-tributacion-autonomica-2026.pdf#page=387'],
 ext:['Extremadura',[[360000,8],[600000,10],[Infinity,11]],1.5,'https://www.boe.es/buscar/act.php?id=BOE-A-2018-8159'],
 gal:['Galicia',8,1.5],rio:['La Rioja',7,1],mad:['Madrid',6,.75],mur:['Murcia',7.75,1.5],
 nav:['Navarra',null,null,'https://www.navarra.es/es/web/normativa-hacienda/'],
 pv:['País Vasco',null,null,'https://www.euskadi.eus/'],ceu:['Ceuta',null,null,AE],mel:['Melilla',null,null,AE]
};
const finite=(...n)=>{if(n.some(x=>!Number.isFinite(x)||x<0))throw Error('invalid')};
const perc=(...n)=>{finite(...n);if(n.some(x=>x>100))throw Error('invalid')};
function progressive(base,bands){finite(base);let prev=0,total=0;for(const [end,rate] of bands){total+=Math.max(0,Math.min(base,end)-prev)*rate/100;if(base<=end)break;prev=end}return total}
function itp(base,region){finite(base);const rule=regions[region]?.[1];if(rule==null)return null;if(typeof rule==='number')return base*rule/100;if(Array.isArray(rule))return progressive(base,rule);return base*rule.thresholds.find(([end])=>base<=end)[1]/100}
function sdlt(price,kind,nonresident){finite(price);const extra=(kind==='additional'&&price>=40000?5:0)+(nonresident?2:0);if(kind==='first'&&price<=500000)return progressive(price,[[300000,extra],[Infinity,5+extra]]);return progressive(price,[[125000,extra],[250000,2+extra],[925000,5+extra],[1500000,10+extra],[Infinity,12+extra]])}
function purchase({price,base,stampBase,country,region,type,manual,rate,stamp,kind,nonresident,other}){
 finite(price,base,stampBase,other);let tax,ajd=0;const taxable=Math.max(price,base);
 if(manual||country==='other'||!['es','uk'].includes(country)){perc(rate,stamp);tax=taxable*rate/100;ajd=stampBase*stamp/100}
 else if(country==='uk'){tax=sdlt(price,kind,nonresident)}
 else{const r=regions[region];if(!r)throw Error('region');
 if(type==='used'){tax=itp(taxable,region);if(tax===null)throw Error('manual')}
 else{if(['can','nav','pv','ceu','mel'].includes(region))throw Error('manual');tax=price*(type==='protected'?.04:.10);ajd=stampBase*r[2]/100}}
 return {tax,ajd,total:tax+ajd+other,effective:price?100*(tax+ajd)/price:0}
}
function mortgage(principal,rate,years){finite(principal,rate,years);if(years<=0||years>50||rate>100)throw Error('invalid');return rate===0?principal/(years*12):principal*(rate/1200)/(-Math.expm1(-years*12*Math.log1p(rate/1200)))}
function muni(base,rate,rebate,surcharge,waste){finite(base,surcharge,waste);perc(rate,rebate);const gross=base*rate/100,net=gross*(1-rebate/100)+surcharge;return {gross,net,total:net+waste}}
function bill(base,fixed,excise,vat,other,discount){finite(base,fixed,other,discount);perc(excise,vat);const subtotal=base+fixed;if(discount>subtotal)throw Error('invalid');const duty=(subtotal-discount)*excise/100,tax=(subtotal-discount+duty)*vat/100;return {duty,tax,total:subtotal-discount+duty+tax+other}}
function growth(start,rate,years){finite(start,years);if(!Number.isFinite(rate)||rate< -100||rate>100||years>100)throw Error('invalid');let sum=0;for(let i=0;i<years;i++)sum+=start*(1+rate/100)**i;return {end:start*(1+rate/100)**years,sum}}
const api={regions,progressive,itp,sdlt,purchase,mortgage,muni,bill,growth,sources:{H,AE,B,UK,LAU,INE,M,IBI}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HomeRegional=api;
})(typeof globalThis!=='undefined'?globalThis:this);

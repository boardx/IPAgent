// Draw an exploded cylindrical cell in an oblique projection.
import {writeFileSync} from 'node:fs';
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 390">
<defs>
 <linearGradient id="can" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e5e6df"/><stop offset=".2" stop-color="#fdfdf9"/><stop offset=".55" stop-color="#f4f4eb"/><stop offset=".9" stop-color="#c2c8c2"/><stop offset="1" stop-color="#e6e7df"/></linearGradient>
 <linearGradient id="cu" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff8b4d"/><stop offset=".2" stop-color="#ffb075"/><stop offset=".55" stop-color="#ff7139"/><stop offset=".88" stop-color="#f54c14"/><stop offset="1" stop-color="#ff8952"/></linearGradient>
 <pattern id="sh" width="3.5" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(36)"><path d="M0 0v4" stroke="#374140" stroke-width="1"/></pattern>
</defs>
<g fill="none" stroke="#27302f" stroke-linejoin="round" stroke-linecap="round">
<g transform="translate(275 197) rotate(-29)">
 <g stroke="#929c97" stroke-width=".7">
 <path d="M-293 0H298M-258 -75H259M-258 75H259" stroke-dasharray="8 4 1 4"/>
 <path d="M-217 -98v192M-49 -91V120M90 -99V111M212 -118V91" stroke-dasharray="2 5"/>
 <path d="M-216 -90H-50m-162 -3-6 3 6 3m157 -6 6 3-6 3M-49 94H90m-134 -3-5 3 5 3m129 -6 5 3-5 3"/>
 </g>`;
function ellipse(x,r,fill='none',w=1,y=0) {
 svg+=`<ellipse cx="${x}" cy="${y}" rx="${r*.465}" ry="${r}" fill="${fill}" stroke-width="${w}"/>`;
}
function cylinder(start,end,r,fill='url(#can)',face='#f7f7f2',shade=true) {
 const a=r*.465;
 svg+=`<path d="M${start} ${-r}a${a} ${r} 0 0 0 0 ${2*r}H${end}a${a} ${r} 0 0 0 0 ${-2*r}Z" fill="${fill}" stroke-width="1.4"/>`;
 if (shade) {
  for(let i=0;i<24;i++){
   const t=(i/24)**.7*.53+.46;
   const y=+(t*r).toFixed(2), dx=+(a*Math.sqrt(1-t*t)).toFixed(2);
   svg+=`<path d="M${start-dx} ${y}H${end-dx}" stroke-width="${0.27+i*.018}"/>`;
  }
 }
 ellipse(end,r,face,1.35);
}
function arc(x,r,w=1) {
 svg+=`<path d="M${x} ${-r}a${r*.465} ${r} 0 0 0 0 ${2*r}" stroke-width="${w}"/>`;
}
cylinder(-217,-207,71,'url(#can)','#fff',false);
cylinder(-210,-63,75);
for(let x of [-203,-201,-197,-187,-86,-81,-78,-76,-71]) arc(x,75,x===-81?2:.72);
svg+='<path stroke-width=".6" d="M-224 -56h98m-76 4h86m-120 -6h46m-37 92h100m-64 -4h65m-106 -8h32M-194 -65h95"/><path d="M-206 -6h14" stroke-width="3"/>';
cylinder(-60,-53,76,'url(#can)','#fff',false);
ellipse(-53,72,'url(#sh)');ellipse(-52,70,'#747e7a');ellipse(-47,66,'url(#sh)');
cylinder(-30,78,61,'url(#cu)','#fa7739');
for (let i=-23;i<72;i+=4) arc(i,61,.38);
svg+='<path d="M-33 -60h54a28 61 0 0 0 -21 68h-53a28 61 0 0 1 20 -68z" fill="url(#can)" stroke-width="1.3"/><path d="M-55 2H-1 M-52 -4h53 M-48 -41h50" stroke-width=".75"/>';
cylinder(69,82,62,'url(#cu)','#ffad72',false);
for(let i=60;i>10;i-=2) ellipse(82,i,'none',.82);
ellipse(82,9,'#48504b');ellipse(83,6,'#27312f');
svg+='<path d="M85 -32l19 -1 6 -9 19 1v9l-17 1 -6 8h-21Z" fill="#f39862"/>';
cylinder(128,135,64,'url(#can)','#fbfbf5',false);
ellipse(135,60);ellipse(135,54,'url(#sh)');ellipse(136,50,'#f9f9f4');
for(let i=0;i<8;i++){
 const a=i*Math.PI/4;
 ellipse(136+16*Math.cos(a),7,'#42514e',.8,34*Math.sin(a));
}
ellipse(136,18);ellipse(136,13,'#b6bdb5');
cylinder(163,169,69,'url(#cu)','#fa7334',false);
ellipse(169,64,'#f6f6ee');ellipse(169,59,'url(#sh)');
cylinder(180,191,65,'url(#can)','#f8f8f5',false);
arc(185,65);ellipse(191,61);ellipse(191,55,'url(#sh)');ellipse(192,50,'#eaede8');ellipse(192,44);ellipse(192,36,'url(#sh)');
cylinder(192,209,29);ellipse(209,25);
svg+=`<path d="M203 0h12m-6 -13v26" stroke-width="2"/>
</g>
<g stroke="#64706d" stroke-width=".95"><path d="M132 240 98 140H41M279 183 246 70h-64M403 161 450 246h61M209 274l36 54h46"/></g>
<g fill="#f65a20" stroke="white" stroke-width="1.4"><circle cx="132" cy="240" r="3.7"/><circle cx="279" cy="183" r="3.7"/><circle cx="403" cy="161" r="3.7"/><circle cx="209" cy="274" r="3.7"/></g>
<g font-family="monospace" font-size="12" fill="#3b4945" stroke="none"><text x="42" y="134">01</text><text x="183" y="64">02</text><text x="496" y="240">03</text><text x="275" y="322">04</text></g>
</g></svg>`;
writeFileSync('public/art/cell.svg',svg);

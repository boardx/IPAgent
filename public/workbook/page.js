import {demo} from './editor.js';
const lang=new URLSearchParams(location.search).get('lang')==='zh'?'zh':'en';
document.documentElement.lang=lang;
const plans=document.querySelector('#wb-plans'),toggle=document.querySelector('#wb-lang');
plans.href='/plans/?lang='+lang;
document.querySelector('.logo').href='/?lang='+lang;
if(lang==='zh'){
  document.title='三项 NASA 技术对比工作表 | IPAgent';
  plans.textContent='查看方案';
  toggle.textContent='English';
  toggle.href='?lang=en';
  toggle.hreflang='en';
}
demo(document.getElementById('wb-main'),lang,new URLSearchParams(location.search).get('ids'));

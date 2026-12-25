const current=document.body.dataset.current==='yes';
const count=event=>{
  if(!current||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
  fetch('/api/event',{method:'POST',body:JSON.stringify({event}),keepalive:true,
    headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
};
count('daily_view');
for(const node of document.querySelectorAll('[data-action]'))node.addEventListener('click',()=>{
  count(node.dataset.action);
  if(node.dataset.action==='daily_print')window.print();
});

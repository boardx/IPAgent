const page = location.pathname.match(/^\/field-notes\/([a-z-]+)\/$/)?.[1];
if (page && !navigator.globalPrivacyControl && navigator.doNotTrack!=='1') {
  fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({event:'note_'+page}),referrerPolicy:'no-referrer'}).catch(()=>{});
}

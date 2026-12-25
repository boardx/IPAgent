// Optional self-reports. Only fixed answer codes leave the browser on explicit click.
export const answers=[
  ['ip_changed','已改变试验或技术路线','Changed a test or technical approach'],
  ['ip_review','已启动专业评估','Started a professional review'],
  ['ip_pending','还没有行动','No action yet'],
  ['ip_free','目前只考虑免费工具','Free tools only'],
  ['ip_project','按项目整理技术对比和咨询材料 · US$199','A comparison and consultation pack · US$199 per project'],
  ['ip_team','团队共享、版本与监测 · US$399／月','Shared projects, versions and monitoring · US$399 per month'],
  ['ip_trial','部门试点，跨项目查重与评审导出 · US$2,500','Department pilot with cross-project review and export · US$2,500']
];
export function offerFeedback(after,zh){
  if(!after||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.doNotTrack==='1'||document.querySelector('#ip-feedback'))return;
  const t=(a,b)=>zh?a:b;
  const box=document.createElement('aside');
  box.id='ip-feedback';
  const label=document.createElement('p');
  label.textContent=t('可选匿名反馈 · 只提交你点击的选项，不附文献、笔记或联系方式。团队版与部门试点仍在调研，点击选项不会下单或扣款。','Optional feedback. Only the option you click is sent. No records, notes or contact details. Team and department prices are proposals. No order or charge here.');
  box.append(label);
  for(const [title,options] of [
    [t('这份材料已经帮助你做了什么？','What has the brief helped you do so far?'),answers.slice(0,3)],
    [t('下个项目，你会考虑哪种方案？','Which would you consider for your next project?'),answers.slice(3)]
  ]){
    const group=document.createElement('div');
    const line=document.createElement('strong');
    line.textContent=title;
    group.append(line);
    const status=document.createElement('span');
    status.setAttribute('role','status');
    for(const [event,cn,en] of options){
      const b=document.createElement('button');
      b.textContent=t(cn,en);b.type='button';
      b.addEventListener('click',async()=>{
        for(const btn of group.querySelectorAll('button'))btn.disabled=true;
        if(event==='ip_project'){
          const cta=document.createElement('a');
          cta.id='exploreProject';
          if(document.querySelector('#takeSelection')){
            cta.href='#selectedProject';
            cta.textContent=t('核对所选三篇，准备免费报价 ↑','Review your three selections for a free quote ↑');
          }else{
            cta.href='/project/?lang='+(zh?'zh':'en')+'&src='+(location.pathname==='/protect/'?'protect':'evidence');
            cta.target='_blank';cta.rel='noopener noreferrer';
            cta.textContent=t('阅读完整样例，查看 US$199 交付范围 ↗','Read a free sample and see what US$199 covers ↗');
          }
          group.append(cta);
        }
        try{
          const r=await fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event}),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
          if(!r.ok)throw Error();
          status.textContent=t('已收到，谢谢。','Thank you. Feedback recorded.');
        }catch{status.textContent=t('未确认收到。文件下载不受影响。','Feedback unconfirmed. Your download is unaffected.')}
      });
      group.append(b);
    }
    group.append(status);
    box.append(group);
  }
  const close=document.createElement('button');
  close.type='button';close.textContent=t('关闭','Dismiss');close.onclick=()=>{box.hidden=true};
  box.append(close);
  after.after(box);
}

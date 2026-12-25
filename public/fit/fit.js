const cell = {
  title:'Battery cell inspection', art:'battery',
  finding:'The NASA example uses added lithium chips to simulate plating. What evidence would support a decision on real cells?',
  steps:[
    'Separate results for simulated and naturally occurring defects. Record the cell format and reference method for each.',
    'Request blinded counts of missed defects and false rejects, including cells that passed the first screen.',
    'Divide 900 seconds by the peak number of flagged cells in 15 minutes. Compare this one-station allowance with the full scan cycle, including handling and retries.'
  ],
  id:'LAR-TOPS-395', topic:'battery', example:'ultrasound-capacity', tool:'Scan time calculator'
};
const joint = {
  title:'Robot joint torque sensing', art:'sensor',
  finding:'A 150° joint leaves 30° of total spare travel in a 180° optical window. How much remains at the tighter stop?',
  steps:[
    'Draw the installed reader window and both mechanical stops from the same reference point.',
    'Deduct alignment tolerance, deflection and required clearance at each end. A negative margin at either stop calls for a layout change.',
    'Ask for synchronized torque and position traces under load, in both directions and through both endpoints.'
  ],
  id:'MSC-TOPS-81', topic:'torque', example:'optical-travel', tool:'Travel calculator'
};
const tasks = {
  cell, joint,
  portfolio:{
    title:'Cross-project review', art:'robotics',
    finding:'Compare two project decisions on the strength of their evidence. Give each team a separate threshold for moving forward.',
    steps:[
      'For cell inspection, separate simulated defects from naturally occurring ones and request missed-defect counts by format.',
      'For torque sensing, budget travel at each stop and request loaded error traces across the stroke.',
      'For each project, record the source, the gap that could change the decision, and the next test. Assign an owner and review date.'
    ]
  },
  other:{
    title:'Technology screening', art:'materials',
    finding:'Narrow the search to a measurable problem before spending time on a candidate.',
    steps:[
      'Write down the current method, one measurable requirement and a result that would rule a candidate out.',
      'Find an original technical description. Record its date, test conditions and the baseline used for comparison.',
      'List the assumptions that separate the published example from your setting. Identify the cheapest test of the most consequential assumption.'
    ]
  }
};
const guidance = {
  discover:['Start with free sources','Open the catalog and search for the function you need. Record two candidates and one reason each might fail before considering a purchase.'],
  test:['Request measured results first','Skip the research package for this decision. Ask a supplier or lab for a test record with conditions, sample size and the error against a reference.'],
  legal:['Seek a rights review','Skip the research package for this decision. Ask the rights holder about licensing terms and consult qualified patent counsel about clearance in the intended markets.']
};

export function shareURL(track) {
  return ['cell','joint','portfolio'].includes(track)
    ? 'https://ipagent.boardx.workers.dev/fit/?track='+track : null;
}

export function checklist(track, need) {
  if(!Object.hasOwn(tasks,track) || !['','compare','discover','test','legal'].includes(need))return null;
  const task=tasks[track];
  const topics=track==='portfolio'?[cell,joint]:track==='other'?[]:[task];
  const sources=topics.map(t=>['NASA · '+t.id,'https://technology.nasa.gov/patent/'+t.id]);
  if(topics.length===1)sources.push([task.tool,'/field-notes/'+task.example+'/']);
  if(!topics.length || need==='discover')sources.push(['Free catalog','/lab/?lang=en']);
  if(need==='legal')sources.push(['NASA licensing','https://technology.nasa.gov/license']);
  const fit=need==='compare' && topics.length>0;
  let advice=['Choose the evidence you need','Use question 02 to see whether the free sources or a paid comparison would help.'];
  if(need==='compare'){
    advice=fit?['Compare the samples before buying',
      'Each report compares five NASA entries, flags missing evidence and suggests tests. Review the free samples first. Choose one topic for 30 days or both for 90.']:
      ['Keep the search free','Skip the fixed package for this topic. Use the free catalog to compare descriptions and follow the original source links.'];
  }else if(need)advice=guidance[need];
  const previews=fit?topics.map(t=>[t===cell?'Preview cells':'Preview torque',
    '/research?lang=en&topic='+t.topic]):[];
  return {task,sources,advice,previews,share:shareURL(track)};
}

// Marketing and order links are never read from the page URL or user input.
export function purchaseNote(track,need,team){
  const result=checklist(track,need);
  if(!result?.previews.length || !['consulting','funded'].includes(team))return '';
  const review=team==='consulting'
    ? 'Before we shortlist methods for a client, would an independent comparison of public evidence help our internal review?'
    : 'Before our next R&D milestone, should we compare published evidence to plan the next test? Please verify spending rules and budget approval before ordering.';
  const evidence=result.sources.filter(([label])=>label.startsWith('NASA · ')).map(([,url])=>
    (url.endsWith(cell.id)
      ? 'NASA simulated plating with added lithium chips. We still need false reject rates on real cells.'
      : 'With 150° of joint travel, a 180° optical window leaves 30° total. Check clearance at each stop.')+'\n'+url);
  const preview=track==='portfolio'?'/research?lang=en':result.previews[0][1];
  return [review,...evidence,
    'BoardX IPAgent delivers two automated reports covering five battery and five torque technologies for a one-time US$2,500. Includes evidence gaps and 90 days of catalog monitoring. Testing and patent licenses are separate.',
    'A single report is $490 for 30 days. Preview the research at https://ipagent.boardx.workers.dev'+preview].join('\n\n');
}

export function counter(browser, send) {
  const seen=new Set();
  return function count(event){
    if(browser.doNotTrack==='1'||browser.globalPrivacyControl ||
      !['fit_cell','fit_joint','fit_portfolio','fit_other','fit_share','fit_review','fit_handoff'].includes(event))return;
    if(!['fit_share','fit_review','fit_handoff'].includes(event)){
      if(seen.has(event))return;
      seen.add(event);
    }
    send('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event}),
      keepalive:true,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
  };
}

function start(){
  const count=counter(navigator,fetch);
  const byId=id=>document.getElementById(id);
  const selected=name=>document.querySelector('input[name="'+name+'"]:checked')?.value || '';
  const track=new URLSearchParams(location.search).get('track');
  if(shareURL(track))document.querySelector('input[value="'+track+'"]').checked=true;
  // Public role-specific starting points stay in the fragment, outside server logs.
  if(['#funded','#consulting'].includes(location.hash)){
    const consulting=location.hash==='#consulting';
    document.querySelector(consulting?'[value="consulting"]':'[value="funded"]').checked=true;
    document.querySelector('.intro .tag').textContent=consulting?'Technical consulting · Free checklist':'Funded R&D · Free checklist';
    document.querySelector('.intro p:last-child').textContent=consulting?
      'Screen evidence before a client review. Choose a comparison to prepare a purchase note for your project lead.':
      'Separate evidence you can cite from tests you still need. Choose a comparison to prepare a note for your project lead.';
    if(!track && consulting)document.querySelector('[value="portfolio"]').checked=true;
  }
  const anchor=([label,path])=>{
    const a=document.createElement('a');
    a.textContent=label;
    a.href=path;
    return a;
  };
  const currentNote=()=>purchaseNote(selected('track'),selected('need'),selected('team'));
  function renderNote(){
    const note=currentNote();
    byId('handoff').hidden=!note;
    if(!note)byId('handoff').open=false;
    byId('note').textContent=note;
    byId('note-status').textContent='Copies only the text above. Nothing is sent.';
  }
  function render(userAction){
    const topic=selected('track'), need=selected('need');
    const result=checklist(topic,need);
    if(!result)return;
    const {task,sources,advice,previews,share}=result;
    if(byId('title').textContent!==task.title){
      byId('title').textContent=task.title;
      byId('diagram').src='/art/'+task.art+'.svg';
      byId('finding').textContent=task.finding;
      byId('steps').replaceChildren(...task.steps.map(step=>{
        const line=document.createElement('label');
        const box=document.createElement('input');
        box.type='checkbox';
        line.append(box,step);
        return line;
      }));
    }
    byId('links').replaceChildren(...sources.map(anchor));
    byId('advice').textContent=advice[0];
    byId('reason').textContent=advice[1];
    const links=previews.map(info=>{
      const a=anchor(info);
      a.className='action';
      a.addEventListener('click',()=>count('fit_review'));
      return a;
    });
    if(links.length)links.push(anchor(['Purchasing brief','/brief/']));
    byId('next').replaceChildren(...links);
    renderNote();
    byId('copy').hidden=!share;
    byId('sharing').textContent=share?'The link shares only the topic. Print to keep your checkmarks.':'';
    if(userAction && need)count('fit_'+topic);
  }
  byId('copy').addEventListener('click',async()=>{
    const url=shareURL(selected('track'));
    if(!url)return;
    try{
      await navigator.clipboard.writeText(url);
      count('fit_share');
      if(url===shareURL(selected('track')))byId('sharing').textContent='Topic link copied. Your checkmarks stay in this tab.';
    }catch{
      if(url===shareURL(selected('track')))byId('sharing').textContent='Copy this topic link manually — '+url;
    }
  });
  byId('copy-note').addEventListener('click',async()=>{
    const note=currentNote();
    if(!note)return;
    try{
      await navigator.clipboard.writeText(note);
      count('fit_handoff');
      if(note===currentNote())byId('note-status').textContent='Note copied. Paste it into your internal request.';
    }catch{
      if(note===currentNote())byId('note-status').textContent='Select and copy the text above manually.';
    }
  });
  byId('print').addEventListener('click',()=>window.print());
  document.querySelectorAll('input[type="radio"]').forEach(r=>r.addEventListener('change',r.name==='team'?renderNote:()=>render(true)));
  render(false);
  byId('tool').hidden=false;
}
if(typeof document!=='undefined')start();

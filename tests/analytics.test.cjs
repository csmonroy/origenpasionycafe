const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'analytics.js'),'utf8');
const noticeSource=fs.readFileSync(path.join(root,'scripts/privacy-notice.js'),'utf8');
function setup(saved,{hostname='origenpasionycafe.com',runAnalytics=true}={}) {
  const scripts=[],writes=[],fields={tipo:{value:'Curso de métodos'},'business-service':{value:'Barra de café para eventos'}};
  const styles=new Map();
  const handlers=new Map();
  const buttons=Object.fromEntries(['accepted','rejected'].map(value=>[
    value,Object.assign(new EventTarget(),{dataset:{privacyChoice:value},focus(){}})
  ]));
  const panel=Object.assign(new EventTarget(),{
    hidden:true,dataset:{},querySelector:()=>buttons.accepted,
    querySelectorAll:selector=>selector==='[data-privacy-choice]'?Object.values(buttons):[]
  });
  Object.defineProperty(panel,'offsetHeight',{get:()=>panel.hidden?0:55});
  const document={
    title:'Origen',documentElement:{lang:'es-CO',style:{setProperty:(key,value)=>styles.set(key,value)}},
    referrer:'https://www.google.com/search?q=private@example.com',cookie:'_ga=abc; _ga_PF2M4L02YS=def; other=keep',
    getElementById:id=>id==='privacy-panel'?panel:fields[id],
    addEventListener(name,fn) {
      if(!handlers.has(name))handlers.set(name,[]);
      handlers.get(name).push(fn);
    },
    createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}
  };
  const window={addEventListener(){},location:{hostname,pathname:'/',search:'?email=private@example.com',hash:'#private',reload(){window.reloaded=true;}}};
  const localStorage={getItem:()=>saved,setItem(key,value){saved=value;writes.push([key,value]);}};
  const context=vm.createContext({window,document,Date,URL,Event,localStorage});
  vm.runInContext(noticeSource,context);
  const loadAnalytics=()=>vm.runInContext(source,context);
  if(runAnalytics)loadAnalytics();
  const anchor={id:'waBtn',href:'https://wa.me/573012669975?text=Secret%20customer%20message',closest:()=>null};
  function dispatch(name,target){for(const fn of handlers.get(name)||[])fn({target});}
  return {window,panel,scripts,writes,fields,anchor,loadAnalytics,
    noticeHeight:()=>styles.get('--notice-height'),choose:v=>buttons[v].dispatchEvent(new Event('click')),
    click:()=>dispatch('click',{closest:s=>s==='a'?anchor:null}),submit:()=>dispatch('submit',{id:'reservation-form'}),
    events:()=>Array.from(window.dataLayer||[],x=>Array.from(x))};
}
test('the inline notice sets the initial layout before the analytics script runs',()=>{
  const now=Date.now();
  for(const saved of [null,'invalid JSON',JSON.stringify({value:'unknown',at:now}),
    JSON.stringify({value:'accepted',at:now-180*86400000}),JSON.stringify({value:'accepted',at:now+86400000})]){
    const s=setup(saved,{runAnalytics:false});
    assert.equal(s.panel.hidden,false);
    assert.equal(s.noticeHeight(),'55px');
    s.loadAnalytics();
    assert.equal(s.noticeHeight(),'55px');
    assert.equal(s.scripts.length,0);
  }
  for(const value of ['accepted','rejected']){
    const s=setup(JSON.stringify({value,at:now}),{runAnalytics:false});
    assert.equal(s.panel.hidden,true);
    assert.equal(s.noticeHeight(),'0px');
    assert.equal(s.scripts.length,0);
    s.loadAnalytics();
    assert.equal(s.noticeHeight(),'0px');
    assert.equal(s.scripts.length,value==='accepted'?1:0);
  }
});
test('the notice accepts a decision while analytics is still downloading',()=>{
  for(const value of ['accepted','rejected']){
    const s=setup(null,{runAnalytics:false});
    s.choose(value);
    assert.equal(JSON.parse(s.writes[0][1]).value,value);
    assert.equal(s.panel.hidden,true);
    assert.equal(s.noticeHeight(),'0px');
    assert.equal(s.scripts.length,0);
    s.loadAnalytics();
    assert.equal(s.scripts.length,value==='accepted'?1:0);
    assert.equal(s.panel.hidden,true);
  }
});
test('analytics loads only after valid consent, never on preview hosts',()=>{
  for(const saved of [null,'broken',JSON.stringify({value:'rejected',at:Date.now()}),JSON.stringify({value:'accepted',at:0}),JSON.stringify({value:'accepted',at:Date.now()+86400000})]){
    const s=setup(saved);s.click();assert.equal(s.scripts.length,0);assert.equal(s.events().length,0);
  }
  const preview=setup(JSON.stringify({value:'accepted',at:Date.now()}),{hostname:'127.0.0.1'});assert.equal(preview.scripts.length,0);
  const accepted=setup(null);assert.equal(accepted.panel.hidden,false);accepted.choose('accepted');assert.equal(accepted.scripts.length,1);assert.equal(accepted.panel.hidden,true);
  accepted.choose('accepted');assert.equal(accepted.scripts.length,1);
});
test('events exclude query strings, fragments, WhatsApp messages and arbitrary form values',()=>{
  const s=setup(null);s.choose('accepted');s.click();s.submit();
  let events=s.events();const config=events.find(x=>x[0]==='config')[2];
  assert.equal(config.page_location,'https://origenpasionycafe.com/');assert.equal(config.page_referrer,'https://www.google.com/');
  assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);
  assert.equal(events.filter(x=>x[1]==='page_view').length,1);
  assert.equal(events.find(x=>x[1]==='whatsapp_click')[2].service_interest,'brewing_class');
  s.fields.tipo.value='private@example.com';s.click();events=s.events();assert.equal(events.at(-1)[2].service_interest,'general');
  assert.doesNotMatch(JSON.stringify(events),/private@example|Secret|wa\.me|#private/);
});
test('withdrawal stops later contact events and unloads the tag',()=>{
  const s=setup(null);s.choose('accepted');const before=s.events().length;s.choose('rejected');s.click();s.submit();assert.equal(s.events().length,before);assert.equal(s.window.reloaded,true);assert.equal(s.window['ga-disable-G-PF2M4L02YS'],true);assert.equal(JSON.parse(s.writes.at(-1)[1]).value,'rejected');
});
test('header contact is distinguished from a business enquiry without retaining its message',()=>{
  const s=setup(null);s.choose('accepted');s.anchor.id='waFloat';s.click();
  assert.equal(s.events().at(-1)[2].contact_placement,'header_contact');
  assert.equal(s.events().at(-1)[2].service_interest,'general');
  s.anchor.id='business-whatsapp';s.fields['business-service'].value='Microlot roasting';s.click();
  assert.equal(s.events().at(-1)[2].contact_placement,'business_form');
  assert.equal(s.events().at(-1)[2].service_interest,'roasting');
  assert.doesNotMatch(JSON.stringify(s.events()),/Secret|wa\.me/);
});
test('Bing verification, consent controls and bilingual privacy pages are published',()=>{
  for(const file of ['index.html','empresas/index.html','en/index.html','en/business/index.html','privacidad/index.html','en/privacy/index.html']){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    assert.equal((html.match(/src="\/analytics\.js/g)||[]).length,1);
    assert.equal((html.match(/id="privacy-panel"/g)||[]).length,1);
    const init=html.match(/<\/section>\s*<script id="privacy-init">([\s\S]*?)<\/script>\s*<main\b/);
    assert.ok(init && init.index > html.indexOf('id="privacy-panel"'),file);
    assert.equal(init[1].trim().replaceAll('\r\n','\n'),noticeSource.trim().replaceAll('\r\n','\n'),file);
    assert.match(html,/data-privacy-choice="rejected"/);assert.match(html,/data-privacy-settings/);
    if(file.includes('privacy/')||file.startsWith('privacidad/')){assert.match(html,/noindex, follow/);assert.doesNotMatch(html,/"@type": "Product"|"@type": "Service"/);}
  }
  assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/name="msvalidate.01" content="07E571AC163FFADBBF28C20DA3B3D0D6"/);
});

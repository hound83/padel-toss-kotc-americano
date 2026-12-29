/* Padel Planner 4.1. Shared renderer for control, projection and read-only views. */
window.CourtClock=(()=>{
  'use strict';
  const $=(node,selector)=>node.querySelector(selector);
  const el=(name,cls,text)=>{
    const node=document.createElement(name);
    if(cls)node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  const set=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
  const pad=n=>String(n).padStart(2,'0');
  const mmss=s=>pad(Math.floor(s/60))+':'+pad(s%60);
  const time=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes());};
  let offset=0;
  const now=()=>Date.now()+offset;
  function calibrate(response,sent){
    const stamp=Number(response.headers.get('X-Planner-Time'));
    const received=Date.now();
    if(stamp>0 && received-sent<3000){
      const diff=stamp-(received+sent)/2;
      if(Math.abs(diff-offset)>200)offset=Math.round(diff);
    }
  }

  // Audio and wake lock belong to this device, never to the shared session.
  const key='padel-clock-device-v1';
  const prefs={sound:false,warning:60,tone:'chime',volume:65,wake:true};
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved) for(const k of Object.keys(prefs)) if(typeof saved[k]===typeof prefs[k])prefs[k]=saved[k];
  }catch{}
  const clips=new Map();
  function clip(kind){
    const name=prefs.tone+kind;
    if(clips.has(name))return clips.get(name);
    // Original local PCM signals. Smooth attack/release avoids clicks.
    const notes=prefs.tone==='whistle'?[1568,1976,1568]:prefs.tone==='low'?[440,330,440]:[784,988,1175];
    const count=kind==='warning'?1:kind==='start'?2:3;
    const rate=22050,len=Math.round(rate*.23),samples=len*count;
    const data=new Uint8Array(44+samples*2),view=new DataView(data.buffer);
    const word=(i,v)=>view.setUint16(i,v,true),dword=(i,v)=>view.setUint32(i,v,true);
    const text=(i,s)=>data.set(new TextEncoder().encode(s),i);
    text(0,'RIFF');dword(4,data.length-8);text(8,'WAVEfmt ');dword(16,16);
    word(20,1);word(22,1);dword(24,rate);dword(28,rate*2);word(32,2);word(34,16);
    text(36,'data');dword(40,samples*2);
    for(let i=0;i<samples;i++){
      const t=(i%len)/rate,phase=2*Math.PI*notes[Math.floor(i/len)]*t;
      const envelope=Math.min(1,100*t)*Math.max(0,1-t/.22);
      view.setInt16(44+2*i,24000*envelope*(Math.sin(phase)+.2*Math.sin(phase*2)),true);
    }
    const audio=new Howl({src:['data:audio/wav;base64,'+btoa(String.fromCharCode(...data))],format:['wav']});
    clips.set(name,audio);
    return audio;
  }
  function unlock(){
    if(!window.Howler || !window.Howl)return;
    clip('end');
    Howler.ctx?.resume()?.catch(()=>{});
  }
  function signal(kind,preview=false){
    if((!prefs.sound && !preview) || !window.Howl)return;
    const sound=clip(kind);
    sound.volume(prefs.volume/100);
    sound.play();
  }
  function preference(k,v){
    prefs[k]=v;
    try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}
    document.querySelectorAll('[data-clock-pref="'+k+'"]').forEach(node=>{
      if(node.type==='checkbox')node.checked=v;
      else if(node.tagName==='BUTTON')node.setAttribute('aria-pressed',String(v));
      else node.value=v;
    });
    if(k==='sound' && v){unlock();signal('start');}
    if(k==='tone'){unlock();signal('end',true);}
    if(k==='wake')keepAwake();
  }
  let wanted=false,lock=null,requesting=false;
  async function keepAwake(active=wanted){
    wanted=active;
    if(!prefs.wake || !active || document.hidden){
      if(lock){const old=lock;lock=null;await old.release().catch(()=>{});}
      return;
    }
    if(lock || requesting || !navigator.wakeLock)return;
    requesting=true;
    try{
      const handle=await navigator.wakeLock.request('screen');
      lock=handle;
      handle.addEventListener('release',()=>{if(lock===handle)lock=null;},{once:true});
      if(!wanted || document.hidden || !prefs.wake)keepAwake();
    }catch{/* Battery saver and browser policies can refuse a lock. */}
    finally{requesting=false;}
  }
  document.addEventListener('visibilitychange',()=>keepAwake());
  window.addEventListener('pagehide',()=>keepAwake(false));

  function settings(root,timer,en,change){
    const tr=(nl,gb)=>en?gb:nl;
    const extra=el('details','cc-settings');
    extra.append(el('summary','',tr('Geavanceerd','Advanced')));
    function field(parent,label,k,options,shared=false){
      const row=el('label','cc-option',label);
      const input=el(options && typeof options==='object'?'select':'input');
      const target=shared?timer:prefs;
      if(!shared)input.dataset.clockPref=k;
      else input.dataset.clockSetting=k;
      if(options && typeof options==='object'){
        for(const [value,title] of options)input.add(new Option(title,value));
        input.value=target[k]??0;
      }else if(options==='range'){
        input.type='range';input.min=0;input.max=100;input.value=target[k];
      }else{input.type='checkbox';input.checked=!!target[k];}
      input.onchange=()=>{
        const value=input.type==='checkbox'?input.checked:k==='tone'?input.value:Number(input.value);
        if(shared){timer[k]=value;change();}
        else preference(k,value);
      };
      row.append(input);parent.append(row);
    }
    field(root,tr('Geluid','Sound'),'sound');
    const off=tr('Uit','Off');
    field(extra,tr('Waarschuwing','Warning'),'warning',[[0,off],[30,'30 s'],[60,'1 min'],[120,'2 min']]);
    field(extra,tr('Wisseltijd','Changeover'),'gap',[[0,off],[30,'30 s'],[60,'1 min'],[120,'2 min'],[180,'3 min'],[300,'5 min']],true);
    field(extra,tr('Volgende ronde automatisch','Auto-start next round'),'auto',null,true);
    extra.append(el('small','',tr('Wisseltijd gaat van de rondeduur af en vervalt als hij even lang of langer is. Automatisch starten kan zodra de volgende indeling klaar is.','Changeover is part of the slot and is skipped if it takes the whole slot or longer. Auto-start requires the next draw.')));
    field(extra,tr('Signaal','Signal'),'tone',[['chime',tr('Bel','Chime')],['whistle',tr('Fluit','Whistle')],['low',tr('Laag','Low')]]);
    field(extra,'Volume','volume','range');
    const test=el('button','cc-test',tr('Beluister signaal','Play sample'));
    test.type='button';test.onclick=()=>{unlock();signal('end',true);};extra.append(test);
    field(extra,tr('Scherm aanhouden','Keep screen awake'),'wake');
    root.append(extra);
  }
  const icons={
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    close:'M6 6l12 12M18 6 6 18',
    pause:'M9 6v12m6-12v12',start:'M7 4v16l12-8z',
    sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6m3-9q6 6 0 12',
    reset:'M4 11a8 8 0 1 1 1 5M4 5v6h6'
  };
  function button(action,label,cls=''){
    const btn=el('button',cls);btn.type='button';btn.dataset.clockAction=action;
    btn.title=label;btn.setAttribute('aria-label',label);
    if(icons[action]){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',icons[action]);
      svg.append(path);btn.append(svg);
    }else btn.textContent=label;
    return btn;
  }
  function track(){
    const node=el('div','cc-track');node.append(el('i','cc-ball'));return node;
  }
  let display;
  async function expand(en){
    display?.close();
    const modal=el('dialog','cc-screen');
    const header=el('div','cc-banner'),brand=el('b','cc-brand');
    brand.append(el('i','cc-ball'),'Koriander');
    const close=button('close',en?'Close':'Sluiten');
    close.onclick=()=>modal.close();
    header.append(brand,el('strong','round-clock-title'),close);
    const times=el('div','cc-times');
    times.append(el('span','cc-begin'),el('span','cc-end'));
    modal.append(header,el('div','cc-digits'),el('strong','cc-message'),track(),times);
    modal.setAttribute('aria-label',en?'Round clock':'Rondeklok');
    document.body.append(modal);display=modal;
    const ownsScreen=!document.fullscreenElement;
    // Enter fullscreen first, then put the dialog above the fullscreen layer.
    if(ownsScreen){
      try{await document.documentElement.requestFullscreen?.();}catch{/* In-page fallback. */}
    }
    modal.onclose=()=>{
      if(display===modal)display=null;
      if(ownsScreen && document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
      modal.remove();
    };
    modal.showModal();
    if(lastFrame)paintDisplay(lastFrame);
  }
  function build(root,en,action){
    const tr=(nl,gb)=>en?gb:nl;
    root.dataset.clockLang=en?'en':'nl';
    const title=el('strong','round-clock-title'),head=el('div','round-clock-heading');
    const alert=el('span','round-clock-expired');alert.setAttribute('role','status');
    head.append(title,alert);
    const face=el('div','round-clock-face'),reading=el('output','round-clock-reading');
    reading.setAttribute('aria-live','off');
    face.append(reading);
    const tools=el('div','cc-tools'),actions=el('div','round-clock-actions');
    const sound=button('sound',tr('Geluid','Sound'));
    sound.dataset.clockPref='sound';sound.setAttribute('aria-pressed',String(prefs.sound));
    sound.onclick=()=>preference('sound',!prefs.sound);
    const full=button('expand',tr('Volledig scherm','Full screen'));
    full.onclick=()=>expand(en);
    tools.append(sound,full);
    if(action){
      const duration=el('input','round-clock-duration');
      duration.type='text';duration.maxLength=6;duration.placeholder='mm:ss';
      duration.setAttribute('aria-label',tr('Duur van deze ronde','Duration of this round'));
      duration.oninput=()=>duration.setCustomValidity('');
      const setDuration=()=>{
        const m=duration.value.trim().match(/^(\d{1,3}):([0-5]\d)$/);
        const seconds=m && Number(m[1])*60+Number(m[2]);
        if(!seconds || seconds>14400){
          duration.setCustomValidity(tr('Gebruik mm:ss, maximaal 240:00.','Use mm:ss, up to 240:00.'));
          return false;
        }
        duration.setCustomValidity('');action('set',seconds);return true;
      };
      duration.onchange=setDuration;
      face.append(duration);
      for(const [key,nl,gb] of [['minus','−1 min','−1 min'],['start','Start','Start'],['pause','Pauze','Pause'],['plus','+1 min','+1 min'],['reset','Reset','Reset'],['next','Volgende','Next']]){
        const btn=button(key,tr(nl,gb));
        btn.onclick=()=>{
          if(key==='start'){
            if(!duration.hidden && !setDuration()){duration.reportValidity();return;}
            if(prefs.sound)unlock();
          }
          action(key);
        };
        actions.append(btn);
      }
    }
    face.append(el('span','cc-until'));
    root.replaceChildren(head,face,actions,tools,track());
  }
  let lastFrame,previous;
  function paintDisplay(f){
    if(!display)return;
    const {title,reading,message,start,end}=f;
    paintProgress(display,f);
    set($(display,'.round-clock-title'),title);
    set($(display,'.cc-digits'),reading);
    set($(display,'.cc-message'),message);
    set($(display,'.cc-begin'),start);
    set($(display,'.cc-end'),end);
  }
  function paintProgress(root,f){
    root.style.setProperty('--clock-remaining',f.progress);
    root.dataset.phase=f.phase;
    root.classList.toggle('cc-long',f.reading.length>5);
    root.classList.toggle('round-clock-ended',f.expired);
  }
  function render(roots,model,en,action,sync=false){
    if(!model || !model.enabled){
      roots.forEach(r=>r.hidden=true);
      display?.close();lastFrame=null;previous=null;keepAwake(false);return;
    }
    const tr=(nl,gb)=>en?gb:nl;
    const {clock,round,interval,target}=model;
    const limit=model.displayLimit ?? model.limit;
    const remaining=PadelRounds.remainingMillis(clock,now());
    const sec=Math.ceil(remaining/1000);
    const running=clock.deadline!==null && remaining>0,expired=clock.started && !remaining;
    const title=(interval?tr('Wisselen','Changeover'):tr('Ronde','Round'))+' '+round+(limit?tr(' van ',' of ')+limit:'');
    const reading=mmss(sec);
    const phase=expired?'ended':!running?'idle':sec<=30?'urgent':sec<=120?'warning':'play';
    const message=expired?tr('Tijd om','Time up'):clock.started&&!running?tr('Gepauzeerd','Paused'):
      phase==='urgent'?tr('Laatste seconden','Final seconds'):phase==='warning'?tr('Bijna tijd','Almost time'):'';
    const end=running?time(clock.deadline):'';
    const start=running?time(clock.deadline-clock.initial*1000):'';
    const progress=(Math.min(1,remaining/(clock.initial*1000))*100).toFixed(3)+'%';
    lastFrame={title,reading,message,start,end,progress,phase,expired};
    // One threshold detector per device, even with multiple mounted views.
    if(previous?.running){
      if(round!==previous.round || interval!==previous.interval || expired){
        if((expired || previous.deadline<=now()+500) && now()-previous.deadline<4000)
          signal(previous.interval?'start':'end');
      }else if(!interval && running && prefs.warning && previous.sec>prefs.warning && sec<=prefs.warning && sec>prefs.warning-4){
        signal('warning');
      }
    }
    previous={running,round,interval,sec,deadline:clock.deadline};
    if(wanted!==running)keepAwake(running);
    paintDisplay(lastFrame);
    for(const root of roots){
      root.hidden=false;
      const fresh=root.dataset.clockLang!==(en?'en':'nl');
      if(fresh)build(root,en,action);
      paintProgress(root,lastFrame);
      set($(root,'.round-clock-title'),title);
      set($(root,'.round-clock-expired'),message);
      const output=$(root,'output'),input=$(root,'input');
      set(output,reading);
      output.hidden=!!input && !clock.started;
      set($(root,'.cc-until'),end?tr('tot ','until ')+end:'');
      if(!input)continue;
      input.hidden=clock.started;
      if(fresh || ((sync || input.dataset.seconds!==String(clock.initial)) && input!==document.activeElement)){
        input.dataset.seconds=String(clock.initial);
        input.value=mmss(clock.initial);input.setCustomValidity('');
      }
      const show={start:!running && remaining>0,pause:running,minus:clock.started&&remaining>0,
        plus:clock.started && remaining<14400000,reset:clock.started&&!running,next:!running&&target>round};
      for(const b of root.querySelectorAll('.round-clock-actions button')){
        const key=b.dataset.clockAction;
        b.hidden=!show[key];
        if(key==='start'){
          const label=clock.started?tr('Hervatten','Resume'):'Start';
          b.setAttribute('aria-label',label);b.title=label;
        }
      }
    }
  }
  return {settings,render,now,calibrate};
})();

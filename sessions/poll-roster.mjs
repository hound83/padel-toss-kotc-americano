const places = ['in','wait','reserve','out'];
const answers = ['yes','reserve','no','cancel'];
export function invalid(code,status=422){throw Object.assign(new Error(code),{status});}
export const nameKey = name=>name.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim();
const clean = (s,max)=>typeof s==='string' && s.trim().length && s.trim().length<=max && !/[\u0000-\u001f\u007f]/u.test(s) ? s.trim().replace(/\s+/gu,' ') : invalid('field');
export function validPlayDate(value,now=Infinity){
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value &&
    Date.parse(value)<=now+370*86400000;
}
export function settings(input){
  if(!input || !['toss','koc','americano','splitToss','team'].includes(input.format) ||
    !Number.isInteger(input.courts) || input.courts<2 || input.courts>12 ||
    !Number.isInteger(input.capacity) || input.capacity<4 || input.capacity>96 ||
    !validPlayDate(input.date) ||
    ![input.start,input.end].every(v=>typeof v==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)) ||
    input.end<=input.start)invalid('settings');
  return {title:clean(input.title,80),format:input.format,date:input.date,start:input.start,end:input.end,courts:input.courts,capacity:input.capacity};
}
export function creatorName(value){
  if(typeof value!=='string' || value.length>160 || /[\p{Cc}\p{Cf}]/u.test(value))invalid('organizer-name');
  const label=value.normalize('NFKC').trim().replace(/\s+/gu,' ');
  if(!label || label.length>80)invalid('organizer-name');
  return label;
}
export function emptyPoll(config){return {settings:settings(config),phase:'open',entries:[],viewCode:null};}
function currentRating(value){
  if(typeof value!=='string' || !/^\d{1,2}[.,]\d{2}$/.test(value.trim()))invalid('rating-format');
  return Number(value.trim().replace(',','.')).toFixed(2);
}
export function prepareRoster(doc){
  for(const entry of doc.entries){
    if(doc.settings.format!=='koc')delete entry.rating;
    // A discontinued placement stays off the public lists until someone chooses a new place.
    if(entry.place==='review' || (entry.place==='reserve' && doc.settings.format!=='koc')){
      entry.place='out';
      entry.answer='cancel';
      delete entry.correction;
    }
    delete entry.held;
    delete entry.standing;
  }
  return doc;
}
function uniqueName(doc,value,entry){
  const name=clean(value,50);
  if(doc.entries.some(e=>e!==entry && nameKey(e.name)===nameKey(name)))invalid('duplicate',409);
  return name;
}
function insert(doc,e,place,index){
  const others=doc.entries.filter(row=>row!==e);
  const group=others.filter(row=>row.place===place);
  const at=Number.isInteger(index)?Math.max(0,Math.min(index,group.length)):group.length;
  const before=group[at];
  e.place=place;
  others.splice(before?others.indexOf(before):others.length,0,e);
  doc.entries=others;
}
function admitted(doc){return doc.entries.filter(e=>e.place==='in');}
function seat(doc,allowReserve=false,exclude){
  while(admitted(doc).length<doc.settings.capacity){
    const first=doc.entries.find(e=>e.place==='wait' && e!==exclude) ||
      (allowReserve && doc.settings.format==='koc' && doc.entries.find(e=>e.place==='reserve' && e!==exclude));
    if(!first)break;
    insert(doc,first,'in');
  }
}
function limitSeats(doc){
  const surplus=admitted(doc).slice(doc.settings.capacity);
  for(const entry of surplus.reverse())insert(doc,entry,'wait',0);
}
const correctionWindow=10*60000;
function previousPriority(doc,entry,now){
  // Keep the original deadline when someone toggles more than once.
  if(entry.correction && now<entry.correction.until)return entry.correction;
  if(!['yes','reserve'].includes(entry.answer) || !['in','wait','reserve'].includes(entry.place))return null;
  const group=doc.entries.filter(row=>row.place===entry.place),i=group.indexOf(entry);
  return {answer:entry.answer,place:entry.place,at:entry.at,until:now+correctionWindow,
    before:group[i+1]?.id,after:group[i-1]?.id};
}
function previousPosition(doc,entry,place,priority){
  const group=doc.entries.filter(row=>row!==entry && row.place===place);
  if(place===priority.place){
    const before=group.findIndex(row=>row.id===priority.before);
    if(before!==-1)return before;
    const after=group.findIndex(row=>row.id===priority.after);
    if(after!==-1)return after+1;
  }
  const returningParticipant=priority.place==='in' && place==='wait';
  const later=group.findIndex(row=>row.at>priority.at || (returningParticipant && row.at===priority.at));
  return later===-1?group.length:later;
}
export function respond(doc,person,body,now){
  if(doc.phase!=='open')invalid('locked',409);
  if(!answers.includes(body.answer))invalid('answer');
  if(body.answer==='reserve' && doc.settings.format!=='koc')invalid('reserve-format');
  let entry=doc.entries.find(e=>e.person===person);
  if(!entry && body.answer==='cancel')invalid('missing',404);
  const name=body.answer==='cancel' && entry ? entry.name : uniqueName(doc,body.name,entry);
  if(!entry){
    if(doc.entries.length>=400)invalid('full',409);
    entry={id:crypto.randomUUID(),person,name,first:now,at:now};
  }
  const old=entry.place,previous=entry.answer;
  if(doc.settings.format==='koc' && body.answer==='yes'){
    entry.rating=currentRating(body.rating===undefined?entry.rating:body.rating);
  }
  entry.name=name;
  if(previous===body.answer)return;
  const priority=previousPriority(doc,entry,now);
  const restoring=priority && priority.answer===body.answer;
  if(priority)entry.correction=priority;else delete entry.correction;
  entry.answer=body.answer;entry.at=restoring?priority.at:now;
  let place=['no','cancel'].includes(entry.answer)?'out':entry.answer==='yes'?'wait':'reserve';
  if(restoring && priority.place==='in' && admitted(doc).filter(e=>e!==entry).length<doc.settings.capacity)place='in';
  insert(doc,entry,place,restoring?previousPosition(doc,entry,place,priority):undefined);
  seat(doc,old==='in',entry.answer==='reserve'?entry:undefined);
}
export function adminEntry(doc,body,now){
  let entry=body.id && doc.entries.find(row=>row.id===body.id);
  if(body.id && !entry)invalid('missing',404);
  if(body.place==='reserve' && doc.settings.format!=='koc')invalid('reserve-format');
  if(body.standing===true || !places.includes(body.place) || !Number.isInteger(body.position) || body.position<1 || body.position>401)invalid('place');
  const name=uniqueName(doc,body.name,entry);
  if(!entry){
    if(doc.entries.length>=400)invalid('full',409);
    entry={id:crypto.randomUUID(),person:null,first:now,at:now,answer:body.place==='reserve'?'reserve':body.place==='out'?'cancel':'yes'};
  }
  const old=entry.place;
  if(doc.settings.format==='koc' && body.rating!==undefined){
    if(body.rating===null)delete entry.rating;
    else entry.rating=currentRating(body.rating);
  }
  const joiningReserve=body.place==='reserve' && old!=='reserve';
  const ratingMove=joiningReserve && (old==='in' || old==='wait') && Number(entry.rating)>8;
  if(joiningReserve)entry.at=now;
  if(ratingMove)entry.answer='reserve';
  delete entry.correction;
  if(body.level!==undefined){
    if(body.level!==null && ![0,1,2].includes(body.level))invalid('level');
    entry.level=body.level;
  }
  entry.name=name;
  if(old==='out' && entry.answer==='cancel' && body.place!=='out'){
    entry.answer=body.place==='reserve'?'reserve':'yes';
  }
  const position=body.place==='in'?Math.min(body.position,doc.settings.capacity):body.position;
  insert(doc,entry,body.place,ratingMove?undefined:position-1);
  limitSeats(doc);
  // A deliberately placed standby stays there. Fill a vacancy from other eligible players.
  if(old==='in' && body.place!=='in')seat(doc,true,entry);
  return entry;
}
export function removeEntry(doc,id){
  const entry=doc.entries.find(row=>row.id===id);
  if(!entry)invalid('missing',404);
  doc.entries=doc.entries.filter(row=>row.id!==id);
  if(entry.place==='in')seat(doc,true);
  return entry;
}
export function changeSettings(doc,next){
  const previous=doc.settings;
  const updated=settings(next);
  if(doc.phase==='published' && updated.format!==previous.format)invalid('published-format',409);
  doc.settings=updated;prepareRoster(doc);limitSeats(doc);
  if(updated.capacity>previous.capacity)seat(doc);
}
export function publicPoll(doc,id,person,now){
  const result={id,settings:doc.settings,phase:doc.phase};
  if(doc.phase==='published')result.viewCode=doc.viewCode;
  if(doc.phase!=='open')return result;
  const koc=doc.settings.format==='koc';
  result.groups=koc?{in:[],wait:[],reserve:[],out:[]}:{in:[],wait:[],out:[]};
  for(const entry of doc.entries){
    if(entry.answer==='cancel' && entry.place==='out')continue;
    result.groups[entry.place].push({name:entry.name});
  }
  const own=person && doc.entries.find(e=>e.person===person);
  if(own)result.mine={name:own.name,answer:!koc && own.answer==='reserve'?null:own.answer,
    place:own.place};
  if(own?.pin)result.mine.hasPin=true;
  if(koc && own?.rating)result.mine.rating=own.rating;
  const correction=own?.correction;
  if(correction && now<correction.until && own.answer!==correction.answer && (koc || correction.answer!=='reserve'))
    result.mine.correction={answer:correction.answer,until:correction.until};
  return result;
}

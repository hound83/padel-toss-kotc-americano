const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const rounds = require('../round-planner.js');

const source = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const {fitAmericanoStrength:fit}=require('../ranking.js')();
const random = () => .5;

function ids(n){return Array.from({length:n},(_,i)=>i);}
function sort(players){return players.slice().sort((a,b)=>a-b);}

test('chosen pairs keep an entire team, a waiting place and both players through a court move',()=>{
  const groups=[[8,9],[1,3,5,7],[0,2,4,6]],pairs=[[2,3],[8,9]];
  const layout=rounds.arrangeOpening(groups,pairs,id=>id>7?100:id<2?80-id:0);
  assert.deepEqual(layout[0],[8,9]);
  assert.ok(layout[2].includes(0) && layout[1].includes(1));
  const c=layout.findIndex(row=>row.includes(3)),positions=[2,3].map(id=>layout[c].indexOf(id));
  assert.equal(Math.floor(positions[0]/2),Math.floor(positions[1]/2));
  const swap=rounds.openingMove(layout,pairs,3,9);
  assert.equal(swap.take.length,2);assert.deepEqual(swap.targets,[8,9]);
  assert.deepEqual(sort(swap.groups[0]),[2,3]);
  assert.deepEqual(sort(swap.groups.flat()),ids(10));
  assert.deepEqual(rounds.openingMove(swap.groups,pairs,9,2).groups,layout);
  assert.equal(rounds.openingMove(layout,pairs,2,3),null);
  const partial=[[],[0,1],[2,3,4,5]],vacant=rounds.openingMove(partial,[[2,3]],3,'vacant-1-3');
  assert.deepEqual(vacant.groups,[[],[0,1,2,3],[4,5]]);
  const single=rounds.openingMove([[],[4],[0,1,2,3]],[[2,3]],0,'vacant-1-2');
  assert.deepEqual(single.groups[2].slice(0,2),[2,3]);
  const intoOne=rounds.openingMove([[],[4],[0,1,2,3]],[[2,3]],3,'vacant-1-3');
  assert.deepEqual(intoOne.targets,[4,'vacant-1-1']);
  assert.deepEqual(intoOne.groups[1],[2,3,4]);
  assert.equal(rounds.openingMove([[],[0,1,4],[2,3]],[[2,3]],2,'vacant-1-3'),null);
  assert.deepEqual(groups,[[8,9],[1,3,5,7],[0,2,4,6]]);
});

test('KOC opening duos spread and rotate within available courts while fixed places take priority',()=>{
  const groups=[[12,13],[2,3,4,5],[1,6,7,8],[0,9,10,11]],duos=[[2,3],[4,5],[12,13]];
  const priority=id=>id>=12?100:id===0?80:id===1?60:0;
  const draw=rounds.arrangeOpening(groups,duos,priority,{spread:true});
  const court=(rows,id)=>rows.findIndex(row=>row.includes(id));
  assert.deepEqual(draw[0],[12,13]);assert.equal(court(draw,0),3);assert.equal(court(draw,1),2);
  assert.notEqual(court(draw,2),court(draw,4));
  const previousAssignment=Object.fromEntries(draw.flatMap((row,c)=>row.map(id=>[id,c])));
  const again=rounds.arrangeOpening(groups,duos,priority,{spread:true,previousAssignment});
  for(const [a,b] of duos.slice(0,2)){
    assert.equal(court(again,a),court(again,b));assert.notEqual(court(again,a),court(draw,a));
    const row=again[court(again,a)];assert.equal(Math.floor(row.indexOf(a)/2),Math.floor(row.indexOf(b)/2));
  }
  const pinned=rounds.arrangeOpening(groups,duos,id=>groups[1].includes(id)?35:priority(id),{spread:true});
  assert.deepEqual(sort(pinned[1]),[2,3,4,5]);
  assert.deepEqual(sort(pinned.flat()),ids(14));
  const partial=rounds.arrangeOpening([[],[6],[2,3,4,5],[0,1,7,8]],duos.slice(0,2),()=>0,{spread:true});
  assert.deepEqual(partial[1],[6]);assert.notEqual(court(partial,2),court(partial,4));
});

test('roster moves carry partner names as a block, including across Split Toss groups',()=>{
  const groups=[[0,1,2,3,4],[5,6,7,8]],pairs=[[0,1],[6,7]];
  const within=rounds.rosterMove(groups,pairs,1,4);
  assert.deepEqual(within.groups[0],[2,3,4,0,1]);assert.deepEqual(within.targets,[3,4]);
  const cross=rounds.rosterMove(groups,pairs,0,7);
  assert.deepEqual(cross.groups,[[6,7,2,3,4],[5,0,1,8]]);
  assert.equal(rounds.rosterMove(groups,pairs,1,0),null);
  assert.deepEqual(groups,[[0,1,2,3,4],[5,6,7,8]]);
});

test('guided KOC sends the losing pair on court 1 to the waiting place',()=>{
  const first = rounds.startKocRounds({0:1,1:1,2:1,3:1,4:2,5:2,6:2,7:2,8:0,9:0},2,10,fit,random);
  assert.equal(rounds.nextKocRound([first],10,fit,random),null);
  first.matches[0].score = [16,16];
  first.matches[1].score = [20,12];
  assert.equal(rounds.nextKocRound([first],10,fit,random),null);
  first.matches[0].score = [17,16];
  const next = rounds.nextKocRound([first],10,fit,random);
  assert.deepEqual(sort(next.waiting),sort(first.matches[0].teams[1]));
  assert.deepEqual(sort(next.matches[0].teams.flat()),[6,7,8,9]);
  assert.deepEqual(sort(next.matches[1].teams.flat()),[0,1,4,5]);
  assert.ok(rounds.validKocRounds([first,next],2,10));
  assert.ok(!rounds.validKocRounds([first,{...next,waiting:[8,9]}],2,10));
});

test('all players keep a unique place across rounds and repeat partners are avoidable when balanced',()=>{
  for(const courts of [2,4,12]){
    const assignment = Object.fromEntries(ids(courts*4).map(i=>[i,Math.floor(i/4)+1]));
    const history = [rounds.startKocRounds(assignment,courts,courts*4,fit,random)];
    for(let i=0;i<10;i++){
      history.at(-1).matches.forEach((match,index)=>{match.score = index%2 ? [19,18] : [15,17];});
      history.push(rounds.nextKocRound(history,courts*4,fit,random));
      assert.ok(rounds.validKocRounds(history,courts,courts*4));
    }
  }
  const assignment = {0:1,1:1,2:1,3:1,4:2,5:2,6:2,7:2};
  assert.equal(rounds.startKocRounds({...assignment,7:0},2,8,fit,random),null);
  const first = rounds.startKocRounds(assignment,2,8,fit,random);
  first.matches.forEach(match=>{match.score=[17,16];});
  const next = rounds.nextKocRound([first],8,()=>new Float64Array(8),random);
  assert.notDeepEqual(next.matches[0].teams,first.matches[0].teams);
  assert.ok(next.matches.every(match=>match.teams.every(pair=>pair[0]<4 !== pair[1]<4)));
  const uneven = rounds.nextKocRound([first],8,()=>[.6,.6,0,0,-.6,-.6,0,0],random);
  assert.ok(uneven.matches[1].teams.every(pair=>pair[0]<4 !== pair[1]<4));
});

test('crossed pairing picks the closer of the two splits even when the old pairs would tie',()=>{
  const first = {number:1,waiting:[],matches:[
    {court:1,teams:[[0,1],[2,3]],score:[17,16]},
    {court:2,teams:[[4,5],[6,7]],score:[17,16]}
  ]};
  const strength = () => [1,-1,0,0,.8,-.8,0,0];
  const next = rounds.nextKocRound([first],8,strength,random,{crossed:true});
  assert.deepEqual(next.matches[1].teams,[[0,5],[1,4]]);
});

test('crossed pairing separates arriving partners, including the returning waiting pair',()=>{
  for(const courts of [2,4,12]){
    for(const waiting of [0,2]){
      const count = courts*4+waiting;
      const assignment = Object.fromEntries(ids(count).map(i=>[i,i < courts*4 ? Math.floor(i/4)+1 : 0]));
      const options = {crossed:true};
      const history = [rounds.startKocRounds(assignment,courts,count,fit,random,options)];
      for(let i=0;i<8;i++){
        const last = history.at(-1);
        last.matches.forEach((match,index)=>{match.score = index%2 ? [19,18] : [15,17];});
        const previousPairs = last.matches.flatMap(match=>match.teams).map(sort);
        if (last.waiting.length) previousPairs.push(sort(last.waiting));
        const next = rounds.nextKocRound(history,count,fit,random,options);
        next.matches.forEach(match=>match.teams.map(sort).forEach(pair=>{
          assert.ok(!previousPairs.some(([a,b])=>a===pair[0] && b===pair[1]));
        }));
        if (waiting) assert.deepEqual(next.waiting,last.matches[0].teams[0]);
        history.push(next);
        assert.ok(rounds.validKocRounds(history,courts,count));
      }
    }
  }
});

test('two marked players start in separate teams and their hint fades with games played',()=>{
  const assignment = {0:1,1:1,2:1,3:1,4:2,5:2,6:2,7:2};
  const options = {crossed:true,hintedPlayers:[2,3]};
  const first = rounds.startKocRounds(assignment,2,8,fit,random,options);
  assert.ok(first.matches[0].teams.every(pair=>pair.some(p=>p<2) && pair.some(p=>p>=2)));
  const neutral = rounds.startKocRounds(assignment,2,8,fit,random,{crossed:true});
  assert.deepEqual(rounds.startKocRounds(assignment,2,8,fit,random,
    {crossed:true,hintedPlayers:[0,1,2,3]}),neutral);

  const played = {number:1,waiting:[],matches:[
    {court:1,teams:[[0,1],[2,3]],score:[17,15]},
    {court:2,teams:[[4,5],[6,7]],score:[17,15]}
  ]};
  for(const [count,expected] of [[1,.0625-.2],[3,.0625-.12],[6,.0625]]){
    const history = Array.from({length:count},(_,i)=>({...played,number:i+1}));
    rounds.nextKocRound(history,8,(games,n)=>{
      assert.ok(Math.abs(games[0].margin-expected)<1e-10);
      assert.equal(games[1].margin,.0625);
      return fit(games,n);
    },random,options);
  }
});

test('manual clock can be adjusted while running and resets to the start duration',()=>{
  let clock = rounds.createClock(720);
  clock = rounds.changeClock(clock,'set',1000,500);
  assert.equal(clock.deadline,null);
  clock = rounds.changeClock(clock,'start',2000);
  clock = rounds.changeClock(clock,'adjust',22000,-60);
  assert.equal(rounds.remainingMillis(clock,22000),420000);
  clock = rounds.changeClock(clock,'adjust',23000,60);
  assert.equal(rounds.remainingMillis(clock,24000),478000);
  clock = rounds.changeClock(clock,'pause',24000);
  assert.equal(rounds.remainingMillis(clock,900000),478000);
  clock = rounds.changeClock(clock,'reset',900000);
  assert.equal(rounds.remainingMillis(clock,910000),500000);
  assert.equal(clock.started,false);
  clock = rounds.changeClock(clock,'start',1000000);
  assert.equal(rounds.remainingMillis(clock,1500000),0);
  clock = rounds.changeClock(clock,'adjust',1500000,60);
  assert.equal(clock.deadline,null);
  assert.equal(rounds.remainingMillis(clock,1600000),60000);
});

test('schedule preview counts consecutive breaks and partnership repeats',()=>{
  const match = {team1:['Ada','Bo'],team2:['Cem','Dee']};
  const summary = rounds.summarizeSchedule([{rounds:[
    {round:1,courts:[match],resting:['Evi','Fay']},
    {round:2,courts:[match],resting:['Evi']},
    {round:4,courts:[match],resting:['Evi']}
  ]}]);
  assert.deepEqual(summary.rest,[['Evi',2]]);
  assert.deepEqual(summary.repeats,[{names:['Ada','Bo'],count:3},{names:['Cem','Dee'],count:3}]);
});

test('explicit levels balance opening KOC teams and preserve court assignments',()=>{
  const levels=[-1,-1,1,1,0,0,0,0];
  const assignment=Object.fromEntries(ids(8).map(i=>[i,1+Math.floor(i/4)]));
  for(const crossed of [true,false]){
    const first=rounds.startKocRounds(assignment,2,8,fit,random,{levels,crossed});
    assert.deepEqual(sort(first.matches[0].teams.flat()),[0,1,2,3]);
    first.matches[0].teams.forEach(team=>assert.equal(levels[team[0]]+levels[team[1]],0));
  }
});

const tournament = require('../tournament.js');
test('Fixed pairs have unique opponents, no double bookings and fair play counts',()=>{
  for(let n=2;n<=48;n++)for(const courts of [2,3,4,7,12]){
    const {complete,capacity,total}=tournament.plan(n*2,courts,{start:'21:00',end:'23:00',finals:'none'});
    for(const count of new Set([1,Math.ceil(n/(2*capacity)),Math.ceil(complete/3),Math.min(7,complete),complete])){
      const games=tournament.fixtures(n,courts,count),pairs=new Set(),played=Array(n).fill(0);
      assert.equal(games.length,count);
      for(const round of games){
        assert.ok(round.length<=capacity && round.length>0);
        assert.equal(new Set(round.flat()).size,round.length*2);
        for(const [a,b] of round){
          played[a]++;played[b]++;
          const key=[a,b].sort().join('/');
          assert.ok(!pairs.has(key));pairs.add(key);
        }
      }
      assert.equal(pairs.size,Math.min(capacity*count,total));
      if(count*capacity*2>=n)assert.ok(played.every(matches=>matches>0));
      assert.ok(Math.max(...played)-Math.min(...played)<=1,[n,courts,count,played].join(' '));
    }
  }
});
test('Rating draw, manual pairs, locked teams, final seeds and results',()=>{
 const players=Array.from('ABCDEFGH',(name,i)=>({name,rating:i+2,group:i%2}));
 const pairs=tournament.draw(players,'rating');
 assert.deepEqual(pairs,[['A','H'],['B','G'],['C','F'],['D','E']]);
 assert.deepEqual(tournament.draw(players,'manual').flat(),players.map(p=>p.name));
 assert.deepEqual(tournament.draw(players,'random',pairs,[2])[2],pairs[2]);
 const s={team:{method:'rating',players,pairs,locked:[],finals:'all',scoring:'match'},courts:2,pools:[{rounds:[tournament.round(pairs,[[0,1],[2,3]],1)]}],scores:{}};
 assert.ok(!tournament.addFinals(s));
 s.scores={'main-1-1':{t1:3,t2:5},'main-2-1':{t1:6,t2:2}};
 assert.deepEqual(tournament.ranking(s).rows.map(r=>r.id),[2,1,0,3]);
 assert.ok(tournament.addFinals(s));
 assert.ok(!tournament.addFinals(s));
 assert.ok(tournament.valid(s));
 const final=s.pools[0].rounds[1];
 assert.deepEqual(final.courts.map(c=>c.ids),[[2,1],[0,3]]);
 s.scores['main-1-2']={t1:5,t2:5};s.scores['main-2-2']={t1:1,t2:2};
 assert.ok(!tournament.complete(s,final));
 s.scores['main-1-2'].t2=6;
 assert.deepEqual(tournament.ranking(s).rows.map(r=>r.id),[1,2,3,0]);
 assert.equal(tournament.board(s).title,'Eindstand');
});

test('Clock slots, changeovers, time jumps and finals stay anchored to the original deadline',()=>{
  const base={round:1,play:20,gap:60,auto:true};
  const timer={...base,clock:rounds.changeClock(rounds.slotClock(base,true),'start',0)};
  assert.equal(timer.clock.deadline,19*60000);
  assert.equal(rounds.advanceTimer(timer,18*60000,3),timer);
  const change=rounds.advanceTimer(timer,19*60000+1250,3);
  assert.equal(change.interval,true);
  assert.equal(change.clock.deadline,20*60000);
  const second=rounds.advanceTimer(change,21*60000,3);
  assert.equal(second.round,2);
  assert.equal(second.clock.deadline,39*60000);
  assert.equal(second.interval,false);
  const last=rounds.advanceTimer(timer,61*60000,3);
  assert.equal(last.round,3);
  assert.equal(last.clock.deadline,60*60000);
  assert.equal(rounds.remainingMillis(last.clock,61*60000),0);
  assert.equal(rounds.advanceTimer(timer,61*60000,Infinity,true).round,1);
  assert.equal(rounds.advanceTimer({...timer,auto:false},25*60000,3).round,1);
  const paused={...change,clock:rounds.changeClock(change.clock,'pause',19*60000+4000)};
  assert.equal(rounds.advanceTimer(paused,61*60000,3),paused);
  assert.equal(rounds.remainingMillis(paused.clock,61*60000),56000);
  const long=rounds.changeClock(rounds.createClock(240*60),'start',0);
  assert.equal(rounds.changeClock(long,'adjust',0,-60).deadline,239*60000);
});

function mexicano(count, courts, rounds) {
  const players = Array.from({length: 2 * count}, (_, i) => ({name:'P' + i}));
  const pairs = tournament.draw(players, 'manual');
  const games = tournament.fixtures(count, courts, 1)[0];
  return {courts, rounds, scores:{}, team:{players, pairs, locked:[], method:'random', mexicano:true,
    scoring:'total', finals:'none'}, pools:[{endRound:1, rounds:[tournament.round(pairs, games, 1)]}]};
}

test('Team Mexicano uses confirmed team scores, preserves draws and delays finals', () => {
  const s = mexicano(4, 2, 3);
  const pool = s.pools[0];
  pool.rounds[0] = tournament.round(s.team.pairs, [[0,1],[2,3]], 1);
  assert.equal(tournament.nextMexicano(s), false);
  s.scores['main-1-1'] = {t1:10,t2:22};
  s.scores['main-2-1'] = {t1:25};
  assert.equal(tournament.nextMexicano(s), false);
  s.scores['main-2-1'].t2 = 7;
  assert.equal(tournament.board(s).title, 'Teamklassement');
  assert.equal(tournament.nextMexicano(s), true);
  assert.deepEqual(pool.rounds[1].courts.map(c=>c.ids), [[2,1],[0,3]]);
  const firstTwo = structuredClone(pool.rounds);
  s.scores['main-1-1'] = {t1:20,t2:12};
  s.scores['main-1-2'] = s.scores['main-2-2'] = {t1:16,t2:16};
  s.team.finals = 'top';
  assert.equal(tournament.addFinals(s), false);
  assert.ok(tournament.nextMexicano(s));
  assert.deepEqual(pool.rounds.slice(0,2), firstTwo);
  assert.deepEqual(pool.rounds[2].courts.map(c=>c.ids), [[2,0],[1,3]]);
  s.scores['main-1-3'] = s.scores['main-2-3'] = {t1:16,t2:16};
  assert.equal(tournament.nextMexicano(s), false);
  assert.ok(tournament.addFinals(s));
  assert.ok(tournament.valid(s));
  assert.equal(tournament.nextMexicano(s), false);
  pool.rounds[1].courts[1].ids[0] = 2;
  assert.equal(tournament.valid(s), false);
});

test('Team Mexicano balances rest and keeps teams intact across repeats and odd or crowded draws', () => {
  assert.equal(tournament.plan(8, 2, {mexicano:true,start:'21:00',end:'23:00',finals:'none'}).rounds,6);
  for (const count of [2,3,5,6,9,13,16,23,48]) for (const courts of [2,3,4,12]) {
    const s = mexicano(count,courts,25);
    for(let i=1;i<=25;i++) {
      const current=s.pools[0].rounds.at(-1);
      assert.equal(current.round, i);
      assert.equal(current.courts.length,Math.min(courts,Math.floor(count/2)));
      const all=current.resting.slice();
      for (const c of current.courts) {
        assert.deepEqual([c.team1,c.team2], c.ids.map(k=>s.team.pairs[k]));
        all.push(...c.team1,...c.team2);
        s.scores['main-'+c.courtIndex+'-'+i]={t1:16+i%6,t2:16-i%6};
      }
      assert.deepEqual(all.sort(),s.team.pairs.flat().sort());
      const played=tournament.ranking(s).rows.map(r=>r.played);
      assert.ok(Math.max(...played)-Math.min(...played)<=1);
      assert.ok(tournament.valid(s));
      assert.equal(tournament.nextMexicano(s),i<25);
    }
    assert.equal(tournament.board(s).title,'Eindstand');
  }
});

test('Nine pairs on four courts: one fixed lottery for six rests regardless of results or scoring',()=>{
  const base=mexicano(9,4,6);
  base.pools[0].rounds[0]=tournament.round(base.team.pairs,[[4,1],[5,7],[0,2],[8,3]],1);
  const original=structuredClone(base);
  const rests=tournament.restSchedule(base);
  assert.deepEqual(base,original);
  assert.equal(rests.length,6);
  assert.deepEqual(rests[0],[6]);
  assert.equal(new Set(rests.flat()).size,6);
  for(const scoring of ['match','total']) for(const reverse of [false,true]){
    let s=structuredClone(base);
    s.team.scoring=scoring;
    for(let i=1;i<=6;i++){
      const rd=s.pools[0].rounds.at(-1);
      assert.deepEqual(rd.resting,s.team.pairs[rests[i-1][0]]);
      for(const c of rd.courts){
        const high=16+c.courtIndex,low=32-high;
        s.scores['main-'+c.courtIndex+'-'+i]=reverse?{t1:low,t2:high}:{t1:high,t2:low};
      }
      assert.deepEqual(tournament.restSchedule(s),rests);
      if(i===6)break;
      const drawn=structuredClone(s.pools[0].rounds);
      const active=tournament.ranking(s).rows.map(r=>r.id).filter(id=>!rests[i].includes(id));
      assert.ok(tournament.nextMexicano(s));
      assert.deepEqual(s.pools[0].rounds.at(-1).courts.flatMap(c=>c.ids),active);
      assert.deepEqual(s.pools[0].rounds.slice(0,i),drawn);
      s=JSON.parse(JSON.stringify(s));
      assert.deepEqual(tournament.restSchedule(s),rests);
    }
    const result=tournament.ranking(s);
    assert.ok(result.average);
    assert.deepEqual(result.rows.map(r=>r.played).sort(),[5,5,5,5,5,5,6,6,6]);
    for(const row of result.rows) assert.equal(row.value,row.points/row.played);
  }
});

test('Published legacy rounds, including different rests, stay fixed after substitution or score correction',()=>{
  const s=mexicano(9,4,6),pool=s.pools[0];
  const plan=tournament.restSchedule(s);
  const legacyRest=plan[2][0];
  const active=ids(9).filter(id=>id!==legacyRest);
  pool.rounds.push(tournament.round(s.team.pairs,Array.from({length:4},(_,i)=>active.slice(2*i,2*i+2)),2));
  pool.endRound=2;
  for(const rd of pool.rounds)for(const c of rd.courts)s.scores['main-'+c.courtIndex+'-'+rd.round]={t1:20,t2:12};
  const fixed=structuredClone(pool.rounds);
  const revised=tournament.restSchedule(s);
  assert.deepEqual(revised.slice(0,2),[plan[0],[legacyRest]]);
  assert.equal(new Set(revised.flat()).size,6);
  s.scores['main-1-1']={t1:9,t2:23};
  s.team.pairs[revised[2][0]][0]='Invaller';
  assert.ok(tournament.nextMexicano(s));
  assert.deepEqual(tournament.restSchedule(s),revised);
  assert.deepEqual(pool.rounds.slice(0,2),fixed);
  assert.ok(pool.rounds[2].resting.includes('Invaller'));
});

test('Rest rotations fill courts, limit the play gap to one and avoid consecutive rests where possible',()=>{
  for(let n=2;n<=48;n++)for(let courts=2;courts<=12;courts++){
    const s=mexicano(n,courts,2*n);
    const seats=Math.min(2*courts,n-n%2),counts=Array(n).fill(0);
    const plan=tournament.restSchedule(s);
    if(seats===n){assert.deepEqual(plan,[]);continue;}
    for(const [i,rest] of plan.entries()){
      assert.equal(rest.length,n-seats);
      assert.equal(new Set(rest).size,rest.length);
      if(i && seats*2>=n)assert.ok(rest.every(id=>!plan[i-1].includes(id)));
      for(const id of rest) counts[id]++;
      assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
    }
    assert.ok(counts.every(x=>x===2*(n-seats)));
  }
});

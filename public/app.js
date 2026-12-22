(function(){
'use strict';
var S={ready:false,me:null,profiles:{},friends:[],slates:[],offers:[],payments:[],tab:'games',gs:'NFL',auth:'in',msg:'',busy:false},sheet=null,B=null,toastT=0,lastData='',unsub=null;
var DATA={asOf:null,fetched:0,games:[],by:{},ok:false,err:false};
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(p){return p+Math.random().toString(36).slice(2,8)}
function money(c){c=Math.abs(c);return '$'+(c%100===0?String(c/100):(c/100).toFixed(2))}
function fmtDate(t){try{return new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){return ''}}
function lineStr(n){return n===0?'PK':(n>0?'+':'−')+Math.abs(n)}
function num(n){return (Math.round(n*2)/2).toString()}
function tm(iso){try{return new Date(iso).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}catch(e){return ''}}
function dayKey(iso){var d=new Date(iso);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()}
function dayLabel(iso){
  var d=new Date(iso),n=new Date(),t=new Date(n.getFullYear(),n.getMonth(),n.getDate()),x=new Date(d.getFullYear(),d.getMonth(),d.getDate()),diff=Math.round((x-t)/86400000);
  var base=d.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'});
  return diff===0?'Today · '+base:diff===1?'Tomorrow · '+base:base;
}
function whenStr(iso,ap){
  if(!iso)return '';var d=new Date(iso);
  if(ap)return d.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'})+' · time TBD';
  return d.toLocaleDateString([], {weekday:'short'})+' '+tm(iso);
}

/* ---------- data: teams, ranges, stats ---------- */
var TEAMS={
NFL:{HOU:['Texans','#03202F','#A71930'],PHI:['Eagles','#004C54','#A5ACAF'],GB:['Packers','#203731','#FFB612'],CHI:['Bears','#0B162A','#C83803'],BUF:['Bills','#00338D','#C60C30'],DEN:['Broncos','#FB4F14','#002244'],LAR:['Rams','#003594','#FFA300'],SEA:['Seahawks','#002244','#69BE28'],CIN:['Bengals','#FB4F14','#000000'],IND:['Colts','#002C5F','#A2AAAD'],WAS:['Commanders','#5A1414','#FFB612'],MIN:['Vikings','#4F2683','#FFC62F'],ARI:['Cardinals','#97233F','#000000'],NO:['Saints','#D3BC8D','#101820'],CAR:['Panthers','#0085CA','#101820'],PIT:['Steelers','#FFB612','#101820'],CLE:['Browns','#FF3C00','#311D00'],BAL:['Ravens','#241773','#9E7C0C'],LAC:['Chargers','#0080C6','#FFC20E'],MIA:['Dolphins','#008E97','#FC4C02'],NE:['Patriots','#002244','#C60C30'],NYJ:['Jets','#125740','#FFFFFF'],TB:['Buccaneers','#D50A0A','#34302B'],ATL:['Falcons','#A71930','#000000'],TEN:['Titans','#4B92DB','#0C2340'],LV:['Raiders','#A5ACAF','#000000'],SF:['49ers','#AA0000','#B3995D'],KC:['Chiefs','#E31837','#FFB81C'],JAX:['Jaguars','#006778','#D7A22A'],DAL:['Cowboys','#003594','#869397'],NYG:['Giants','#0B2265','#A71930'],DET:['Lions','#0076B6','#B0B7BC']},
NBA:{ATL:['Hawks','#E03A3E','#C1D32F'],BOS:['Celtics','#007A33','#BA9653'],BKN:['Nets','#111111','#FFFFFF'],CHA:['Hornets','#1D1160','#00788C'],CHI:['Bulls','#CE1141','#111111'],CLE:['Cavaliers','#860038','#FDBB30'],DAL:['Mavericks','#00538C','#B8C4CA'],DEN:['Nuggets','#0E2240','#FEC524'],DET:['Pistons','#C8102E','#1D42BA'],GSW:['Warriors','#1D428A','#FFC72C'],HOU:['Rockets','#CE1141','#C4CED4'],IND:['Pacers','#002D62','#FDBB30'],LAC:['Clippers','#C8102E','#1D428A'],LAL:['Lakers','#552583','#FDB927'],MEM:['Grizzlies','#5D76A9','#12173F'],MIA:['Heat','#98002E','#F9A01B'],MIL:['Bucks','#00471B','#EEE1C6'],MIN:['Timberwolves','#0C2340','#236192'],NOP:['Pelicans','#0C2340','#C8102E'],NYK:['Knicks','#006BB6','#F58426'],OKC:['Thunder','#007AC1','#EF3B24'],ORL:['Magic','#0077C0','#C4CED4'],PHI:['76ers','#006BB6','#ED174C'],PHX:['Suns','#1D1160','#E56020'],POR:['Trail Blazers','#E03A3E','#111111'],SAC:['Kings','#5A2D81','#63727A'],SAS:['Spurs','#C4CED4','#111111'],TOR:['Raptors','#CE1141','#111111'],UTA:['Jazz','#002B5C','#F9A01B'],WAS:['Wizards','#002B5C','#E31837']}};
var FALL=[['#1f3a5f','#d4d4d4'],['#5f1f2e','#d4d4d4'],['#1f5f3a','#d4d4d4'],['#4a3a1f','#e8c96a'],['#3a1f5f','#d4d4d4'],['#1f4f5f','#d4d4d4'],['#5f3a1f','#d4d4d4'],['#33363a','#e8c96a']];
var SPORTS=[['NFL','NFL'],['NCAAF','College'],['NBA','NBA'],['NHL','NHL'],['MLB','MLB'],['UFC','UFC']];
var RNG={NFL:{sp:[-35,35],tot:[20,80],tdef:44.5},NCAAF:{sp:[-60,60],tot:[30,90],tdef:52.5},NBA:{sp:[-35,35],tot:[180,270],tdef:225.5},NHL:{sp:[-5.5,5.5],tot:[3.5,9.5],tdef:5.5},MLB:{sp:[-5.5,5.5],tot:[4.5,14.5],tdef:8.5}};
var STATS={
NFL:[['Passing yards',249.5,100,450],['Rushing yards',64.5,10,200],['Receiving yards',59.5,10,200],['Receptions',5.5,1,15],['Passing TDs',1.5,0,5]],
NBA:[['Points',24.5,5,50],['Rebounds',7.5,1,20],['Assists',6.5,1,18],['3-pointers made',2.5,0,8],['Points + rebounds + assists',35.5,10,70]],
MLB:[['Hits',1.5,0,4],['Strikeouts (pitcher)',5.5,0,15],['Total bases',1.5,0,6],['Home runs',0.5,0,3],['RBIs',0.5,0,5]],
NHL:[['Shots on goal',2.5,0,8],['Points',0.5,0,4],['Goals',0.5,0,3],['Saves (goalie)',27.5,10,50]]};
var SPORT_HUE={NFL:210,NCAAF:140,NBA:20,MLB:350,NHL:190};
function hash(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h}
var COL={};
var LOGO={};
function regColors(g){if(g.ac)COL[g.lg+':'+g.a]=g.ac;if(g.hc)COL[g.lg+':'+g.h]=g.hc;if(g.al)LOGO[g.lg+':'+g.a]=g.al;if(g.hl)LOGO[g.lg+':'+g.h]=g.hl}
function tinfo(sp,ab,name){
  var c=COL[sp+':'+ab],t=TEAMS[sp]&&TEAMS[sp][ab];if(c)return [name||(t&&t[0])||ab,c[0],c[1]];if(t)return [name||t[0],t[1],t[2]];
  var f=FALL[hash(sp+ab)%FALL.length];return [name||ab,f[0],f[1]];
}
function lum(hex){var r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;return .2126*r+.7152*g+.0722*b}
function badge(sp,ab,sz){
  var t=tinfo(sp,ab),u=LOGO[sp+':'+ab],fg=lum(t[1])>.55?'#111':'#fff',fs=Math.max(8,Math.round(sz*(ab.length>2?.3:.36)));
  var img=u?'<img alt="" loading="lazy" src="'+esc(u.replace('/500/','/500-dark/'))+'" data-fb="'+esc(u)+'" onload="this.parentNode.classList.add(\'ok\')" onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb=\'\'}else{this.remove()}">':'';
  return '<span class="bdg" style="width:'+sz+'px;height:'+sz+'px;background:'+t[1]+';color:'+fg+';font-size:'+fs+'px" aria-hidden="true"><i>'+esc(ab.slice(0,3))+'</i>'+img+'</span>';
}
function initials(n){var p=String(n).trim().split(/\s+/);return ((p[0]||'?').charAt(0)+(p.length>1?p[p.length-1].charAt(0):'')).toUpperCase()}
function pbadge(sp,name,sz){return '<span class="pbadge" style="width:'+sz+'px;height:'+sz+'px;background:hsl('+(SPORT_HUE[sp]||0)+' 45% 30%)" aria-hidden="true">'+esc(initials(name))+'</span>'}

/* ---------- live score feed ---------- */
function gst(g){return g.st==='live'?'live':g.st==='final'?'final':'up'}
function gameOf(l){return l&&l.ref?DATA.by[l.ref]:null}
var pollT=0;
function anyLive(){return DATA.games.some(function(g){return g.st==='live'})}
function schedulePoll(){clearTimeout(pollT);pollT=setTimeout(function(){if(document.hidden){schedulePoll();return}loadData()},anyLive()?15000:60000)}
function loadData(){
  var url=DB.mode==='mock'?'demo-scores.json':'/api/scores';
  fetch(url,{cache:'no-store'}).then(function(r){return r.ok?r.json():Promise.reject()}).then(function(d){
    DATA.asOf=d.asOf;DATA.fetched=Date.now();DATA.games=d.games||[];DATA.by={};DATA.games.forEach(function(g){DATA.by[g.k]=g;regColors(g)});DATA.ok=true;DATA.err=false;
    syncResults();render();schedulePoll();
  }).catch(function(){if(!DATA.ok)DATA.err=true;render();schedulePoll()});
}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&DATA.ok&&Date.now()-DATA.fetched>20000)loadData()});

/* ---------- legs ---------- */
function rangeFor(l){
  var r=RNG[l.sport]||RNG.NFL;
  if(l.kind==='spread')return r.sp;
  if(l.kind==='total')return r.tot;
  var st=(STATS[l.sport]||[]).find(function(s){return s[0]===l.stat});return st?[st[2],st[3]]:[0,Math.max(5,Math.ceil(l.line*2+5))];
}
function gameLeg(g,kind){
  var r=RNG[g.lg]||RNG.NFL,vegas=kind==='spread'?g.spr:g.tot;
  return {id:uid('l_'),sport:g.lg,kind:kind,a:g.a,h:g.h,an:g.an,hn:g.hn,t:g.t,ap:g.ap?1:0,line:vegas!=null?vegas:(kind==='spread'?0:r.tdef),vegas:vegas!=null?vegas:null,ref:g.k,src:g.k+':'+kind,result:null,live:null};
}
function sideLabel(l,s){
  if(l.kind==='spread')return s==='a'?l.a+' '+lineStr(-l.line):l.h+' '+lineStr(l.line);
  return (s==='a'?'Over ':'Under ')+l.line;
}
function legTitle(l){
  if(l.kind==='prop')return l.player+' · '+l.stat;
  return l.a+' @ '+l.h+' · '+(l.kind==='spread'?'Spread':'Total');
}
function legWhen(l){var g=gameOf(l);return g?whenStr(g.t,g.ap):(l.t?whenStr(l.t,l.ap):(l.day||''))}
function outcome(l,v){
  if(l.kind==='spread'){var m=v.b-v.a+l.line;return m>0?'b':m<0?'a':'push'}
  if(l.kind==='total'){var t=v.a+v.b;return t>l.line?'a':t<l.line?'b':'push'}
  return v.v>l.line?'a':v.v<l.line?'b':'push';
}
function coverMargin(l,v){if(l.kind==='spread')return Math.abs(v.b-v.a+l.line);if(l.kind==='total')return Math.abs(v.a+v.b-l.line);return Math.abs(v.v-l.line)}
/* effective result and live values: games on the feed grade themselves; props and custom legs use manual entries */
function effRes(l){
  var g=gameOf(l);
  if(g&&gst(g)==='final'&&g.as!=null)return {a:g.as,b:g.hs,confirmed:true,auto:true};
  return l.result;
}
function effLive(l){
  var g=gameOf(l);
  if(g&&(gst(g)==='live'||gst(g)==='final')&&g.as!=null)return {a:g.as,b:g.hs,note:g.p||(gst(g)==='final'?'Final':''),auto:true};
  return l.live;
}
function lstate(l){
  var g=gameOf(l);
  if(g)return gst(g);
  var r=l.result;if(r&&r.confirmed)return 'final';
  return l.live?'live':'up';
}

/* ---------- state ---------- */
function apply(d){
  S.me=d.me;S.profiles={};d.profiles.forEach(function(p){S.profiles[p.id]=p});S.friends=d.friends;
  S.slates=d.slates;S.offers=d.offers;S.payments=d.payments;
  syncResults();
}
function reload(){return DB.loadAll().then(function(d){apply(d);render()}).catch(function(e){toast('Could not refresh: '+e.message)})}
function enter(){
  return DB.loadAll().then(function(d){apply(d);S.ready=true;S.msg='';var q=/[?&]tab=(games|pos|board|bal|me)\b/.exec(location.search);if(q&&!S.tabSet){S.tab=q[1];S.tabSet=1}render();pushCheck();useInvite();if(unsub)unsub();unsub=DB.subscribe(reload)}).catch(function(e){S.ready=true;S.msg='Could not load your data: '+e.message;render()});
}
/* write a changed slate; on conflict (friend edited at the same moment) reload and ask to retry */
function persist(sl,note){
  render();
  return DB.saveSlate(sl).then(function(){if(note)toast(note);render();return true}).catch(function(e){
    if(e.conflict){toast('Your friend just changed this. Refreshed, try again.');return reload()}
    toast('Could not save: '+e.message);return reload();
  });
}
/* games that finished get their score written onto the leg so the result survives after the feed drops the game */
function syncResults(){
  if(!S.me)return;
  S.slates.forEach(function(sl){
    var ch=false;
    sl.legs.forEach(function(l){var g=gameOf(l);if(g&&gst(g)==='final'&&g.as!=null&&!l.result){l.result={a:g.as,b:g.hs,confirmed:true,auto:true};ch=true}});
    if(ch&&sl.picks.length)DB.saveSlate(sl).catch(function(e){if(e.conflict)reload()});
  });
}
/* ---------- model ---------- */
function V(){return S.me.id}
function people(){return Object.keys(S.profiles).map(function(k){return S.profiles[k]})}
function person(id){return S.profiles[id]}
function pname(id){var p=person(id);return p?p.name:'Someone'}
function nameOf(id){return id===V()?'You':pname(id)}
function verb(id,a,b){return id===V()?a:b}
function hue(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))%360;return h}
function av(id){var n=pname(id);return '<span class="av" style="background:hsl('+hue(id)+' 48% 36%)" aria-hidden="true">'+esc(n.charAt(0).toUpperCase())+'</span>'}
function slOrder(sl){return sl.picks.length%2===0?sl.opp:sl.creator}
function slStatus(sl){if(sl.picks.length<sl.legs.length)return 'drafting';return sl.legs.every(function(l){var r=effRes(l);return r&&r.confirmed})?'done':'live'}
function pickOf(sl,lid){return sl.picks.find(function(p){return p.lid===lid})}
function otherP(sl,id){return id===sl.creator?sl.opp:sl.creator}
function holder(sl,lid,side){var p=pickOf(sl,lid);if(!p)return null;return p.side===side?p.by:otherP(sl,p.by)}
function mySide(sl,l,v){var p=pickOf(sl,l.id);if(!p)return null;return p.by===v?p.side:(p.side==='a'?'b':'a')}
function grade(sl,l){
  var r=effRes(l);if(!r||!r.confirmed||!pickOf(sl,l.id))return null;
  var o=outcome(l,r);if(o==='push')return {push:true};
  var w=holder(sl,l.id,o);return {winner:w,loser:otherP(sl,w),side:o};
}
function slDebts(sl){var out=[];sl.legs.forEach(function(l){var g=grade(sl,l);if(g&&!g.push)out.push({from:g.loser,to:g.winner,c:sl.stakeC})});return out}
function allDebts(){var out=[];S.slates.forEach(function(s){out=out.concat(slDebts(s))});return out}
function pairNet(a,b){
  var n=0;
  allDebts().forEach(function(d){if(d.from===b&&d.to===a)n+=d.c;else if(d.from===a&&d.to===b)n-=d.c});
  S.payments.forEach(function(p){if(p.from===b&&p.to===a)n-=p.c;else if(p.from===a&&p.to===b)n+=p.c});
  return n;
}
function totalNet(v){var n=0;people().forEach(function(p){if(p.id!==v)n+=pairNet(v,p.id)});return n}
function inSlate(sl,v){return sl.creator===v||sl.opp===v}
function manualPending(sl,v){return sl.legs.some(function(l){return !gameOf(l)&&l.result&&!l.result.confirmed&&l.result.by!==v})}
function needsMe(sl){
  var v=V();if(!inSlate(sl,v))return false;
  if(manualPending(sl,v))return true;
  return slStatus(sl)==='drafting'&&slOrder(sl)===v;
}
function mine(){var v=V();return S.slates.filter(function(s){return inSlate(s,v)}).sort(function(a,b){return b.created-a.created})}
function betsOn(k){var v=V(),n=0;mine().forEach(function(sl){sl.legs.forEach(function(l){if(l.ref===k&&pickOf(sl,l.id))n++})});return n}

/* ---------- leg views ---------- */
function teamCol(sp,ab,name,line,hold,isMine,lid){
  return '<div class="tm'+(isMine?' mine':'')+'">'+badge(sp,ab,46)+'<span class="nick">'+esc(tinfo(sp,ab,name)[0])+'</span>'+(line==null?'':'<span'+(lid?' id="'+lid+'"':'')+' class="ln '+(line<0?'fav':'dog')+'">'+lineStr(line)+'</span>')+(hold?'<span class="hold">'+av(hold)+esc(nameOf(hold))+'</span>':'')+'</div>';
}
function sidesStrip(l,sl,key){
  var h='<div class="sd2">';
  ['a','b'].forEach(function(s){
    var hd=sl?holder(sl,l.id,s):null;
    h+='<div'+(hd&&hd===V()?' class="mine"':'')+'><b'+(key!=null?' id="sd-'+s+'-'+key+'"':'')+'>'+esc(sideLabel(l,s))+'</b><span class="hold">'+(hd?av(hd)+esc(nameOf(hd)):'&nbsp;')+'</span></div>';
  });
  return h+'</div>';
}
function legBody(l,sl,key){
  if(l.kind==='prop'){
    return '<div class="prop"><div class="pl">'+pbadge(l.sport,l.player,44)+'<div style="min-width:0"><b>'+esc(l.player)+'</b><div class="note">'+esc(l.sport)+' · '+esc(l.stat)+'</div></div></div><div class="pln"><span class="note">Line</span><b'+(key!=null?' id="tl-'+key+'"':'')+'>'+l.line+'</b></div></div>'+sidesStrip(l,sl,key);
  }
  var sp=l.kind==='spread',ah=sl&&sp?holder(sl,l.id,'a'):null,hh=sl&&sp?holder(sl,l.id,'b'):null,mid;
  mid=sp?'<div class="mid"><span>@</span></div>':'<div class="mid tot"><span>O/U</span><b'+(key!=null?' id="tl-'+key+'"':'')+'>'+l.line+'</b></div>';
  var h='<div class="gm">'+teamCol(l.sport,l.a,l.an,sp?-l.line:null,ah,ah&&ah===V(),key!=null&&sp?'ln-a-'+key:'')+mid+teamCol(l.sport,l.h,l.hn,sp?l.line:null,hh,hh&&hh===V(),key!=null&&sp?'ln-h-'+key:'')+'</div>';
  if(!sp)h+=sidesStrip(l,sl,key);
  return h;
}
function miniLeg(l){return '<span class="pr">'+(l.kind==='prop'?pbadge(l.sport,l.player,22):badge(l.sport,l.a,22)+badge(l.sport,l.h,22))+'</span>'}
function scoreLine(l,v){return l.kind==='prop'?String(v.v):l.a+' '+v.a+' · '+l.h+' '+v.b}
function coverInfo(sl,l,v,vals){
  /* returns [text, cls] describing how viewer v is doing right now */
  if(!vals)return ['','mut'];
  if(l.kind==='prop'){if(vals.v==null)return ['','mut'];}else if(vals.a==null||vals.b==null)return ['','mut'];
  var o=outcome(l,vals),mine=mySide(sl,l,v);
  if(o==='push')return ['On the line','mut'];
  if(l.kind==='spread')return [(o===mine?'Covering by ':'Behind by ')+num(coverMargin(l,vals)),o===mine?'good':'bad'];
  var tot=l.kind==='total'?vals.a+vals.b:vals.v;
  if(o==='a')return [(mine==='a'?'Over has it':'Over hit'),mine==='a'?'good':'bad'];
  return ['Under so far',mine==='b'?'good':'mut'];
}
function scoreInputs(l,sl){
  var v=l.live||{},pre=function(x){return x==null?'':' value="'+x+'"'};
  var h='<div class="sc'+(l.kind==='prop'?' one':'')+'">';
  if(l.kind==='prop')h+='<div><label for="lv-v-'+l.id+'">'+esc(l.stat)+' so far</label><input id="lv-v-'+l.id+'" type="number" inputmode="decimal" min="0" step="1"'+pre(v.v)+'></div>';
  else h+='<div><label for="lv-a-'+l.id+'">'+esc(l.a)+'</label><input id="lv-a-'+l.id+'" type="number" inputmode="numeric" min="0" max="999" step="1"'+pre(v.a)+'></div><div><label for="lv-b-'+l.id+'">'+esc(l.h)+'</label><input id="lv-b-'+l.id+'" type="number" inputmode="numeric" min="0" max="999" step="1"'+pre(v.b)+'></div>';
  h+='<div class="wide"><label for="lv-n-'+l.id+'">Clock or note</label><input id="lv-n-'+l.id+'" type="text" maxlength="30" placeholder="Q3 5:40" value="'+esc(v.note||'')+'"></div></div>';
  h+='<div class="two" style="margin-top:8px"><button class="btn ghost" data-act="liveupdate" data-lid="'+l.id+'" data-sid="'+sl.id+'">Update score</button><button class="btn" data-act="postfinal" data-lid="'+l.id+'" data-sid="'+sl.id+'">Post final</button></div>';
  return h;
}
function finalText(l,r){return l.kind==='prop'?'Final <b>'+r.v+'</b> (line '+l.line+')':'Final <b>'+esc(l.a)+' '+r.a+' – '+r.b+' '+esc(l.h)+'</b>'}
function finalBlock(l,sl){
  var v=V(),r=effRes(l),gr=grade(sl,l),h='';
  h+='<div class="final"><span>'+finalText(l,r)+'</span>'+(gr?(gr.push?'<span class="chip">Push</span>':'<span class="chip ok">'+esc(nameOf(gr.winner))+' '+verb(gr.winner,'win','wins')+'</span>'):'<span class="chip">Unconfirmed</span>')+'</div>';
  if(!r.confirmed){
    if(inSlate(sl,v)&&r.by!==v)h+='<div class="two" style="margin-top:8px"><button class="btn" data-act="confirmscore" data-lid="'+l.id+'" data-sid="'+sl.id+'">Confirm final</button><button class="btn danger" data-act="disputescore" data-lid="'+l.id+'" data-sid="'+sl.id+'">Dispute</button></div>';
    else h+='<p class="note" style="margin:6px 0 0">Waiting on '+esc(nameOf(otherP(sl,r.by)))+' to confirm.</p>';
  }else if(gr&&!gr.push)h+='<p class="note" style="margin:6px 0 0">'+esc(nameOf(gr.loser))+' '+verb(gr.loser,'pay','pays')+' '+esc(nameOf(gr.winner))+' <b style="color:var(--ink)">'+money(sl.stakeC)+'</b></p>';
  else if(gr&&gr.push)h+='<p class="note" style="margin:6px 0 0">Landed on the line. No money owed.</p>';
  return h;
}

/* ---------- main views ---------- */
var ICON={
  games:'<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17M6 6c3 2.5 3 9.5 0 12M18 6c-3 2.5-3 9.5 0 12"/>',
  pos:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 6v12" stroke-dasharray="2 2.5"/>',
  board:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  bal:'<path d="M6 8h12l-3-3M18 16H6l3 3"/>',
  me:'<circle cx="12" cy="9" r="3.5"/><path d="M5 20c0-4 3.5-6 7-6s7 2 7 6"/>'
};

/* ---------- screens ---------- */
/* invite links: /?invite=ABC-1234 connects a new account to the person who sent it */
var INV_RE=/^[A-Z0-9]{3}-[A-Z0-9]{4}$/;
function invStore(c){try{if(c)localStorage.setItem('evens_invite',c);else localStorage.removeItem('evens_invite')}catch(e){}}
function invCapture(){
  var m=/[?&]invite=([A-Za-z0-9-]{8})(?:&|$)/.exec(location.search),c='';
  if(m&&INV_RE.test(m[1].toUpperCase())){
    c=m[1].toUpperCase();invStore(c);
    try{history.replaceState(null,'',location.pathname+location.search.replace(/([?&])invite=[^&]*&?/,'$1').replace(/[?&]$/,'')+location.hash)}catch(e){}
  }else{try{c=localStorage.getItem('evens_invite')||''}catch(e){}}
  if(INV_RE.test(c)){S.invite=c;S.auth='up'}else S.invite='';
}
function useInvite(){
  var c=S.invite;if(!c||!S.me)return;
  S.invite='';
  if(c===S.me.code){invStore('');return}
  DB.addFriend(c).then(function(p){invStore('');return reload().then(function(){toast((p&&p.name?p.name:'Your friend')+' is now your friend')})})
   .catch(function(e){if(/No one has that code|own code/.test(String(e&&e.message||'')))invStore('');else S.invite=c});
}
function authScreen(){
  var up=S.auth==='up';
  return '<div class="ob auth" data-mode="'+(up?'up':'in')+'"><div class="mark">Even<i>s</i></div><h1>Bet your friends. Keep score.</h1>'+(S.invite?'<div class="inv"><b>You were invited.</b> Create your account and you will be connected with your friend automatically.</div>':'')+
  '<p class="note" style="max-width:38ch">Live scores and lines for football, basketball, hockey and more. Draft sides with a friend, set any line, or post a bet to the board. Evens tracks who owes whom. You pay each other directly. The app never holds money.</p>'+
  '<div class="seg" role="group" aria-label="Sign in or create account"><button type="button" data-act="authmode" data-m="in" aria-pressed="'+(!up)+'">Sign in</button><button type="button" data-act="authmode" data-m="up" aria-pressed="'+up+'">Create account</button></div>'+
  (up?'<label for="au-name">Your name</label><input id="au-name" type="text" maxlength="24" autocomplete="nickname" placeholder="First name">':'')+
  '<label for="au-email">Email</label><input id="au-email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com">'+
  '<label for="au-pw">Password</label><input id="au-pw" type="password" autocomplete="'+(up?'new-password':'current-password')+'" minlength="8" placeholder="'+(up?'At least 8 characters':'Password')+'">'+
  (up?'<label class="chk" for="au-age"><input id="au-age" type="checkbox"><span>I am old enough to place friendly bets where I live.</span></label>':'')+
  '<p id="au-err" class="err" role="alert">'+esc(S.msg||'')+'</p>'+
  '<button class="btn block" data-act="'+(up?'signup':'signin')+'"'+(S.busy?' disabled':'')+'>'+(S.busy?'One moment…':(up?'Create account':'Sign in'))+'</button>'+
  (!up?'<button class="link" data-act="forgot">Forgot password?</button>':'')+
  '<p class="note" style="margin-top:14px">$5 per year, flat. No cut of any bet. Billing is not turned on yet.</p></div>';
}
function setupScreen(){
  return '<div class="setup"><div class="mark">Even<i>s</i></div><h1>Almost there</h1><p class="note">This copy has no backend connected yet. Open <code>public/config.js</code>, paste your Supabase project URL and anon key, and redeploy. The README has the five steps.</p><p class="note">To look around without a backend, add <code>?mock=1</code> to the address.</p></div>';
}
function header(){
  return '<header><div class="mark">Even<i>s</i></div><span class="avt" aria-label="Signed in as '+esc(S.me.name)+'">'+esc(S.me.name.charAt(0).toUpperCase())+'</span></header>';
}
function nav(){
  var need=mine().filter(needsMe).length;
  var live=0;DATA.games.forEach(function(g){if(gst(g)==='live')live++});
  var t=[['games','Games','games',live],['pos','Positions','pos',need],['board','Board','board',0],['bal','Balances','bal',0],['me','You','me',0]];
  return '<nav aria-label="Main">'+t.map(function(x){return '<button data-act="tab" data-t="'+x[0]+'"'+(S.tab===x[0]?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[x[2]]+'</svg>'+x[1]+(x[3]?'<span class="pip">'+x[3]+'</span>':'')+'</button>'}).join('')+'</nav>';
}

/* how much people care about a game: playoffs and ranked matchups first, national TV next */
function imp(g){
  var s=0,t=(g.ttl||'').toLowerCase();
  if(/super bowl|national championship/.test(t))s+=150;
  else if(/college football playoff|cfp/.test(t))s+=100;
  else if(/playoff|semifinal|championship/.test(t))s+=40;
  else if(/bowl/.test(t))s+=10;
  if(g.ra&&g.rh)s+=30+(26-g.ra)+(26-g.rh);else if(g.ra||g.rh)s+=10+(26-(g.ra||g.rh));
  if(/\b(ABC|CBS|FOX|NBC|ESPN|TNT|Prime|Peacock|Netflix|NFLN|NBA TV)\b/.test(g.bc||''))s+=8;
  return s;
}
function byDayImp(a,b){var da=a.ap?'ap'+dayKey(a.t):dayKey(a.t),db=b.ap?'ap'+dayKey(b.t):dayKey(b.t);if(da!==db)return new Date(a.t)-new Date(b.t);return imp(b)-imp(a)||new Date(a.t)-new Date(b.t)}
/* games tab */
function lineText(g){
  var p=[];
  if(g.spr!=null)p.push(g.spr<0?g.h+' '+lineStr(g.spr):g.spr>0?g.a+' '+lineStr(-g.spr):'PK');
  if(g.tot!=null)p.push('O/U '+g.tot);
  return p;
}
function gtag(g){
  var t=(g.ttl||'').toLowerCase();
  if(/super bowl/.test(t))return 'SUPER BOWL';if(/national championship/.test(t))return 'FINAL';
  if(/college football playoff|cfp/.test(t))return 'CFP';
  if(/sunday night/.test(t))return 'SNF';if(/monday night/.test(t))return 'MNF';if(/thursday night/.test(t))return 'TNF';
  if(/playoff|semifinal|championship/.test(t))return 'PLAYOFF';if(/bowl/.test(t))return 'BOWL';
  if(g.ra&&g.rh)return 'RANKED';return '';
}
function gameRow(g){
  var st=gst(g),n=betsOn(g.k),tag=gtag(g),lt=lineText(g),left,sc='';
  if(st==='live')left='<span class="lvt">'+esc(g.p||'Live')+'</span>';
  else if(st==='final')left='<span class="fin">Final</span>';
  else left=g.ap?'<b>'+esc(new Date(g.t).toLocaleDateString([], {weekday:'short'}))+'</b><span>TBD</span>':'<b>'+esc(tm(g.t))+'</b>';
  if(tag&&st!=='final')left+='<em class="tg">'+esc(tag)+'</em>';
  if(st!=='up'&&g.as!=null)sc='<div class="gx-s"><span>'+g.as+'</span><span>'+g.hs+'</span></div>';
  var row=function(ab,nm,rk,lg){return '<div class="gx-r">'+badge(lg,ab,24)+'<span>'+(rk?'<sup>#'+rk+'</sup> ':'')+esc(nm)+'</span></div>'};
  return '<button class="gx'+(st==='live'?' live':'')+'" data-act="game" data-k="'+esc(g.k)+'"><div class="gx-t">'+left+'</div><div class="gx-m">'+row(g.a,g.an,g.ra,g.lg)+row(g.h,g.hn,g.rh,g.lg)+'</div>'+sc+'<div class="gx-l">'+(lt[0]?'<b>'+esc(lt[0])+'</b>':'<span>No line yet</span>')+(lt[1]?'<span>'+esc(lt[1])+'</span>':'')+(n?'<i>'+n+' bet'+(n===1?'':'s')+'</i>':'')+'</div></button>';
}
function feedBar(){
  var txt=DATA.err&&!DATA.ok?'Could not load scores':(!DATA.ok?'Loading scores…':(anyLive()?'Live · ':'')+'Updated '+new Date(DATA.fetched).toLocaleTimeString([], {hour:'numeric',minute:'2-digit',second:'2-digit'}));
  return '<div class="feed2"><span>'+esc(txt)+'</span><button data-act="refresh">Refresh</button></div>';
}
function gamesTab(){
  var sp=S.gs||'NFL',h='';
  h+='<div class="tabs" role="group" aria-label="Sport">'+SPORTS.map(function(x){var n=DATA.games.filter(function(g){return g.lg===x[0]&&gst(g)==='live'}).length;return '<button data-act="gsport" data-s="'+x[0]+'" aria-pressed="'+(sp===x[0])+'">'+x[1]+(n?'<i class="ld" aria-label="live games"></i>':'')+'</button>'}).join('')+'</div>';
  h+=feedBar();
  var list=DATA.games.filter(function(g){return g.lg===sp}),byT=function(a,b){return new Date(a.t)-new Date(b.t)};
  var live=list.filter(function(g){return gst(g)==='live'}).sort(function(x,y){return imp(y)-imp(x)||byT(x,y)}),up=list.filter(function(g){return gst(g)==='up'}).sort(byDayImp),fin=list.filter(function(g){return gst(g)==='final'&&Date.now()<gameEnd(g)+3*3600e3}).sort(function(a,b){return byT(b,a)});
  if(sp==='MLB'&&!list.length)return h+'<div class="empty">No MLB games right now. Games show up here when the season starts. You can already post MLB player props on the board.</div>';
  if(sp==='UFC'&&!list.length)return h+'<div class="empty">No UFC fights scheduled in the next few weeks. They show up here when a card is announced. UFC is view-only for now.</div>';
  if(!list.length)return h+'<div class="empty">'+(DATA.ok?'No games in this window.':'')+'</div>';
  if(!live.length&&!up.length&&!fin.length)return h+'<div class="empty">No games right now. Check back closer to the next slate.</div>';
  if(live.length)h+='<div class="eyebrow live">Live now</div>'+live.map(gameRow).join('');
  var lastDay='';
  up.forEach(function(g){var dk=g.ap?'ap'+dayKey(g.t):dayKey(g.t);if(dk!==lastDay){lastDay=dk;h+='<div class="eyebrow">'+esc(dayLabel(g.t))+'</div>'}h+=gameRow(g)});
  if(fin.length)h+='<div class="eyebrow">Final</div>'+fin.slice(0,8).map(gameRow).join('');
    return h;
}
function gameSheet(g){
  var st=gst(g),h='';
  h+='<div class="sh-head"><div><span class="chip '+(st==='live'?'bad':'')+'">'+(st==='live'?'Live':st==='final'?'Final':esc(whenStr(g.t,g.ap)))+'</span><h2>'+esc(g.an)+' at '+esc(g.hn)+'</h2></div><button class="x" data-act="close" aria-label="Close">×</button></div>';
  if(g.ttl)h+='<p class="note" style="margin:2px 0 0">'+esc(g.ttl)+'</p>';
  h+='<div class="big2"><div class="tm">'+badge(g.lg,g.a,52)+'<span class="nick">'+esc(g.an)+'</span></div><div class="n">'+(st==='up'?'–':g.as+' : '+g.hs)+'</div><div class="tm">'+badge(g.lg,g.h,52)+'<span class="nick">'+esc(g.hn)+'</span></div></div>';
  if(st==='live')h+='<p class="note" style="text-align:center;margin:4px 0 0"><span style="color:var(--neg)">●</span> '+esc(g.p||'In progress')+'</p>';
  h+='<dl class="mk">';
  if(g.spr!=null)h+='<dt>Spread</dt><dd>'+esc(g.spr<0?g.h+' '+lineStr(g.spr):g.spr>0?g.a+' '+lineStr(-g.spr):'Pick’em')+'</dd>';
  if(g.tot!=null)h+='<dt>Total</dt><dd>O/U '+g.tot+'</dd>';
  if(g.ml)h+='<dt>Moneyline</dt><dd>'+esc(g.a)+' '+(g.ml[0]>0?'+':'')+g.ml[0]+' · '+esc(g.h)+' '+(g.ml[1]>0?'+':'')+g.ml[1]+'</dd>';
  h+='</dl>';
  if(g.wp)h+='<div class="note" style="margin-top:10px;display:flex;justify-content:space-between"><span>'+esc(g.a)+' '+Math.round(g.wp[0])+'%</span><span>Win chance</span><span>'+esc(g.h)+' '+Math.round(g.wp[1])+'%</span></div><div class="wpb"><i style="width:'+g.wp[0]+'%"></i></div>';
  if(g.lg==='UFC')h+='';
  else if(g.spr==null&&g.tot==null)h+='<p class="note" style="margin:10px 0 0">No sportsbook line for this game yet. You can still bet it: add it and set the spread or total with the slider.</p>';
  else h+='<p class="note" style="margin:10px 0 0">Lines come from ESPN’s odds feed and move before kickoff. You can set your own with the slider.</p>';
  var mine2=[];mine().forEach(function(sl){sl.legs.forEach(function(l){if(l.ref===g.k&&pickOf(sl,l.id))mine2.push({sl:sl,l:l})})});
  if(mine2.length){h+='<div class="eyebrow">Your positions here</div>';mine2.forEach(function(x){h+=posLeg(x.sl,x.l)})}
  if(st==='up'&&g.lg!=='UFC'){
    h+='<div class="act"><button class="btn" data-act="gchallenge" data-k="'+esc(g.k)+'">Challenge a friend</button><button class="btn ghost" data-act="gpost" data-k="'+esc(g.k)+'">Post to the board</button><button class="btn ghost" data-act="gprops" data-k="'+esc(g.k)+'">Player props</button></div>';
  }else if(g.lg!=='UFC')h+='<p class="note" style="margin:14px 0 0">Betting is closed once a game starts.</p>';
  return h;
}

/* positions tab */
function posLeg(sl,l){
  var v=V(),opp=otherP(sl,v),side=mySide(sl,l,v),st=lstate(l),vals=effLive(l),res=effRes(l);
  var game=l.kind==='prop'?l.player+' · '+l.stat:l.a+' @ '+l.h+(l.kind==='total'?' total':''),cls='',scoreTxt='',cv=['','mut'];
  if(st==='final'&&res&&res.confirmed){
    var gr=grade(sl,l);scoreTxt='Final · '+scoreLine(l,res);
    if(gr&&gr.push)cv=['Push','mut'];else if(gr){cv=gr.winner===v?['Won '+money(sl.stakeC),'good']:['Lost '+money(sl.stakeC),'bad'];cls=gr.winner===v?'good':'bad'}
  }else if(vals&&(l.kind==='prop'?vals.v!=null:vals.a!=null)){
    scoreTxt=scoreLine(l,vals)+(vals.note?' · '+vals.note:'');cv=coverInfo(sl,l,v,vals);cls=cv[1]==='good'?'good':cv[1]==='bad'?'bad':'';
  }else scoreTxt=legWhen(l)||'Not started';
  return '<button class="px '+cls+'" data-act="open" data-id="'+esc(sl.id)+'"><span class="px-b"></span><div class="px-c"><div class="px-1"><b>vs '+esc(pname(opp))+'</b><span>'+money(sl.stakeC)+'</span></div><div class="px-2">You have <em>'+esc(sideLabel(l,side))+'</em> · '+esc(game)+'</div><div class="px-3"><span>'+esc(scoreTxt)+'</span><span class="cv '+cv[1]+'">'+esc(cv[0])+'</span></div></div></button>';
}
function slateRow(sl){
  var v=V(),opp=otherP(sl,v),st=slStatus(sl),n=sl.legs.length,t=slOrder(sl),txt,cta='Open';
  if(manualPending(sl,v)){txt='Confirm a final score';cta='Confirm'}
  else if(st==='drafting'){txt=(t===v?'Your pick':esc(nameOf(t))+' picking')+' · '+(sl.picks.length+1)+' of '+n;if(t===v)cta='Pick'}
  else txt='';
  var mineNeeds=needsMe(sl);
  return '<div class="nd'+(mineNeeds?' on':'')+'"><div><b>'+(sl.creator===v?'You sent '+esc(pname(opp)):esc(pname(opp))+' challenged you')+'</b><span>'+n+(n===1?' game':' games')+' · '+money(sl.stakeC)+' each · '+txt+'</span></div><button class="btn sm'+(mineNeeds?'':' ghost')+'" data-act="open" data-id="'+esc(sl.id)+'">'+cta+'</button></div>';
}
var DUR={NFL:3.5,NCAAF:3.75,NBA:2.75,NHL:2.75,MLB:3.25,UFC:5.5};
/* the feed has no end time, so a finished game counts as over a typical game length after it started */
function gameEnd(g){return new Date(g.t).getTime()+(DUR[g.lg]||3.5)*3600e3}
function endedAt(x){
  var l=x.l,g=gameOf(l);
  if(l.live&&l.live.at&&(l.kind==='prop'||!g))return l.live.at;
  var t=g?new Date(g.t).getTime():(l.t?new Date(l.t).getTime():0);
  return (t||x.sl.created||0)+(DUR[(g&&g.lg)||l.sport]||3.5)*3600e3;
}
function posTab(){
  var m=mine(),v=V(),tot=totalNet(v),h='';
  h+='<div class="sum"><div><div class="lbl">Net position</div><div class="score '+(tot>0?'pos':tot<0?'neg':'')+'" style="font-size:46px">'+(tot===0?'Even':(tot>0?'+':'−')+money(tot))+'</div></div><button class="btn sm" data-act="newslate">New challenge</button></div>';
  var drafts=m.filter(function(s){return slStatus(s)==='drafting'||manualPending(s,v)});
  var needs=drafts.filter(needsMe),waiting=drafts.filter(function(s){return !needsMe(s)});
  if(needs.length)h+='<div class="eyebrow">Needs you</div>'+needs.map(slateRow).join('');
  var items={live:[],up:[],final:[]};
  m.forEach(function(sl){sl.legs.forEach(function(l){if(!pickOf(sl,l.id))return;items[lstate(l)].push({sl:sl,l:l})})});
  var when=function(x){var g=gameOf(x.l);return g?new Date(g.t).getTime():(x.l.t?new Date(x.l.t).getTime():0)};
  items.live.sort(function(a,b){return when(a)-when(b)});items.up.sort(function(a,b){return when(a)-when(b)});items.final.sort(function(a,b){return when(b)-when(a)});
  if(items.live.length)h+='<div class="eyebrow live">Live</div>'+items.live.map(function(x){return posLeg(x.sl,x.l)}).join('');
  if(items.up.length)h+='<div class="eyebrow">Upcoming</div>'+items.up.map(function(x){return posLeg(x.sl,x.l)}).join('');
  if(waiting.length)h+='<div class="eyebrow">Drafting</div>'+waiting.map(slateRow).join('');
  /* a finished bet stays here for an hour after its game ends, then it lives in History (Balances tab) */
  var nowT=Date.now(),recent=items.final.filter(function(x){return nowT<endedAt(x)+3600e3});
  if(recent.length)h+='<div class="eyebrow">Final</div>'+recent.slice(0,10).map(function(x){return posLeg(x.sl,x.l)}).join('');
  var shown=needs.length||items.live.length||items.up.length||waiting.length||recent.length;
  if(!m.length)h+='<div class="empty">No positions yet. Tap a game to challenge a friend, or take a bet from the board.</div>';
  else if(!shown)h+='<div class="empty">No open bets. Finished ones are in History, under Balances.</div>';
  else if(items.final.length>recent.length)h+='<p class="note" style="text-align:center;margin-top:14px">Older results are in History, under Balances.</p>';
  return h;
}

/* board */
function offerOpen(o){var g=gameOf(o.leg);return !g||gst(g)==='up'}
function offerRow(o,mineOne){
  var l=o.leg,opp=o.side==='a'?'b':'a',sub,btn;
  if(mineOne){
    sub='<span>You hold <em>'+esc(sideLabel(l,o.side))+'</em></span>';
    btn=o.status==='open'?'<button class="btn sm ghost" data-act="cancelpost" data-id="'+o.id+'">Remove</button>':'<button class="btn sm ghost" data-act="open" data-id="'+esc(o.slateId)+'">Matched</button>';
  }else{
    sub='<span>'+esc(nameOf(o.by))+' has '+esc(sideLabel(l,o.side))+'</span><em>You take '+esc(sideLabel(l,opp))+'</em>';
    btn='<button class="take2" data-act="takeoffer" data-id="'+o.id+'">Take</button>';
  }
  return '<div class="bx"><div class="bx-t"><b>'+esc(legTitle(l))+'</b>'+sub+'</div><div class="bx-e"><span>'+money(o.stakeC)+'</span>'+btn+'</div></div>';
}
function boardTab(){
  var v=V(),bf=S.bf||'all',ok=function(o){return bf==='all'||o.leg.kind===bf};
  var mineO=S.offers.filter(function(o){return o.by===v&&o.status!=='cancelled'}).sort(function(a,b){return b.created-a.created}),
      open=S.offers.filter(function(o){return o.status==='open'&&o.by!==v&&offerOpen(o)&&ok(o)}).sort(function(a,b){return b.created-a.created});
  var h='<div class="sum"><div><div class="ttl">Open board</div><p class="note" style="margin:4px 0 0">Anyone can take the other side.</p></div><button class="btn sm" data-act="newpost">Post a bet</button></div>';
  h+='<div class="chips2" role="group" aria-label="Filter">'+[['all','All'],['spread','Spreads'],['total','Totals'],['prop','Props']].map(function(x){return '<button data-act="bfilter" data-f="'+x[0]+'" aria-pressed="'+(bf===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
  if(mineO.length)h+='<div class="eyebrow">Your posts</div>'+mineO.map(function(o){return offerRow(o,true)}).join('');
  h+='<div class="eyebrow">Open to take · '+open.length+'</div>';
  if(!open.length)h+='<div class="empty">Nothing open here right now. Be the first to post.</div>';
  h+=open.map(function(o){return offerRow(o,false)}).join('');
  return h;
}
function histRow(x){return '<button class="px '+(x.o==='won'?'good':x.o==='lost'?'bad':'')+'" data-act="open" data-id="'+esc(x.sl.id)+'"><span class="px-b"></span><div class="px-c"><div class="px-1"><b>'+esc(x.title)+'</b><span class="'+(x.o==='won'?'gn':x.o==='lost'?'ls':'')+'">'+(x.o==='push'?'Push':(x.o==='won'?'+':'−')+money(x.amt))+'</span></div><div class="px-2">You had <em>'+esc(x.pick)+'</em> vs '+esc(pname(x.opp))+'</div><div class="px-3"><span>'+esc(x.score)+'</span><span>'+esc(fmtDate(x.when))+'</span></div></div></button>'}
/* head to head: every settled bet between you and one friend */
function h2hMap(){
  var m={};
  histItems().forEach(function(x){
    var r=m[x.opp]||(m[x.opp]={w:0,l:0,p:0,won:0,lost:0,items:[]});
    r.items.push(x);
    if(x.o==='won'){r.w++;r.won+=x.amt}else if(x.o==='lost'){r.l++;r.lost+=x.amt}else r.p++;
  });
  return m;
}
function recTxt(r){return r.w+'–'+r.l+(r.p?'–'+r.p:'')}
function netTxt(n){return n===0?'even':(n>0?'+':'−')+money(n)}
function openWith(id){var v=V(),n=0;mine().forEach(function(sl){if(otherP(sl,v)!==id)return;sl.legs.forEach(function(l){if(!grade(sl,l))n++})});return n}
function friendSheet(id){
  var f=person(id)||{name:'Friend'},r=h2hMap()[id]||{w:0,l:0,p:0,won:0,lost:0,items:[]},net=r.won-r.lost;
  var h='<div class="sh-head"><div><span class="chip">Head to head</span><h2>You vs '+esc(f.name)+'</h2></div><button class="x" data-act="close" aria-label="Close">×</button></div>';
  h+='<div class="hs"><div><span>Record</span><b>'+recTxt(r)+'</b></div><div><span>Won</span><b class="gn">'+money(r.won)+'</b></div><div><span>Lost</span><b class="ls">'+money(r.lost)+'</b></div><div><span>Net</span><b class="'+(net>0?'gn':net<0?'ls':'')+'">'+netTxt(net)+'</b></div></div>';
  var s=0,t=null;for(var i=0;i<r.items.length;i++){var o=r.items[i].o;if(o==='push')continue;if(t===null)t=o;if(o===t)s++;else break}
  var open=openWith(id),bits=[];
  if(s>=2)bits.push((t==='won'?'You have won ':'You have lost ')+'the last '+s);
  if(open)bits.push(open+(open===1?' bet':' bets')+' still open');
  if(bits.length)h+='<p class="note" style="margin:10px 2px 0;text-align:center">'+bits.join(' · ')+'</p>';
  if(!r.items.length)return h+'<div class="empty">No settled bets with '+esc(f.name)+' yet. Finished games show up here.</div>';
  h+='<div class="eyebrow">Settled bets</div>';
  r.items.slice(0,25).forEach(function(x){h+=histRow(x)});
  if(r.items.length>25)h+='<p class="note" style="text-align:center">Showing the latest 25.</p>';
  return h;
}
/* history of settled bets */
function histItems(){
  var v=V(),out=[];
  mine().forEach(function(sl){sl.legs.forEach(function(l){
    var gr=grade(sl,l);if(!gr)return;
    var res=effRes(l),g=gameOf(l),side=mySide(sl,l,v),opp=otherP(sl,v);
    var when=g?new Date(g.t).getTime():(l.t?new Date(l.t).getTime():sl.created);
    var o=gr.push?'push':(gr.winner===v?'won':'lost');
    out.push({sl:sl,l:l,opp:opp,when:when,o:o,amt:o==='push'?0:sl.stakeC,pick:sideLabel(l,side),title:l.kind==='prop'?l.player+' · '+l.stat:l.a+' @ '+l.h+(l.kind==='total'?' total':''),score:res?scoreLine(l,res):''});
  })});
  return out.sort(function(a,b){return b.when-a.when});
}
function histBlock(){
  var all=histItems(),f=S.hf||'all',h='<div class="eyebrow">History</div>';
  if(!all.length)return h+'<div class="empty">No settled bets yet. Finished games show up here with the result.</div>';
  var w=all.filter(function(x){return x.o==='won'}),l=all.filter(function(x){return x.o==='lost'}),p=all.length-w.length-l.length;
  var won=w.reduce(function(s,x){return s+x.amt},0),lost=l.reduce(function(s,x){return s+x.amt},0),net=won-lost;
  h+='<div class="hs"><div><span>Record</span><b>'+w.length+'–'+l.length+(p?'–'+p:'')+'</b></div><div><span>Won</span><b class="gn">'+money(won)+'</b></div><div><span>Lost</span><b class="ls">'+money(lost)+'</b></div><div><span>Net</span><b class="'+(net>0?'gn':net<0?'ls':'')+'">'+(net===0?'$0':(net>0?'+':'−')+money(net))+'</b></div></div>';
  h+='<div class="chips2" role="group" aria-label="Filter history">'+[['all','All'],['won','Won'],['lost','Lost']].map(function(x){return '<button data-act="hfilter" data-f="'+x[0]+'" aria-pressed="'+(f===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
  var list=all.filter(function(x){return f==='all'||x.o===f||(f==='lost'&&false)}),n=S.hn||15;
  if(!list.length)h+='<div class="empty">Nothing here yet.</div>';
  list.slice(0,n).forEach(function(x){h+=histRow(x)});
  if(list.length>n)h+='<button class="btn ghost block" data-act="histmore" style="margin-top:12px">Show more</button>';
  return h;
}
function balTab(){
  var v=V(),rows=[],h='';
  people().forEach(function(p){if(p.id===v)return;var n=pairNet(v,p.id);if(n!==0)rows.push({id:p.id,n:n})});
  var tot=totalNet(v);
  h+='<div class="sum"><div><div class="lbl">Net balance</div><div class="score '+(tot>0?'pos':tot<0?'neg':'')+'">'+(tot===0?'Even':(tot>0?'+':'−')+money(tot))+'</div></div></div>';
  h+='<p class="note">Pay each other directly with Venmo, Cash App or cash, then mark it paid here. Evens never holds money.</p>';
  h+='<div class="eyebrow">Open balances</div>';
  if(!rows.length)h+='<div class="empty">All square. No one owes anyone.</div>';
  rows.forEach(function(r){
    var pos=r.n>0;
    h+='<div class="row">'+av(r.id)+'<div class="grow"><div class="nm">'+esc(pname(r.id))+'</div><div class="note">'+(pos?'owes '+'you':'you owe')+'</div></div><div class="amt '+(pos?'pos':'neg')+'">'+money(r.n)+'</div><button class="btn sm ghost" data-act="paid" data-id="'+esc(r.id)+'">Mark paid</button></div>';
  });
  h+=histBlock();
  var pays=S.payments.filter(function(p){return p.from===v||p.to===v}).sort(function(a,b){return b.at-a.at}).slice(0,6);
  if(pays.length){
    h+='<div class="eyebrow">Recorded payments</div>';
    pays.forEach(function(p){h+='<div class="row"><div class="grow">'+esc(nameOf(p.from))+' paid '+esc(nameOf(p.to))+' <b>'+money(p.c)+'</b><div class="note">'+fmtDate(p.at)+'</div></div><button class="btn sm ghost" data-act="undopay" data-id="'+esc(p.id)+'">Undo</button></div>'});
  }
  return h;
}
/* ---------- notifications ---------- */
var PUSH={state:'checking',key:null,busy:false};
function iosBrowser(){return /iPad|iPhone|iPod/.test(navigator.userAgent)&&!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))}
function pushSupported(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&(location.protocol==='https:'||location.hostname==='localhost')}
function urlB64(s){var p='='.repeat((4-s.length%4)%4),b=(s+p).replace(/-/g,'+').replace(/_/g,'/'),r=atob(b),o=new Uint8Array(r.length);for(var i=0;i<r.length;i++)o[i]=r.charCodeAt(i);return o}
function pushSet(s){PUSH.state=s;PUSH.busy=false;if(S.me&&S.tab==='me')render()}
function pushCheck(){
  if(!pushSupported())return pushSet(iosBrowser()?'ios':'unsupported');
  if(Notification.permission==='denied')return pushSet('blocked');
  fetch('/api/push-key',{cache:'no-store'}).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}}).then(function(d){
    PUSH.key=d.key||null;
    if(!PUSH.key)return pushSet('noserver');
    return navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()}).then(function(sub){pushSet(sub&&Notification.permission==='granted'?'on':'off')});
  }).catch(function(){pushSet('off')});
}
function pushCard(){
  var s=PUSH.state,t='',b='';
  if(s==='on'){t='On for this device. You get a banner when a friend challenges you, makes a pick, posts a final score to confirm, takes your bet, or marks a payment.';b='<button class="btn sm" data-act="pushtest">Send a test</button> <button class="btn sm ghost" data-act="pushoff">Turn off</button>'+(PUSH.note?'<p class="note" style="margin:12px 0 0">'+esc(PUSH.note)+'</p>':'')}
  else if(s==='off'){t='Get a banner on your phone when it is your turn to pick, a friend challenges you, or someone takes your bet.';b='<button class="btn sm" data-act="pushon"'+(PUSH.busy?' disabled':'')+'>'+(PUSH.busy?'One moment…':'Turn on notifications')+'</button>'}
  else if(s==='ios'){t='On iPhone, add Evens to your Home Screen first (see Install above), then open it from the Home Screen icon and come back to this page.'}
  else if(s==='blocked'){t='Notifications are blocked for this site. Allow them in your phone or browser settings, then reload.'}
  else if(s==='noserver'){t='Notifications are not switched on for this site yet.'}
  else if(s==='unsupported'){t='This browser does not support notifications. Try Chrome on Android, or the Home Screen app on iPhone.'}
  else t='Checking…';
  return '<div class="eyebrow">Notifications</div><div class="card"><p class="note" style="margin:0'+(b?' 0 12px':'')+'">'+t+'</p>'+b+'</div>';
}
function youTab(){
  var h='<div class="eyebrow" style="margin-top:14px">Invite a friend</div><div class="card"><p class="note" style="margin:0 0 12px">Send your link. When they create an account, you are connected with them automatically.</p><button class="btn block" data-act="invite">Invite a friend</button></div>';
  h+='<div class="eyebrow">Your friend code</div><div class="card"><div class="code">'+esc(S.me.code)+'</div><button class="btn sm" data-act="copycode">Copy code</button><p class="note" style="margin:10px 0 0">Friends enter this code to connect with you. Sharing a code never shares money.</p></div>';
  h+='<div class="eyebrow">Add a friend</div><div class="card"><label for="fc" style="margin-top:0">Their friend code</label><input id="fc" type="text" class="mono" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC-1234"><p id="fr-err" class="err" role="alert"></p><button class="btn block" data-act="addfriend" style="margin-top:6px">Add friend</button></div>';
  h+='<div class="eyebrow">Friends ('+S.friends.length+')</div>';
  if(!S.friends.length)h+='<div class="empty">No friends yet. Add one with their code.</div>';
  var hm=h2hMap();
  S.friends.forEach(function(id){var f=person(id);if(!f)return;var r=hm[id],sub=r?recTxt(r)+' · '+netTxt(r.won-r.lost):'No settled bets yet';h+='<div class="row"><button class="rm" data-act="friend" data-id="'+esc(f.id)+'" aria-label="Head to head with '+esc(f.name)+'">'+av(f.id)+'<div class="grow"><div class="nm">'+esc(f.name)+'</div><div class="note">'+esc(sub)+'</div></div></button><button class="btn sm ghost" data-act="rmfriend" data-id="'+esc(f.id)+'" aria-label="Remove '+esc(f.name)+'">Remove</button></div>'});
  h+='<div class="eyebrow">Install the app</div><div class="card"><p class="note" style="margin:0"><b style="color:var(--ink)">iPhone:</b> open this site in Safari, tap the Share button, then <b style="color:var(--ink)">Add to Home Screen</b>.<br><b style="color:var(--ink)">Android:</b> in Chrome, tap the menu (⋮), then <b style="color:var(--ink)">Install app</b> or <b style="color:var(--ink)">Add to Home screen</b>.</p></div>';
  h+=pushCard();
  h+='<div class="eyebrow">Membership</div><div class="card"><div class="price" style="margin:0"><b>$5</b><span class="note">per year</span></div><p class="note" style="margin:8px 0 0">Flat fee. Evens takes no share of any bet and never touches the money you owe each other. Billing is not turned on yet, so the app is free for now.</p></div>';
  h+='<div class="eyebrow">Account</div><div class="card"><p class="note" style="margin:0 0 12px">Signed in as '+esc(S.me.name)+'.</p><button class="btn ghost block" data-act="signout">Sign out</button></div>';
  return h;
}
function render(){
  var app=$('app');
  if(DB.mode==='unconfigured'){app.innerHTML=setupScreen();return}
  if(!S.ready){app.innerHTML='<div class="empty" style="padding-top:40vh">Loading…</div>';return}
  if(!S.me){
    /* the score refresh calls render() every few seconds: never rebuild the sign-in form under someone who is typing */
    var cur=app.querySelector('.auth'),mode=S.auth==='up'?'up':'in';
    if(cur&&cur.getAttribute('data-mode')===mode)return;
    var kept=cur?authFields():null;
    app.innerHTML=authScreen();
    if(kept){['au-email','au-pw'].forEach(function(id,i){var el=$(id);if(el)el.value=i?kept.pw:kept.email})}
    return;
  }
  var body=S.tab==='games'?gamesTab():S.tab==='pos'?posTab():S.tab==='board'?boardTab():S.tab==='bal'?balTab():youTab();
  var keep=app.querySelector('main'),top=keep?keep.scrollTop:0,tabNow=app.getAttribute('data-tab'),sc=app.querySelector('.sports'),sl=sc?sc.scrollLeft:0;
  app.innerHTML=header()+'<main id="main">'+body+'</main>'+nav();
  app.setAttribute('data-tab',S.tab);
  if(tabNow===S.tab)$('main').scrollTop=top;
  var sc2=app.querySelector('.sports');if(sc2)sc2.scrollLeft=sl;
  if(sheet&&(sheet.type==='slate'||sheet.type==='game'||sheet.type==='friend'))renderSheet();
}
/* ---------- sheets ---------- */
function openSheet(s){sheet=s;renderSheet();var c=$('sheet').querySelector('.x');if(c)c.focus()}
function closeSheet(){sheet=null;B=null;PR=null;$('sheet').innerHTML=''}
function renderSheet(){
  var el=$('sheet');
  if(!sheet){el.innerHTML='';return}
  var inner='',lab='';
  if(sheet.type==='slate'){var sl=S.slates.find(function(x){return x.id===sheet.id});if(!sl){closeSheet();return}inner=slateSheet(sl);lab='Challenge details'}
  else if(sheet.type==='game'){var g=DATA.by[sheet.k];if(!g){closeSheet();return}inner=gameSheet(g);lab='Game details'}
  else if(sheet.type==='friend'){inner=friendSheet(sheet.id);lab='Head to head'}
  else if(sheet.type==='props'){inner=propsSheet();lab='Player props'}
  else{inner=builderSheet();lab=B&&B.mode==='post'?'Post a bet':'New challenge'}
  var prev=el.querySelector('.sheet'),top=prev?prev.scrollTop:0;
  el.innerHTML='<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="'+lab+'">'+inner+'</div></div>';
  if(prev)el.querySelector('.sheet').scrollTop=top;
}
function legStateBlock(sl,l){
  var v=V(),g=gameOf(l),inS=inSlate(sl,v),st=lstate(l),res=effRes(l),vals=effLive(l);
  if(res&&res.confirmed||(res&&!g))return finalBlock(l,sl);
  var cv=coverInfo(sl,l,v,vals),h='';
  if(g){
    if(st==='live'&&vals)h+='<div class="final"><span>Live <b>'+esc(scoreLine(l,vals))+'</b>'+(vals.note?' · '+esc(vals.note):'')+'</span><span class="cv '+cv[1]+'" style="font-weight:600">'+esc(cv[0])+'</span></div>';
    else h+='<p class="note" style="margin:6px 2px 0;text-align:center">'+esc(legWhen(l))+' · scores and results update automatically</p>';
    return h;
  }
  if(vals&&(l.kind==='prop'?vals.v!=null:vals.a!=null))h+='<div class="final"><span>Live <b>'+esc(scoreLine(l,vals))+'</b>'+(vals.note?' · '+esc(vals.note):'')+'</span><span class="cv '+cv[1]+'" style="font-weight:600">'+esc(cv[0])+'</span></div>';
  if(inS)h+=scoreInputs(l,sl);
  return h;
}
function slateSheet(sl){
  var v=V(),st=slStatus(sl),n=sl.legs.length,opp=inSlate(sl,v)?otherP(sl,v):sl.opp;
  var info=needsMe(sl)?[manualPending(sl,v)?'Confirm score':'Your pick','need']:(st==='drafting'?['Pick '+(sl.picks.length+1)+' of '+n,'']:st==='live'?['In play','']:['Settled','ok']);
  var h='<div class="sh-head"><div><span class="chip '+info[1]+'">'+esc(info[0])+'</span><h2>'+esc(nameOf(sl.creator))+' vs '+esc(nameOf(sl.opp))+'</h2></div><button class="x" data-act="close" aria-label="Close">×</button></div>';
  h+='<p class="note" style="margin:4px 0 0"><b style="color:var(--ink)">'+money(sl.stakeC)+'</b> per leg · '+n+' leg'+(n===1?'':'s')+(sl.fromBoard?' · from the open board':' · '+esc(nameOf(sl.opp))+' '+verb(sl.opp,'pick','picks')+' first')+' · '+fmtDate(sl.created)+'</p>';
  if(st==='drafting'){
    var t=slOrder(sl);
    h+='<div class="turn">'+(t===v?'<b>Your pick.</b> Choose a leg and take a side.':'<b>'+esc(pname(t))+' is on the clock.</b> Pick '+(sl.picks.length+1)+' of '+n+'.')+'</div>';
  }
  sl.legs.forEach(function(l){
    var pk=pickOf(sl,l.id);
    h+='<div class="gmc pk"><div class="sub"><span>'+esc(l.sport)+' · '+esc(l.kind==='prop'?'Player prop':(l.kind==='spread'?'Spread':'Total'))+' · '+esc(legWhen(l))+(l.vegas!=null?(l.vegas!==l.line?' · custom line':''):'')+'</span>'+(pk?'<span>Pick '+(sl.picks.indexOf(pk)+1)+'</span>':'')+'</div>'+legBody(l,sl,null);
    if(!pk){
      if(st==='drafting'&&slOrder(sl)===v)h+='<div class="two" style="margin-top:8px"><button class="btn" data-act="draftpick" data-lid="'+l.id+'" data-side="a" data-sid="'+sl.id+'">Take '+esc(sideLabel(l,'a'))+'</button><button class="btn" data-act="draftpick" data-lid="'+l.id+'" data-side="b" data-sid="'+sl.id+'">Take '+esc(sideLabel(l,'b'))+'</button></div>';
      else h+='<p class="note" style="margin:6px 2px 0;text-align:center">Not picked yet</p>';
    }else h+=legStateBlock(sl,l);
    h+='</div>';
  });
  if(st==='done'){
    var ds=slDebts(sl),nw=0;
    ds.forEach(function(d){nw+=d.to===sl.creator?d.c:-d.c});
    h+='<div class="eyebrow">Result</div><div class="pay">'+(nw===0?'Even. No money owed.':esc(nameOf(nw>0?sl.opp:sl.creator))+' '+verb(nw>0?sl.opp:sl.creator,'pay','pays')+' '+esc(nameOf(nw>0?sl.creator:sl.opp))+' <b>'+money(nw)+'</b>')+'</div><p class="note">Settle outside the app, then mark it paid under Balances.</p>';
  }
  if(st==='drafting'&&sl.picks.length===0&&v===sl.creator)h+='<div class="act"><button class="btn danger" data-act="cancelslate" data-sid="'+sl.id+'">Cancel challenge</button></div>';
  return h;
}

/* player props */
var PR=null;
function price(p){return p==null?'':(p>0?'+'+p:String(p))}
function playerList(){
  var q=(PR.q||'').toLowerCase(),L=PR.data.players.filter(function(p){return !q||p.name.toLowerCase().indexOf(q)>=0});
  if(!L.length)return '<div class="empty">No players match.</div>';
  return L.map(function(p){var i=PR.data.players.indexOf(p);return '<button class="pos" data-act="pplayer" data-i="'+i+'"><div class="p1"><b>'+esc(p.name)+'</b><span style="font-size:14px;color:var(--muted)">'+p.lines.length+' lines</span></div></button>'}).join('');
}
function propsSheet(){
  var g=DATA.by[PR.k],h='<div class="sh-head"><div><span class="chip">Player props</span><h2>'+(g?esc(g.an)+' at '+esc(g.hn):'Player props')+'</h2></div><button class="x" data-act="close" aria-label="Close">×</button></div>';
  if(PR.loading)return h+'<div class="empty">Loading player lines…</div>';
  if(PR.err){
    var m={not_configured:'Player props are not switched on yet. The site owner needs to add an odds key (see the README).',no_event:'The odds provider does not list this game yet. Props usually appear a day or two before kickoff.',no_props:'No player props posted for this game yet. Check back closer to kickoff.',unsupported:'Props are not available for this league.',provider:'The odds provider did not answer. Try again in a minute.'};
    return h+'<div class="empty">'+esc(m[PR.err]||'Could not load props.')+'</div><div class="act"><button class="btn ghost" data-act="pcustom" data-k="'+esc(PR.k)+'">Add a prop by hand instead</button></div>';
  }
  if(PR.p==null){
    return h+'<label for="pp-q" style="margin-top:12px">Find a player</label><input id="pp-q" type="text" autocomplete="off" placeholder="Search by name" value="'+esc(PR.q||'')+'"><div id="pp-list" style="margin-top:10px">'+playerList()+'</div><p class="note" style="margin:10px 0 0">Lines shown are from sportsbooks and move before kickoff.</p>';
  }
  var p=PR.data.players[PR.p];
  h+='<button class="minibtn" data-act="pback" style="margin-top:10px">← All players</button><h3 style="font:700 24px var(--display);letter-spacing:.03em;text-transform:uppercase;margin:12px 0 4px">'+esc(p.name)+'</h3><p class="note" style="margin:0 0 6px">Tap Challenge or Post on any line. Evens bets are even stakes, so the sportsbook prices are for reference.</p>';
  p.lines.forEach(function(l,j){
    var pr=l.y!=null?'Yes '+price(l.y):'Over '+price(l.o)+' · Under '+price(l.u);
    h+='<div class="gmc"><div class="sub"><span>'+esc(l.m)+(l.y!=null?'':' · line <b style="color:var(--ink)">'+l.pt+'</b>')+'</span><span>'+esc(l.book||'')+'</span></div><div class="note" style="margin:2px 0 8px">'+esc(pr)+'</div><div class="two"><button class="btn sm" data-act="pline" data-j="'+j+'" data-mode="slate">Challenge</button><button class="btn sm ghost" data-act="pline" data-j="'+j+'" data-mode="post">Post</button></div></div>';
  });
  return h;
}
/* builder */
function initB(mode,pre){
  var fr=S.friends.map(person).filter(Boolean);
  B={mode:mode,opp:fr.length?fr[0].id:'',stake:'10',legs:[],tab:'games',side:'a',gs:S.gs==='MLB'||S.gs==='UFC'?'NFL':(S.gs||'NFL'),pp:{sport:'NBA',player:'',stat:'Points'}};
  if(pre&&pre.prop){B.legs.push({id:uid('l_'),sport:pre.prop.sport,kind:'prop',day:'',player:pre.prop.player,stat:pre.prop.stat,line:pre.prop.line,vegas:pre.prop.line,t:pre.prop.t,result:null,live:null});B.tab='prop'}
  else if(pre){var g=DATA.by[pre.k];if(g){B.gs=g.lg;B.legs.push(gameLeg(g,pre.kind||'spread'))}}
}
function legCard(l,i){
  var r=rangeFor(l),post=B.mode==='post';
  var h='<div class="gmc pk"><div class="sub"><span>'+esc(l.sport)+' · '+esc(l.kind==='prop'?'Player prop':(l.kind==='spread'?'Spread':'Total'))+(l.ref?' · '+esc(legWhen(l)):'')+'</span><button class="btn sm ghost" data-act="rmleg" data-i="'+i+'" aria-label="Remove leg">Remove</button></div>'+legBody(l,null,i);
  h+='<div class="slw"><div class="rd"><span class="note">Your line</span><span class="big" id="lb-'+i+'"></span></div><input type="range" data-li="'+i+'" min="'+r[0]+'" max="'+r[1]+'" step="0.5" value="'+l.line+'" aria-label="Line for '+esc(legTitle(l))+'"><div class="stp"><button type="button" data-act="nudge" data-i="'+i+'" data-d="-0.5">−0.5</button><button type="button" data-act="nudge" data-i="'+i+'" data-d="0.5">+0.5</button>'+(l.vegas!=null?'<button type="button" data-act="vegasleg" data-i="'+i+'">Book line</button>':'')+'</div></div>';
  if(post)h+='<label style="margin-bottom:0">You take</label><label class="pick" for="bd-sa"><input type="radio" name="bd-side" id="bd-sa" value="a"'+(B.side==='a'?' checked':'')+'><span id="sdl-a">'+esc(sideLabel(l,'a'))+'</span></label><label class="pick" for="bd-sb"><input type="radio" name="bd-side" id="bd-sb" value="b"'+(B.side==='b'?' checked':'')+'><span id="sdl-b">'+esc(sideLabel(l,'b'))+'</span></label>';
  return h+'</div>';
}
function builderSheet(){
  var post=B.mode==='post';
  var h='<div class="sh-head"><div><span class="chip">'+(post?'Open board':'Challenge')+'</span><h2>'+(post?'Post a bet':'Send a challenge')+'</h2></div><button class="x" data-act="close" aria-label="Close">×</button></div>';
  if(!post){
    var fr=S.friends.map(person).filter(Boolean);
    if(!fr.length)return h+'<div class="empty">Add a friend first, or post a bet to the open board.</div><button class="btn block" data-act="gofriends">Add a friend</button>';
    h+='<p class="note" style="margin:4px 0 0">Add the legs, set the lines. Your friend picks first, then you alternate, one leg per turn. Each pick takes a side.</p>';
    h+='<label for="bd-opp">Challenge</label><select class="f" id="bd-opp">'+fr.map(function(p){return '<option value="'+esc(p.id)+'"'+(p.id===B.opp?' selected':'')+'>'+esc(p.name)+'</option>'}).join('')+'</select>';
  }else h+='<p class="note" style="margin:4px 0 0">One bet, any line. Anyone on the board can take the other side.</p>';
  h+='<label for="bd-stake">Stake per leg ($)</label><input id="bd-stake" type="number" inputmode="decimal" min="1" max="500" step="1" value="'+esc(B.stake)+'"><div class="chips">'+[5,10,20,50].map(function(n){return '<button type="button" data-act="stake" data-n="'+n+'">$'+n+'</button>'}).join('')+'</div>';
  h+='<div class="eyebrow" style="margin-top:22px">'+(post?'Your bet':'Legs ('+B.legs.length+')')+'</div>';
  if(!B.legs.length)h+='<p class="note" style="margin:0">'+(post?'Add one spread, total or player prop below.':'Add games and props below.')+'</p>';
  B.legs.forEach(function(l,i){h+=legCard(l,i)});
  h+='<div class="eyebrow">Add'+(post?'':' legs')+'</div><div class="seg" role="group" aria-label="What to add">'+[['games','Games'],['prop','Player prop']].map(function(x){return '<button type="button" data-act="btab" data-t="'+x[0]+'" aria-pressed="'+(B.tab===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>';
  if(B.tab==='games'){
    h+='<label for="bd-gs">League</label><select class="f" id="bd-gs">'+['NFL','NCAAF','NBA','NHL'].map(function(s){return '<option value="'+s+'"'+(B.gs===s?' selected':'')+'>'+(s==='NCAAF'?'College football':s)+'</option>'}).join('')+'</select>';
    var up=DATA.games.filter(function(g){return g.lg===B.gs&&gst(g)==='up'}).sort(function(a,b){return new Date(a.t)-new Date(b.t)});
    if(!DATA.ok)h+='<p class="note">Games are still loading.</p>';
    else if(!up.length)h+='<p class="note">No upcoming games for this league right now.</p>';
    else h+='<p class="note" style="margin:8px 0 0">'+(B.gs==='NFL'?'Lines come from ESPN’s odds feed and move before kickoff. ':'Lines come from ESPN’s odds feed when it has them, otherwise they start at pick’em or a typical total. ')+'After you add a leg, drag its slider to set the number.</p>';
    var day='';
    up.forEach(function(g){
      var dk=g.ap?'ap'+dayKey(g.t):dayKey(g.t);
      if(dk!==day){day=dk;h+='<div class="day">'+esc(dayLabel(g.t))+'</div>'}
      var hs=B.legs.some(function(l){return l.src===g.k+':spread'}),ht=B.legs.some(function(l){return l.src===g.k+':total'});
      h+='<div class="gmc"><div class="gm">'+teamCol(g.lg,g.a,g.an,g.spr!=null?-g.spr:null,null,false,'')+'<div class="mid"><span>@</span><small>'+esc(g.ap?'TBD':tm(g.t))+(g.tot!=null?' · O/U '+g.tot:'')+'</small></div>'+teamCol(g.lg,g.h,g.hn,g.spr!=null?g.spr:null,null,false,'')+'</div><div class="two" style="margin-top:8px"><button class="btn sm'+(hs?'':' ghost')+'" data-act="addgl" data-k="'+esc(g.k)+'" data-kind="spread">'+(hs?'Spread added ✓':'Add spread')+'</button><button class="btn sm'+(ht?'':' ghost')+'" data-act="addgl" data-k="'+esc(g.k)+'" data-kind="total">'+(ht?'Total added ✓':'Add total')+'</button></div></div>';
    });
  }else{
    var p=B.pp,stats=STATS[p.sport];
    h+='<p class="note" style="margin:10px 0 0">Type any player, choose a stat, then set the line with the slider. There is no props feed yet, so you set the number and enter the stat by hand.'+(p.sport==='MLB'?' MLB is in its offseason, so these are for Opening Day.':'')+'</p>';
    h+='<label for="pp-sport">Sport</label><select class="f" id="pp-sport">'+Object.keys(STATS).map(function(s){return '<option'+(p.sport===s?' selected':'')+'>'+s+'</option>'}).join('')+'</select>';
    h+='<label for="pp-player">Player</label><input id="pp-player" type="text" maxlength="32" autocomplete="off" placeholder="Player name" value="'+esc(p.player)+'">';
    h+='<label for="pp-stat">Stat</label><select class="f" id="pp-stat">'+stats.map(function(s){return '<option'+(p.stat===s[0]?' selected':'')+'>'+esc(s[0])+'</option>'}).join('')+'</select>';
    h+='<p id="pp-err" class="err" role="alert"></p><button class="btn block" data-act="addprop">Add prop</button>';
  }
  h+='<div class="cnt"><p id="bd-err" class="err" role="alert" style="margin:0"></p><button class="btn block" data-act="'+(post?'postbet':'sendslate')+'">'+(post?'Post to board':'Send challenge')+'</button></div>';
  return h;
}
function syncLeg(i){
  var l=B&&B.legs[i];if(!l)return;
  var lb=$('lb-'+i),n=l.line;
  if(lb)lb.innerHTML=l.kind==='spread'?esc(l.a)+' <em>'+lineStr(-n)+'</em> / '+esc(l.h)+' <em>'+lineStr(n)+'</em>':(l.kind==='total'?'O/U <em>'+n+'</em>':esc(l.stat)+' <em>'+n+'</em>');
  var la=$('ln-a-'+i),lh=$('ln-h-'+i);
  if(la){la.textContent=lineStr(-n);la.className='ln '+(-n<0?'fav':'dog')}
  if(lh){lh.textContent=lineStr(n);lh.className='ln '+(n<0?'fav':'dog')}
  var tl=$('tl-'+i);if(tl)tl.textContent=n;
  ['a','b'].forEach(function(s){var e=$('sd-'+s+'-'+i);if(e)e.textContent=sideLabel(l,s);var e2=$('sdl-'+s);if(e2&&B.mode==='post')e2.textContent=sideLabel(l,s)});
}
function syncAll(){if(B)B.legs.forEach(function(l,i){syncLeg(i)})}

/* ---------- actions ---------- */
function toast(m){var t=$('toast');t.className='toast';t.textContent=m;clearTimeout(toastT);toastT=setTimeout(function(){t.className='';t.textContent=''},2600)}
function slOf(t){return S.slates.find(function(s){return s.id===t.dataset.sid})||(sheet&&sheet.type==='slate'&&S.slates.find(function(s){return s.id===sheet.id}))}
function legOf(sl,t){return sl&&sl.legs.find(function(l){return l.id===t.dataset.lid})}
function readScore(l){
  var n=($('lv-n-'+l.id)||{value:''}).value.trim();
  if(l.kind==='prop'){var e=$('lv-v-'+l.id),v=e?parseFloat(e.value):NaN;if(!(v>=0))return null;return {v:v,note:n}}
  var ea=$('lv-a-'+l.id),eb=$('lv-b-'+l.id);if(!ea||!eb)return null;
  var a=parseInt(ea.value,10),b=parseInt(eb.value,10);if(!(a>=0&&b>=0))return null;return {a:a,b:b,note:n};
}
function addLeg(l){
  if(B.mode==='post')B.legs=[l];else{if(B.legs.length>=10){toast('Up to 10 legs');return}B.legs.push(l)}
  renderSheet();syncAll();
}
function started(l){var g=gameOf(l);return g&&gst(g)!=='up'}
function fail(e){toast(e&&e.message?e.message:'Something went wrong')}
function authFields(){return {email:($('au-email')||{value:''}).value.trim(),pw:($('au-pw')||{value:''}).value,name:($('au-name')||{value:''}).value.trim()}}
function authErr(m){S.msg=m;S.busy=false;var e=$('au-err');if(e)e.textContent=m;var b=document.querySelector('.auth .btn.block');if(b){b.disabled=false;b.textContent=S.auth==='up'?'Create account':'Sign in'}}
function authBusy(){S.busy=true;S.msg='';var e=$('au-err');if(e)e.textContent='';var b=document.querySelector('.auth .btn.block');if(b){b.disabled=true;b.textContent='One moment…'}}
var A={
  authmode:function(t){S.auth=t.dataset.m;S.msg='';render()},
  signup:function(){
    var f=authFields();
    if(!f.name)return authErr('Enter your name.');
    if(!/^\S+@\S+\.\S+$/.test(f.email))return authErr('Enter a valid email.');
    if(f.pw.length<8)return authErr('Use at least 8 characters for the password.');
    if(!$('au-age').checked)return authErr('Confirm the age line to continue.');
    authBusy();
    DB.signUp(f.email,f.pw,f.name,S.invite).then(function(r){
      S.busy=false;
      if(r.needsConfirm){S.auth='in';S.msg='Check your email to confirm your account, then sign in.';render();return}
      enter();
    }).catch(function(e){authErr(e.message)});
  },
  signin:function(){
    var f=authFields();
    if(!f.email||!f.pw)return authErr('Enter your email and password.');
    authBusy();
    DB.signIn(f.email,f.pw).then(function(){S.busy=false;return enter()}).catch(function(e){authErr(e.message)});
  },
  forgot:function(){
    var f=authFields();if(!f.email)return authErr('Enter your email first, then tap Forgot password.');
    DB.resetPassword(f.email).then(function(){authErr('If that email has an account, a reset link is on its way.')}).catch(function(e){authErr(e.message)});
  },
  signout:function(){DB.signOut().then(function(){if(unsub){unsub();unsub=null}S.me=null;S.slates=[];S.offers=[];S.payments=[];S.friends=[];S.profiles={};S.tab='games';closeSheet();S.auth='in';S.msg='';render()})},
  tab:function(t){S.tab=t.dataset.t;render()},
  gsport:function(t){S.gs=t.dataset.s;render()},
  bfilter:function(t){S.bf=t.dataset.f;render()},
  pushon:function(){
    if(PUSH.busy||!PUSH.key)return;PUSH.busy=true;render();
    /* ask for permission first, straight from the tap: iPhone only allows it in direct response to a tap */
    Notification.requestPermission().then(function(p){
      if(p!=='granted'){pushSet(p==='denied'?'blocked':'off');throw 0}
      return navigator.serviceWorker.ready;
    }).then(function(reg){return reg.pushManager.getSubscription().then(function(s){return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlB64(PUSH.key)})})})
    .then(function(sub){return DB.savePush(sub.toJSON())})
    .then(function(){pushSet('on');toast('Notifications are on')})
    .catch(function(e){if(e){toast('Could not turn on: '+(e.message||e));pushSet('off')}});
  },
  pushoff:function(){
    navigator.serviceWorker.ready.then(function(reg){return reg.pushManager.getSubscription()}).then(function(sub){if(!sub)return;var ep=sub.endpoint;return sub.unsubscribe().then(function(){return DB.removePush(ep)})})
    .then(function(){pushSet('off');toast('Notifications off')}).catch(function(e){toast('Could not turn off: '+(e.message||e))});
  },
  pushtest:function(){PUSH.note='Sending…';render();DB.notify('test').then(function(r){r=r||{};
    PUSH.note=r.error?'The server said: '+r.error:!r.devices?'The server has no device saved for you. Turn notifications off and on again.':r.failed?'The phone service refused it: '+(r.detail||'unknown reason'):'Sent. It should arrive in a few seconds. If you are looking at the app, lock your phone or go to the Home Screen and wait.';
    render()})},
  friend:function(t){openSheet({type:'friend',id:t.dataset.id})},
  invite:function(){
    var url=location.origin+'/?invite='+S.me.code,txt='Join me on Evens! Bet against each other on games and keep score.';
    if(navigator.share){navigator.share({title:'Evens',text:txt,url:url}).catch(function(){});return}
    try{navigator.clipboard.writeText(txt+' '+url).then(function(){toast('Invite link copied')},function(){toast(url)})}catch(e){toast(url)}
  },
  hfilter:function(t){S.hf=t.dataset.f;S.hn=15;render()},
  histmore:function(){S.hn=(S.hn||15)+15;render()},
  refresh:function(){toast('Checking for new scores');loadData()},
  game:function(t){openSheet({type:'game',k:t.dataset.k})},
  gprops:function(t){
    var g=DATA.by[t.dataset.k];if(!g)return;
    PR={k:g.k,loading:true,err:'',q:'',p:null,data:null};openSheet({type:'props'});
    var url=DB.mode==='mock'?'demo-props.json':'/api/props?lg='+encodeURIComponent(g.lg)+'&an='+encodeURIComponent(g.an)+'&hn='+encodeURIComponent(g.hn)+'&t='+encodeURIComponent(g.t);
    fetch(url).then(function(r){return r.json()}).then(function(d){if(!PR||PR.k!==g.k)return;PR.loading=false;if(d.error)PR.err=d.error;else PR.data=d;renderSheet()}).catch(function(){if(!PR)return;PR.loading=false;PR.err='provider';renderSheet()});
  },
  pplayer:function(t){PR.p=+t.dataset.i;renderSheet()},
  pback:function(){PR.p=null;renderSheet()},
  pcustom:function(t){initB('slate');B.tab='prop';var g=DATA.by[t.dataset.k];if(g)B.pp.sport=g.lg==='NCAAF'?'NFL':g.lg;if(!STATS[B.pp.sport])B.pp.sport='NFL';B.pp.stat=STATS[B.pp.sport][0][0];openSheet({type:'builder'});syncAll()},
  pline:function(t){
    var g=DATA.by[PR.k],p=PR.data.players[PR.p],l=p.lines[+t.dataset.j],sp=g.lg==='NCAAF'?'NFL':g.lg;
    initB(t.dataset.mode,{prop:{sport:sp,player:p.name,stat:l.m,line:l.pt,t:g.t}});openSheet({type:'builder'});syncAll();
  },

  gchallenge:function(t){initB('slate',{k:t.dataset.k,kind:'spread'});openSheet({type:'builder'});syncAll()},
  gpost:function(t){initB('post',{k:t.dataset.k,kind:'spread'});openSheet({type:'builder'});syncAll()},
  open:function(t){openSheet({type:'slate',id:t.dataset.id})},
  close:function(){closeSheet()},
  scrim:function(t,e){if(e.target===t)closeSheet()},
  newslate:function(){initB('slate');openSheet({type:'builder'});syncAll()},
  newpost:function(){initB('post');openSheet({type:'builder'});syncAll()},
  gofriends:function(){closeSheet();S.tab='me';render()},
  stake:function(t){var e=$('bd-stake');if(e){e.value=t.dataset.n;B.stake=t.dataset.n}},
  btab:function(t){B.tab=t.dataset.t;renderSheet();syncAll()},
  addgl:function(t){
    var g=DATA.by[t.dataset.k],k=t.dataset.kind,src=t.dataset.k+':'+k,i=B.legs.findIndex(function(l){return l.src===src});
    if(!g)return;
    if(i>=0){B.legs.splice(i,1);renderSheet();syncAll();return}
    addLeg(gameLeg(g,k));
  },
  addprop:function(){
    var p=B.pp,e=$('pp-err'),name=p.player.trim(),st=STATS[p.sport].find(function(s){return s[0]===p.stat})||STATS[p.sport][0];
    if(!name){e.textContent='Enter a player name.';return}
    addLeg({id:uid('l_'),sport:p.sport,kind:'prop',day:'Custom',player:name,stat:st[0],line:st[1],vegas:null,result:null,live:null});
    B.pp.player='';
  },
  rmleg:function(t){B.legs.splice(+t.dataset.i,1);renderSheet();syncAll()},
  nudge:function(t){var i=+t.dataset.i,l=B.legs[i],r=rangeFor(l);l.line=Math.max(r[0],Math.min(r[1],l.line+parseFloat(t.dataset.d)));var rg=document.querySelector('input[data-li="'+i+'"]');if(rg)rg.value=l.line;syncLeg(i)},
  vegasleg:function(t){var i=+t.dataset.i,l=B.legs[i];l.line=l.vegas;var rg=document.querySelector('input[data-li="'+i+'"]');if(rg)rg.value=l.line;syncLeg(i)},
  sendslate:function(){
    var e=$('bd-err'),st=parseFloat(B.stake);
    if(!(st>=1&&st<=500)){e.textContent='Stake must be between $1 and $500.';return}
    if(!B.legs.length){e.textContent='Add at least one leg.';return}
    if(!B.opp){e.textContent='Choose a friend.';return}
    if(B.legs.some(started)){e.textContent='One of those games has already started. Remove it.';return}
    var sl={id:uid('s_'),creator:V(),opp:B.opp,stakeC:Math.round(st*100),created:Date.now(),picks:[],legs:B.legs.map(function(l){return JSON.parse(JSON.stringify(l))})};
    var nm=pname(B.opp);
    DB.createSlate(sl).then(function(){sl.rev=0;S.slates.unshift(sl);S.tab='pos';closeSheet();render();toast('Challenge sent to '+nm);DB.notify('pick',sl.id)}).catch(fail);
  },
  postbet:function(){
    var e=$('bd-err'),st=parseFloat(B.stake);
    if(!(st>=1&&st<=500)){e.textContent='Stake must be between $1 and $500.';return}
    if(!B.legs.length){e.textContent='Add a spread, total or prop first.';return}
    if(started(B.legs[0])){e.textContent='That game has already started.';return}
    var o={id:uid('o_'),by:V(),leg:JSON.parse(JSON.stringify(B.legs[0])),side:B.side==='b'?'b':'a',stakeC:Math.round(st*100),created:Date.now(),status:'open'};
    DB.createOffer(o).then(function(){S.offers.unshift(o);S.tab='board';closeSheet();render();toast('Posted to the board')}).catch(fail);
  },
  takeoffer:function(t){
    var o=S.offers.find(function(x){return x.id===t.dataset.id}),v=V();if(!o||o.status!=='open'||o.by===v)return;
    if(started(o.leg)){toast('That game has started');return}
    var leg=JSON.parse(JSON.stringify(o.leg));
    var sl={id:uid('s_'),creator:o.by,opp:v,stakeC:o.stakeC,created:Date.now(),fromBoard:true,picks:[{lid:leg.id,by:o.by,side:o.side}],legs:[leg]};
    DB.takeOffer(o.id,sl).then(function(){return reload()}).then(function(){toast('Matched. It is in Positions.');DB.notify('taken',sl.id)}).catch(function(e){fail(e);reload()});
  },
  cancelpost:function(t){var o=S.offers.find(function(x){return x.id===t.dataset.id});if(o&&o.status==='open'&&o.by===V()){DB.cancelOffer(o.id).then(function(){o.status='cancelled';render()}).catch(fail)}},
  draftpick:function(t){var sl=slOf(t);if(!sl||slStatus(sl)!=='drafting'||slOrder(sl)!==V()||pickOf(sl,t.dataset.lid))return;
    var l=legOf(sl,t);if(l&&started(l)){toast('That game has started');return}
    sl.picks.push({lid:t.dataset.lid,by:V(),side:t.dataset.side==='b'?'b':'a'});persist(sl).then(function(ok){if(ok)DB.notify('pick',sl.id)})},
  liveupdate:function(t){var sl=slOf(t),l=legOf(sl,t);if(!l)return;var r=readScore(l);if(!r){toast('Enter the score first');return}r.at=Date.now();l.live=r;persist(sl,'Score updated')},
  postfinal:function(t){var sl=slOf(t),l=legOf(sl,t);if(!l)return;var r=readScore(l);if(!r){toast('Enter the final score first');return}
    l.live=Object.assign({},r,{at:Date.now()});var res={by:V(),confirmed:false};if(l.kind==='prop')res.v=r.v;else{res.a=r.a;res.b=r.b}l.result=res;persist(sl,'Final posted. Waiting on confirmation.').then(function(ok){if(ok)DB.notify('confirm',sl.id)})},
  confirmscore:function(t){var sl=slOf(t),l=legOf(sl,t);if(l&&l.result&&l.result.by!==V()){l.result.confirmed=true;persist(sl,'Confirmed')}},
  disputescore:function(t){var sl=slOf(t),l=legOf(sl,t);if(l&&!gameOf(l)){l.result=null;persist(sl,'Final cleared. Post it again.')}},
  cancelslate:function(t){var sl=slOf(t);if(!sl||sl.picks.length)return;DB.deleteSlate(sl.id).then(function(){S.slates=S.slates.filter(function(s){return s.id!==sl.id});closeSheet();render()}).catch(fail)},
  paid:function(t){var v=V(),o=t.dataset.id,n=pairNet(v,o);if(!n)return;
    var p=n>0?{from:o,to:v,c:n}:{from:v,to:o,c:-n};p.id=uid('p_');p.at=Date.now();
    DB.addPayment(p).then(function(){S.payments.push(p);render();toast('Marked paid');DB.notify('paid',p.id)}).catch(fail)},
  undopay:function(t){var id=t.dataset.id;DB.delPayment(id).then(function(){S.payments=S.payments.filter(function(p){return p.id!==id});render()}).catch(fail)},
  copycode:function(){var c=S.me.code;try{navigator.clipboard.writeText(c).then(function(){toast('Code copied')},function(){toast('Your code: '+c)})}catch(e){toast('Your code: '+c)}},
  addfriend:function(){
    var code=$('fc').value.trim().toUpperCase(),e=$('fr-err');
    if(!/^[A-Z0-9]{3}-[A-Z0-9]{4}$/.test(code)){e.textContent='Codes look like ABC-1234.';return}
    if(code===S.me.code){e.textContent='That is your own code.';return}
    DB.addFriend(code).then(function(p){return reload().then(function(){toast((p&&p.name||'Friend')+' added')})}).catch(function(err){var el=$('fr-err');if(el)el.textContent=err.message})
  },
  rmfriend:function(t){var id=t.dataset.id;
    if(S.slates.some(function(s){return inSlate(s,id)&&slStatus(s)!=='done'})){toast('Finish your open challenges with them first');return}
    DB.removeFriend(id).then(function(){return reload()}).catch(fail)}
};
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-act]');if(!t)return;
  var f=A[t.dataset.act];if(f)f(t,e);
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&sheet){closeSheet();return}
  if(e.key==='Enter'&&e.target.closest&&e.target.closest('.auth')&&e.target.tagName==='INPUT'){A[S.auth==='up'?'signup':'signin']()}
});
document.addEventListener('change',function(e){
  var t=e.target,id=t.id;
  if(!B)return;
  if(id==='bd-opp')B.opp=t.value;
  else if(id==='bd-stake')B.stake=t.value;
  else if(id==='bd-gs'){B.gs=t.value;renderSheet();syncAll()}
  else if(id==='pp-sport'){B.pp.sport=t.value;B.pp.stat=STATS[t.value][0][0];renderSheet();syncAll()}
  else if(id==='pp-stat')B.pp.stat=t.value;
  else if(t.name==='bd-side')B.side=t.value;
});
document.addEventListener('input',function(e){
  var t=e.target;
  if(t.id==='pp-q'&&PR){PR.q=t.value;var el=$('pp-list');if(el)el.innerHTML=playerList();return}
  if(!B)return;
  if(t.matches&&t.matches('input[type=range][data-li]')){var i=+t.dataset.li;B.legs[i].line=parseFloat(t.value);syncLeg(i)}
  else if(t.id==='bd-stake')B.stake=t.value;
  else if(t.id==='pp-player')B.pp.player=t.value;
});

function boot(){
  invCapture();
  try{if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('/sw.js')}catch(e){}
  if(DB.mode==='unconfigured'){render();return}
  render();loadData();
  DB.onAuth(function(ev){if(ev==='SIGNED_IN'&&!S.me&&S.ready)enter()});
  DB.session().then(function(u){if(u)enter();else{S.ready=true;render()}}).catch(function(){S.ready=true;render()});
}
boot();
})();

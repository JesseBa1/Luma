(async()=>{
const wait=ms=>new Promise(r=>setTimeout(r,ms)),ready=async()=>{while(working)await wait(20); await wait(95)},key=(key,code=key)=>window.dispatchEvent(new KeyboardEvent("keydown",{key,code})),click=async id=>{$(id).click();await ready()};
async function shot(name){
 await wait(365);
 const stage=$('stage').getBoundingClientRect();
 let issues=[];
 for(const n of document.querySelectorAll('button,select,.row,#stage,footer,#choices,header,dialog')){
  let r=n.getBoundingClientRect();
  if(!r.width||r.height<1)continue;
  let id=n.id||n.title||n.className||n.tagName;
  if(n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1)issues.push(id+' overflow');
  if(!n.closest('#atlasCards')&&(r.x<-.5||r.y<-.5||r.right>innerWidth+.6||r.bottom>innerHeight+.6))issues.push(id+' exceeds');
 }
 host('review '+JSON.stringify([name,item.name,innerWidth,innerHeight,devicePixelRatio,Math.round(stage.width),Math.round(stage.height),expanded,[...document.querySelectorAll('#choices .card.current')].map(b=>[b.title,b.hidden]),issues]));
 host('shot-'+name);await wait(220)
}
async function vp(w,h){host('viewport:'+w+':'+h);await wait(280)}
async function toTab(k){$('tabs').children[k].click();await ready()}

const test=(ok,label)=>{if(!ok)throw Error(label);host('pass '+label)};
const res=async(w,h)=>{
  host('qa:screens:screen,1,0,0,'+w+','+h+',1,0');await wait(330);
};
try{
 const start=[screen.width,screen.height];host('screen '+start);
 test(item.idyll===1,'first');
 await shot('first');
 const tint=()=>$('apply').style.getPropertyValue('--hue');
 const warm=tint();
 const neutral=getComputedStyle($('pick')).backgroundColor;
 await click('prev');await wait(470);test(item.src===shelves[2].at(-1).src,'wrap left');
 await click('next');await wait(470);test(item.idyll===1,'wrap right');
 await load(collection[0]);await shot('natural');const meadow=tint();
 await load(petScenes[1]);await shot('ocean');const ocean=tint();
 await click('theme');await shot('nightSea');await click('theme');
 await load(collection[17]);await shot('sunset');
 host('tints '+[warm,meadow,ocean,tint()]);
 test(warm!==ocean&&meadow!==ocean&&getComputedStyle($('pick')).backgroundColor===neutral,'only apply tinted');
 await load(petScenes[0]);await click('more');await shot('more');await click('about');test($('updates').open&&!$('extras').matches(':popover-open'),'more to updates');await click('aboutClose');await click('next');await wait(440);key('ArrowRight');await ready();await wait(460);
 test(item.idyll===3,'right after next');await shot('second7');
 await click('play');const old=item,mark=time;await click('library');$('atlasTabs').children[0].click();await shot('atNatural');
 $('atlasTabs').children[4].click();test($('atlasCards').children.length===20,'twenty after dark');await shot('atNight');key('Escape');await ready();
 test(!expanded&&item===old&&paused&&time===mark,'escape restores');
 await click('library');$('atlasTabs').children[1].click();test($('atlasCards').children.length===26,'city collection');await shot('atCity');
 $('atlasCards').children[10].click();await ready();test(item.src==='coast.png'&&tab===1&&paused,'train via atlas');await shot('train7');
 await click('play');await load(petScenes[4]);await vp(1366,733);await shot('wide7');
 await vp(1880,990);await shot('wider7');await vp(988,818);await click('library');await shot('atPets');catalog(false);
 await click('apply');await wait(1200);test(active?.idyll===5,'active status');await shot('active7');await load(petScenes[1]);await wait(2100);await shot('other7');
 test(one('#choices .playing')?.scene.idyll===5&&one('#choices .current').scene.idyll===2,'active badge');await click('stop');await wait(380);test(!active,'stop');
 await click('theme');await shot("dark7");await click('theme');await click('full');await wait(2000);await shot('immersive');key('Escape');await wait(300);
 await load(collection[9]);await click('motion');
 test(stillMode&&previewMode()===-1&&$('play').hidden&&!$('export')&&!$('dialog'),'static control, no video controls');
 const stillTime=time;await shot('static');
 test(time===stillTime,'static preview stays still');
 await click('apply');await wait(1300);test(active?.stillWallpaper&&$('apply').disabled,'static desktop applied');
 await click('motion');test(!stillMode&&!$('apply').disabled,'same image can switch back to motion');
 await click('apply');await wait(1300);test(active&&!active.stillWallpaper&&$('apply').disabled,'dynamic replacement');
 await click('stop');await wait(350);
 await vp(620,490);for(let j=0;j<4;j++)host('zoom+');await shot('small7');await click('library');$('atlasTabs').children[1].click();await shot('smallGrid7');$('atlasCards').children[10].click();await ready();test(item.src===sample.src&&tab===1,'small train');
 await res(1080,1920);await shot("pSmall");await click('motion');await shot('staticTall');await click('motion');
 host('zoom0');await vp(988,818);await load(petScenes[1]);await shot("portrait7");await res(1920,1080);await shot('horiz7');
 await load(companions[6]);await wait(510);await shot('cats');
 await load(gardens[6]);await shot('loft');
 await load(collection[15]);await shot('rainMetro');
 await load(editions[53]);await shot('lamp');
 await load(editions[50]);await shot('station');
 await vp(740,525);await shot('midsmall');await vp(988,818);await res(...start);
 const blob=await(await fetch('still/14.png')).blob();ingest(new File([blob],'我的两只小狗在午睡 · 旅行记忆 夏天的红色沙发.png',{type:'image/png'}));await ready();
 host("pet classification "+JSON.stringify([item.category,item.indoor,item.mode,cardList.map(o=>o.mode)]));await shot('own7');
 test(item.category===3&&item.indoor&&cardList.length===5&&item.mode===34,'indoor options');
 key('ArrowRight');await ready();test(item.mode===35,'import switch');
 await click('motion');test(stillMode&&previewMode()===-1,'import still');
 await click('apply');await wait(1300);test(active?.blob&&active.stillWallpaper,'imported static wallpaper');
 await click('stop');await wait(300);await click('motion');test(previewMode()===35,'restore imported style');
 await vp(620,490);await shot('ownsmall7');
 await click('library');test(!item.blob,'return library');await click('back');test(item.mode===35,'restore import');
 await record('last',null);host("all verified");
}catch(e){host("issue "+e.stack);await record('last',null)}
host("finish")
})();

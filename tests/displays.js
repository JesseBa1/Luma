(async()=>{
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),click=id=>$(id).click(),pause=async(fn,why,limit=7000)=>{
   const start=performance.now();while(!fn()){if(performance.now()-start>limit)throw Error(why);await wait(45)}
 };
 const test=(x,name)=>{if(!x)throw Error(name);host('pass '+name)};
 const shot=async name=>{await wait(300);host('shot-'+name);await wait(290)};
 const twin='desk,1,0,0,1440,900,1,0;panel,2,-1280,80,1280,720,0,1';
 let probe,bounds,icons;
 const assertIcons=async (guard,visible,label)=>{
   icons=null;await wait(165);host('qa:icons');await pause(()=>icons,'icon state');
   test(icons===('icons:'+guard+':'+visible+':3').toLowerCase(),label+' '+icons);
 };
 chrome.webview.addEventListener('message',e=>{
   if(e.data.startsWith('icons:'))icons=e.data.toLowerCase();
   if(e.data.startsWith('probe:'))probe=e.data.slice(6);
   if(e.data.startsWith('bounds:'))bounds=e.data.slice(7);
 });
 const inspect=async()=>{probe=null;await wait(510);host('qa:probe');await pause(()=>probe!=null,'missing probe');host('windows '+probe);return probe};
 const setup=async(text,fn)=>{host('qa:screens:'+text);await pause(fn,'layout change');await wait(130)};
 const target=async id=>{click('apply');await wait(250);one('[data-id="'+id+'"]').click();await wait(70)};
 const apply=async id=>{click('applyHere');await pause(()=>!requests.has(id),'timeout applying '+id,24000);test(playing.has(id),'applied '+id)};
 try{
  await pause(()=>displays.length,'real display');
  host('native '+displays.map(x=>[x.number,x.w,x.h,x.primary,x.internal]));
  host('qa:bounds');await pause(()=>bounds,'bounds');test(bounds==='True','full bleed');
  // One screen loses the water in the 16:9 thumbnail crop. Both previews
  // must still match the actual, independently rendered display surfaces.
  await setup('wide,1,0,0,2560,1440,1,0;portrait,2,2560,0,1080,1920,0,1',()=>displays.some(d=>d.id==='portrait'));
  await load(collection[9]);paused=true;click('apply');await wait(200);
  const targets=[...$('targets').querySelectorAll('canvas')];
  test(targets.length===2,'two preview crops');
  for(const phase of [0,.21]){
    time=phase;paintTargets();
    for(const c of targets){
      const thumb=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const ref=document.createElement('canvas');
      ref.width=c.width;ref.height=c.height;
      renderer.draw(c.width,c.height,settings(item.mode,c.ratio),time);
      const ctx=ref.getContext('2d',{alpha:false});
      ctx.drawImage(view,0,0);
      const expected=ctx.getImageData(0,0,c.width,c.height).data;
      test(!thumb.some((v,i)=>Math.abs(v-expected[i])>1),'preview matches output '+c.ratio+' '+phase);
    }
  }
  closeTargets();paused=false;
  await load(collection[15]);click('theme');await shot('lightEdge');
  await setup(twin,()=>displays.length===2);
  await target('panel');await shot('chooseLight');
  test(targetRatio()===1280/720&&!$('applyHere').disabled,'target aspect');
  await apply('panel');let p=await inspect();
  test(p.startsWith('panel,-1280,80,1280,720,')&&p.includes('gallery/15.png')&&!p.includes('desk,'),'left negative coordinate, laptop only');
  await assertIcons(true,false,'forced icon hiding with no tray switch');
  host('qa:showIcons');await wait(1000);
  await assertIcons(true,false,'shown icon layer hidden again');
  click('theme');await load(companions[6]);await target('desk');await shot('chooseDark');
  await apply('desk');p=await inspect();
  test(p.includes('desk,0,0,1440,900,')&&p.includes('still/7.png')&&p.includes('gallery/15.png'),'two separate scenes');
  await target('panel');await shot('both');
  click('stopHere');await pause(()=>!playing.has('panel'),'stop laptop');p=await inspect();
  test(!p.includes('panel,')&&p.includes('desk,0,0,1440,900,')&&p.includes('still/7.png'),'other player survives independent stop');
  await assertIcons(true,false,'second display still playing');
  await load(gardens[6]);await target('panel');await apply('panel');
  await setup('panel,2,0,0,720,1280,1,1;desk,1,720,-120,1440,900,0,0',()=>displays[0].id==='panel');
  p=await inspect();test(p.includes('panel,0,0,720,1280,')&&p.includes('desk,720,-120,1440,900,')&&p.includes('plates/loft.png'),'rotation and primary swap');
  await setup('panel,2,0,0,720,1280,1,1',()=>displays.length===1);p=await inspect();
  test(!p.includes('desk,')&&p.includes('panel,0,0,720,1280,')&&active?.garden===7,'unplug');
  await setup(twin,()=>displays.length===2);await target('desk');
  test(!active&&$('stopHere').disabled,'unplugged screen stays off');
  await shot('replug');click('screenClose');
  // A pending apply for a disconnected id must never fall back to primary.
  host('apply:gone:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  p=await inspect();test(!p.includes('desk,')&&p.includes('panel,'),'missing id not redirected');
  await load(collection[2]);await target('panel');await apply('panel');p=await inspect();
  test(p.includes('lavender.png')&&!p.includes('loft.png'),'replace selected player');
  host('viewport:620:490');await wait(230);for(let i=0;i<4;i++)host('zoom+');await wait(240);
  await target('desk');await shot('tinyTargets');
  test($('screens').scrollWidth<=$('screens').clientWidth+1&&$('applyHere').getBoundingClientRect().bottom<innerHeight,'small target picker');
  click('screenClose');host('zoom0');host('viewport:988:818');await wait(330);
  host('qa:stopAll');await pause(()=>playing.size===0,'stop all');
  await assertIcons(false,true,'restored on last stop');
  // Select a subset in a three-monitor layout and preserve a third wallpaper.
  const three=twin+';right,3,1440,-200,720,1280,0,0';
  await setup(three,()=>displays.length===3);
  await load(editions[50]);await target('right');await apply('right');
  const keep=playing.get('right').ticket;
  await load(editions[66]);click('motion');click('apply');await wait(250);
  test(stillMode&&$('applyHere').disabled&&checkedScreens.size===0,'never preselect another screen');
  click('allScreens');test(checkedScreens.size===3,'select all');
  click('allScreens');test(!checkedScreens.size&&$('applyHere').disabled,'clear all');
  const select=id=>one('[data-id="'+id+'"]').click();
  select('desk');select('panel');
  test(checkedScreens.size===2&&!$('applyHere').disabled&&$('applyHere').title.includes('2'),'multi-selection');
  const names=()=>Array.from(document.querySelectorAll('#targets .info'),b=>b.textContent.trim()).join(',');
  test(names()==='主屏幕,副屏幕1,副屏幕2'&&!$('screenHint')&&!one('#targets .spec'),'simple screen names');
  test(one('#targets canvas').width>500,'large crop preview');
  test($('toast').hidden&&getComputedStyle($('tabs')).display==='none','no stale toast or categories');
  await shot('multiStill');
  const stillStamp=time;click('motionOn');await wait(250);test(time!==stillStamp,'live previews advance');
  test(!stillMode&&checkedScreens.size===2,'live preview retains selection');
  click('motionOff');test(stillMode&&checkedScreens.size===2,'switch back without losing selection');
  click('applyHere');await pause(()=>requests.size===0,'apply two',25000);
  test(playing.get('desk')?.scene.stillWallpaper&&playing.get('panel')?.scene.stillWallpaper&&playing.get('right').ticket===keep,'apply two, preserve third');
  p=await inspect();
  test(p.split('true,0,-1]').length===3&&p.includes('right,1440,-200,720,1280,')&&p.includes('new/97.webp'),'native static players and live third');
  const stamp=playing.get('panel').ticket;
  click('motion');await target('desk');
  test(!$('applyHere').disabled,'change motion on same scene');await apply('desk');
  p=await inspect();
  test(playing.get('panel').ticket===stamp&&playing.get('right').ticket===keep&&p.includes('true,0,-1]')&&p.includes(',false,')&&!p.includes('false,0,'),'one dynamic, one static, one untouched');
  click('apply');await wait(180);click('allScreens');await shot('multiLive');click('applyHere');
  await pause(()=>requests.size===0,'apply all',25000);
  test(playing.size===3&&[...playing.values()].every(r=>!r.scene.stillWallpaper&&same(r.scene,item)),'all three play');
  p=await inspect();test(!p.includes('true,0,-1]')&&p.split('new/113.webp').length===4,'native dynamic players');
  click('apply');await wait(190);click('allScreens');
  test($('applyHere').disabled&&!$('stopHere').disabled,'already applied');
  select('right');click('stopHere');await pause(()=>playing.size===1,'stop selected');
  test(playing.has('right'),'batch stop preserves other display');
  click('apply');await wait(200);click('allScreens');
  await setup(twin,()=>displays.length===2);
  test(!$('screens').open&&!playing.size,'topology change cancels stale selection');
  click('apply');await wait(200);click('allScreens');click('applyHere');
  await pause(()=>!requests.size,'apply twin',25000);
  test(playing.size===2,'two screens one click');
  click('apply');await wait(180);click('allScreens');await shot('twinAll');
  click('stopHere');await pause(()=>playing.size===0,'stop both');
  await assertIcons(false,true,'restored after stopping batch');
  click('motion');await target('panel');await apply('panel');
  await assertIcons(true,false,'force hide on laptop with only a static scene');
  await setup('desk,1,0,0,1440,900,1,0',()=>displays.length===1);
  await assertIcons(false,true,'restore on last disconnect');
  await setup(twin,()=>displays.length===2);click('motion');
  host('qa:initiallyHidden');click('motion');await target('desk');await apply('desk');
  test(playing.get('desk')?.scene.stillWallpaper,'static only');
  await assertIcons(true,false,'hidden for static wallpaper alone');
  host('qa:showIcons');await wait(1000);
  await assertIcons(true,false,'rehide while preserving initial hidden state');

  host('qa:stopAll');await pause(()=>playing.size===0,'stop all again');
  await assertIcons(false,false,'preserved initially hidden icons');click('motion');
  await setup(three+';top,4,0,-1080,1920,1080,0,0',()=>displays.length===4);
  click('apply');await wait(330);click('allScreens');await shot('four');
  test(names()==='主屏幕,副屏幕1,副屏幕2,副屏幕3'&&checkedScreens.size===4,'four labeled screens');
  test($('targets').scrollWidth<=$('targets').clientWidth+1&&$('targets').scrollHeight<=$('targets').clientHeight+1,'four fit');
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));await wait(90);
  test(!$('screens').open&&!playing.size&&getComputedStyle($('tabs')).display!=='none','return without applying');
  await setup(twin,()=>displays.length===2);
  click('about');await shot('settings');click('check');
  await pause(()=>$('check').dataset.action==='check','check release',30000);
  host("check result "+$('updateStatus').textContent);await shot('updated');
  click('aboutClose');host("all verified");
 }catch(e){host("issue "+e.stack)}
 host('finish');
})();

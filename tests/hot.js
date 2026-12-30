(async()=>{
 const wait=t=>new Promise(r=>setTimeout(r,t));
 const expect=(ok,msg)=>{if(!ok)throw Error(msg);host('pass '+msg)};
 async function until(test){for(let i=0;i<300;i++){if(test())return;await wait(80)}throw Error('timeout '+String(test))}
 let resp='',probe='';
 chrome.webview.addEventListener('message',e=>{
   if(e.data.startsWith('hot:test:'))resp=e.data.slice(9);
   if(e.data.startsWith('hot:probe:'))probe=e.data.slice(10);
 });
 const shot=async key=>{await wait(210);host('shot-'+key);await wait(350)};
 const test=async(action,result)=>{
   resp='';host('qa:hot:'+action);await until(()=>resp);
   expect(resp===result,action+' '+resp);
 };
 const check=async version=>{
   probe='';host('qa:hot:probe');await until(()=>probe);
   const list=probe.split(';').map(x=>JSON.parse(x));
   expect(list.length===3&&list.every(x=>x[0]===version&&x[2]),'live renderers '+probe);
   expect(new Set(list.map(r=>r[1])).size===3&&list.some(r=>r[1]===collection[4].src)&&list.some(r=>r[1]===collection[5].src),'independent scenes');
 };
 try{
   await until(()=>!!item&&!!displays.length);
   if(sessionStorage.reboot==='yes'){
     sessionStorage.removeItem('reboot');
     expect(hotSwap.version()==='7.2.1','persist after reload');
     $('about').click();await shot('reloaded');
     $('resetHot').click();$('resetHot').click();
     await until(()=>$('updateStatus').textContent.includes('已恢复'));
     expect(hotSwap.version()==='7.2.0'&&$('resetHot').hidden,'reset to builtin');
     host('all verified');host('finish');return;
   }
   expect(hotSwap.version()==='7.2.0','cold start');
   host('qa:screens:desk,1,0,0,1440,900,1,0;panel,2,-1280,80,1280,720,0,1');
   await until(()=>displays.length===2);
   for(const [k,id] of [[4,'desk'],[5,'panel']]){
     await load(collection[k]);chooseDisplay(id);await applySelected();
     await until(()=>playing.has(id));
   }
   await load(collection[6]);paused=true;paint();const stamp=time;
   const tickets=[...playing.values()].map(r=>r.ticket).join();
   $('about').click();await check('7.2.0');
   await test('corrupt','rejected');await check('7.2.0');
   await test('invalid','rejected');await check('7.2.0');
   await test('interrupt','rejected');await check('7.2.0');
   expect(!getComputedStyle(document.documentElement).getPropertyValue('--qa-hot'),'rollback after second player failure');
   exporting=true;await test('valid','rejected');exporting=false;await check('7.2.0');
   await test('valid','ok');await check('7.2.1');
   await until(()=>$('updateStatus').textContent.includes('已生效'));
   expect(getComputedStyle(document.documentElement).getPropertyValue('--qa-hot').trim()==='72','stylesheet replaced');
   expect(time===stamp&&paused&&selectedId==='panel'&&[...playing.values()].map(r=>r.ticket).join()===tickets,'selection, position, live tickets');
   await shot('hot');
   await test('valid','rejected');await check('7.2.1');
   await test('reset','ok');await check('7.2.0');
   expect(!getComputedStyle(document.documentElement).getPropertyValue('--qa-hot'),'reset css');
   await test('valid','ok');await check('7.2.1');
   host('qa:stopAll');await until(()=>playing.size===0);
   sessionStorage.reboot='yes';location.reload();
 }catch(e){host('issue '+e.message+' '+e.stack);host('finish')}
})();

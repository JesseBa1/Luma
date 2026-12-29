const collection=[
  {
    "name": "风过草坡",
    "mode": 25,
    "src": "gallery/0.png"
  },
  {
    "name": "赤砂落日",
    "mode": 21,
    "src": "gallery/1.png"
  },
  {
    "name": "薰衣草之丘",
    "mode": 15,
    "src": "gallery/2.png"
  },
  {
    "name": "白山月升",
    "mode": 26,
    "src": "gallery/3.png"
  },
  {
    "name": "花田微风",
    "mode": 15,
    "src": "gallery/4.png"
  },
  {
    "name": "镜湖晨雾",
    "mode": 4,
    "src": "gallery/5.png"
  },
  {
    "name": "云间梯田",
    "mode": 16,
    "src": "gallery/6.png"
  },
  {
    "name": "苇岸归雁",
    "mode": 27,
    "src": "gallery/7.png"
  },
  {
    "name": "萤火之森",
    "mode": 0,
    "src": "gallery/8.png"
  },
  {
    "name": "风车与海",
    "mode": 21,
    "src": "gallery/9.png"
  },
  {
    "name": "樱色电车",
    "mode": 10,
    "src": "gallery/10.png"
  },
  {
    "name": "江上清晨",
    "mode": 28,
    "src": "gallery/11.png"
  },
  {
    "name": "午后长坡",
    "mode": 29,
    "src": "gallery/12.png"
  },
  {
    "name": "初雪路口",
    "mode": 30,
    "src": "gallery/13.png"
  },
  {
    "name": "云上小镇",
    "mode": 21,
    "src": "gallery/14.png"
  },
  {
    "name": "细雨高架",
    "mode": 31,
    "src": "gallery/15.png"
  },
  {
    "name": "夏日站台",
    "mode": 10,
    "src": "gallery/16.png"
  },
  {
    "name": "天台黄昏",
    "mode": 6,
    "src": "gallery/17.png"
  },
  {
    "name": "橘色航站",
    "mode": 32,
    "src": "gallery/18.png"
  },
  {
    "name": "月下跨海桥",
    "mode": 33,
    "src": "gallery/19.png"
  }
];
const companions=[["海风停留","碎光与潮汐"],["树下玩伴","轻触尾尖"],["晨雾相依","草穗与晨光"],["橘树窗边","叶影入窗"],["亚麻午睡","斜阳缓移"],["一尾深碧","游光与鳍影"],["一窗夜雨","倚窗听雨"],["月下温室","枝间月色"],["暮色成双","晚霞映河"],["枫下同眠","秋光缓移"]].map(([name,action],i)=>({
  name,action,pet:i+1,src:'still/'+(i+1)+'.png',mode:50+i
}));
const idylls=[["日影移床","斜阳与浅眠"],["海风入窗","双帘听潮"],["暮田灯火","远灯入水"],["挨着午睡","相倚呼吸"],["雨歇庭前","檐滴与涟漪"]].map(([name,action],i)=>({
  name,action,pet:11+i,idyll:i+1,src:'still/'+(11+i)+'.png',mode:90+i
}));
const petScenes=[...idylls,...companions];
collection.push(...petScenes);
const gardens=[["海湾午后","花枝海光"],["晴风草地","树影摇曳"],["春日原野","花茎随风"],["青橙窗前","枝叶摇动"],["午后厨房","藤影微晃"],["水下花园","水草流光"],["雨夜阁楼","雨落窗前"],["月光温室","藤蔓轻摆"],["樱花河畔","樱枝拂风"],["秋日林场","枫影流动"]].map(([name,action],i)=>({
  name,action,garden:i+1,src:'pets/'+(i+1)+'.png',mode:40+i
}));
collection.push(...gardens);
const sceneNames=["草浪与树影","风卷沙脊","花穗随风","雪峰流岚","向阳花摇曳","湖面倒影","梯田浮光","雁过芦荡","灯火流萤","海风转帆","落樱与门帘","轮渡过江","树影拂街","初雪与信号灯","云上风车","雨中列车","花影与海潮","晚霞映窗","航灯与远机","桥上车流"];
sceneNames.forEach((action,i)=>{
  Object.assign(collection[i],{mode:60+i,action});
  if([9,14,15].includes(i))collection[i].clean='plates/'+i+'.png';
});

const sample={src:'coast.png',name:'海边列车',mode:80,action:'暮色微澜'};
const shelves=[collection.slice(0,10),[...collection.slice(10,20),sample],petScenes,gardens];
collection[2].src='plates/lavender.png';
collection[6].src='plates/terraces.png';
collection[18].src='plates/airfield.png';
collection[2].action='蜂落花穗';collection[6].action='白鹭过田';collection[18].action='云迹渐散';
idylls[0].clean='plates/linen.png';
idylls[1].clean='plates/curtains.png';
idylls[4].clean='plates/pool.png';

gardens[6].src='plates/loft.png';
[...collection,sample].forEach((s,i)=>s.thumb='thumbs/'+(i+1)+'.jpg');

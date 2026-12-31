// Effect, maximum light change in 8-bit steps, then the permitted regions.
defineScenes(90,[
  ['leaves',11,[142,55,74,51]], // 21 日影移床
  ['water',16,[115,145,159,126,211,126,211,151,115,151]], // 22 海风入窗
  ['lamp',15,[117,96,10,5],[117,107,11,4],[117,125,22,6]], // 23 暮田灯火
  ['sun',14,[63,39,52,29]], // 24 挨着午睡
  ['ring',18,[152,127,38,14]], // 25 雨歇庭前
]);

// Alternatives for narrow (x) or wide (y) crops.
croppedCue(90,'x','sun',11,[248,48,44,36]); // 21 日影移床 · 床头上方墙面
croppedCue(91,'x','water',15,[259,122,35,6]); // 22 海风入窗 · 猫耳上方的海面
croppedCue(92,'x','sun',11,[239,50,44,16]); // 23 暮田灯火 · 山顶晚霞
croppedCue(93,'x','sun',14,[221,20,44,15]); // 24 挨着午睡 · 靠背上的日光
croppedCue(93,'y','sun',14,[88,82,23,10]); // 24 挨着午睡 · 斜阳末端
croppedCue(94,'x','leaves',12,[271,41,44,30]); // 25 雨歇庭前 · 远树反光

// Coordinates come from 360 x 203 proof sheets in uncropped source space.
// One cue per scene. Four values describe an ellipse, longer paths a polygon.
// The hot-update reader also accepts these paths in the original 836 x 470 grid.
const motionRegions={};
const sceneCues=new Map();

function boundary(points){
  if(points.length===4){
    const [x,y,w,h]=points;
    points=[];
    for(let k=0;k<32;k++){
      const a=k*Math.PI/16;
      points.push(x+w*Math.cos(a),y+h*Math.sin(a));
    }
  }
  const edges=[];
  for(let i=0;i<points.length;i+=2){
    edges.push((points[i]*836/360).toFixed(2)+' '+(points[i+1]*470/203).toFixed(2));
  }
  return 'M'+edges.join(' L')+'Z';
}

function defineScenes(first,rows){
  rows.forEach(([effect,level,...shapes],i)=>{
    const mode=first+i;
    const channel=['water','ring','cascade'].includes(effect)?'water':'light';
    motionRegions[mode]={[channel]:shapes.map(boundary).join(' ')};
    sceneCues.set(mode,{effect,level,shapes});
  });
}

// Red is reserved for artist-selected alternatives on cropped displays.
// They are source-space ellipses, never a screen-space or full-frame effect.
// Keep the legacy key "leaves" so installed clients can read signed updates.
function croppedCue(mode,axis,effect,level,shape){
  const cue=sceneCues.get(mode);
  if(!cue||!['x','y','xy'].includes(axis)||shape.length!==4)
    throw Error('Invalid crop cue '+mode);
  if(!cue.alternates)cue.alternates=[];
  cue.alternates.push({axis,effect,level,shape});
  const regions=motionRegions[mode];
  regions.leaves=[regions.leaves,boundary(shape)].filter(Boolean).join(' ');
}

// Rasterise only on a scene change, never during a frame. The canvas holds
// geometric weights alone. The source photo and its mip chain stay untouched.
function regionMap(regions){
  const canvas=new OffscreenCanvas(1672,941);
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.scale(canvas.width/836,canvas.height/470);
  ctx.lineJoin='round';
  for(const [key,color,width] of [['leaves','#f00',8],['water','#0f0',5],['light','#00f',6]]){
    if(!regions[key])continue;
    const path=new Path2D(regions[key]);
    ctx.save();
    ctx.clip(path,'evenodd');
    ctx.fillStyle=color;
    ctx.fillRect(0,0,836,470);
    // A stack of thin inner strokes gives the vertex weights a soft edge.
    ctx.strokeStyle='#000';
    for(let i=8;i>=1;i--){
      ctx.lineWidth=2*width*i/8;
      ctx.globalAlpha=1/i;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  return canvas;
}

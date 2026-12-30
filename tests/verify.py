from pathlib import Path
import subprocess, json, numpy as np, cv2, concurrent.futures
L=Path("test-profile/Luma.log").read_text(encoding="utf-8-sig")
metadata=[json.loads(x.split("editor info ")[1]) for x in L.splitlines() if 'editor info ' in x]
assert len(metadata)==116
def run(data):
 i,name,src,effect,secs,w,h=data
 clip=f'clip{i}.mp4'
 m=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',clip]))['streams'][0]
 assert m['codec_name']=='h264' and (m['width'],m['height'])==(1920,1080) and m['r_frame_rate']=='30/1' and int(m['nb_frames'])==30*secs and float(m['duration'])==secs
 read=lambda a: cv2.imread(f'frame-{i}{a}.jpg').astype(np.int16)
 diff=lambda a,b:np.mean(np.abs(a-b))
 aa=read(0)
 seam=diff(aa,read(1))
 final=diff(aa,read(7))
 first=diff(aa,read(8))
 color=read(2)
 sat=np.mean(color.max(2)-color.min(2))
 contrast=np.mean(np.abs(np.diff(color.mean(2),axis=1)))+np.mean(np.abs(np.diff(color.mean(2),axis=0)))
 proc=subprocess.Popen(['ffmpeg','-threads','3','-xerror','-v','error','-i',clip,'-filter_threads','2','-vf','scale=480:270:flags=area,format=gray','-f','rawvideo','-'], stdout=subprocess.PIPE)
 d=[]; ref=[];zero=prev=None
 while True:
  frame=proc.stdout.read(480*270)
  if not frame:break
  x=np.frombuffer(frame,np.uint8).astype(np.int16)
  if zero is None:zero=x
  else:d.append(diff(prev,x))
  if len(d)%15==0:ref.append(diff(zero,x))
  prev=x
 assert proc.wait()==0 and len(d)==30*secs-1
 loop=diff(zero,prev)
 vals=[sat,contrast,seam,final,first,loop,np.mean(d),np.max(d),max(ref)]
 print(i,name,*[round(float(x),3) for x in vals],flush=True)
 return [*data,*[round(float(x),4) for x in vals]]
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as e:
 results=list(e.map(run,metadata))
Path("data.json").write_text(json.dumps(results,ensure_ascii=False),encoding="utf8")
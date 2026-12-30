using System;
using System.Collections.Generic;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;

partial class Luma {
    List<DisplayTarget> screens=new List<DisplayTarget>();
    // Keep the current wallpaper until its replacement has loaded successfully.
    readonly Dictionary<string,Paper> live=new Dictionary<string,Paper>();
    readonly Dictionary<string,Paper> staging=new Dictionary<string,Paper>();
    bool HasPlayers {get{return live.Count+staging.Count>0;}}
    DisplayTarget Target(string id){return screens.Find(d=>d.Id==id);}
    static bool Contains(Dictionary<string,Paper> set,Paper p){
        Paper current;
        return set.TryGetValue(p.Target,out current)&&current==p;
    }
    bool Owns(Paper p){return Contains(live,p)||Contains(staging,p);}
    void SyncTray(){
        bool applied=!quit&&live.Count>0;
        iconGuard.Enabled=applied;
        Desktop.HideIcons(applied);
#if !QA
        tray.Visible=!quit&&HasPlayers;
        if(!HasPlayers&&playback!=null){playback.Dispose();playback=null;}
#endif
        if(!quit&&!HasPlayers&&!Visible)Reveal();
    }
    void StopOne(string key,string reason){
        if(Target(key)==null&&!live.ContainsKey(key)&&!staging.ContainsKey(key))return;
        foreach(var set in new[]{staging,live}){
            Paper p;
            if(set.TryGetValue(key,out p)){
                set.Remove(key);p.Dispose();
            }
        }
        if(!quit)Send(editor,reason+":"+key);
        SyncTray();
    }
    void StopAll(){
        var ids=new HashSet<string>(live.Keys);
        ids.UnionWith(staging.Keys);
        foreach(var id in ids)StopOne(id,"stopped");
    }
    bool RefreshScreens(bool reposition){
        List<DisplayTarget> next;
        try{
#if QA
            next=testScreens??DisplayTarget.Read();
#else
            next=DisplayTarget.Read();
#endif
        }catch(Exception ex){
            Log("Display enumeration: "+ex.Message);
            Send(editor,"screensError");return false;
        }
        // On a disconnect never transfer a player's wallpaper to the new primary.
        foreach(var old in screens){
            var d=next.Find(x=>x.Id==old.Id);
            if(d==null){StopOne(old.Id,"detached");continue;}
            Paper p;
            if((reposition||old.Bounds!=d.Bounds)&&live.TryGetValue(d.Id,out p)){
                try{Desktop.Attach(p,d.Bounds);}
                catch(Exception ex){Log(ex.Message);PlayerFailed(p);}
            }
        }
        screens=next;
        string summary=String.Join(";",screens.ConvertAll(d=>d.Describe()).ToArray());
        Send(editor,"displays:"+summary);
        return true;
    }
    async Task ApplyToDisplays(string msg){
        // Resolve the complete selection against one current topology. Never
        // redirect a disconnected target to the primary screen.
        var batch=new Dictionary<string,string>();
        foreach(string part in msg.Substring(6).Split(';')){
            string[] fields=part.Split(':');
            Guid ticket;
            if(fields.Length!=2||!Guid.TryParseExact(fields[1],"N",out ticket)||batch.ContainsKey(fields[0]))return;
            batch.Add(fields[0],fields[1]);
        }
        bool ready=!switching&&RefreshScreens(false);
        var starts=new List<Task>();
        foreach(var entry in batch){
            string id=entry.Key,token=entry.Value,reply=":"+id+":"+token;
            if(!ready||Target(id)==null||staging.ContainsKey(id)){
                Send(editor,"failed"+reply);continue;
            }
#if !QA
            if(!ClaimPlayback()){Send(editor,"oldVersion"+reply);continue;}
#endif
            starts.Add(StartDisplay(id,token));
        }
        await Task.WhenAll(starts);
    }
    async Task StartDisplay(string id,string token){
        Paper p=null;
        try{
            p=new Paper(Target(id),token);
            staging.Add(id,p);
            p.FormClosed+=(s,a)=>{
                if(!quit&&Owns(p))BeginInvoke((Action)(()=>{if(!quit)PlayerFailed(p);}));
            };
            SyncTray();
            p.CreateControl();
            var handle=p.Handle;
            WatchLoading(p);
            await CreateView(p,p);
        }catch(Exception ex){
            Log("Display startup: "+ex.Message);
            if(p!=null)PlayerFailed(p);
            else{Send(editor,"failed:"+id+":"+token);SyncTray();}
        }
    }
    async void WatchLoading(Paper player){
        await Task.Delay(20000);
        if(!quit&&Contains(staging,player))PlayerFailed(player);
    }
    void PlayerReady(Paper p){
        if(!Contains(staging,p))return;
        var d=Target(p.Target);
        if(d==null){PlayerFailed(p);return;}
        try{Desktop.Attach(p,d.Bounds);}
        catch(Exception ex){Log("Attach: "+ex.Message);PlayerFailed(p);return;}
        Paper old;
        live.TryGetValue(p.Target,out old);
        live[p.Target]=p;
        staging.Remove(p.Target);
        if(old!=null)old.Dispose();
        SyncTray();
        Send(editor,"active:"+p.Target+":"+p.Ticket);
    }
    void PlayerFailed(Paper p){
        if(Contains(staging,p))staging.Remove(p.Target);
        else if(Contains(live,p))live.Remove(p.Target);
        else return;
        p.Dispose();
        Send(editor,"failed:"+p.Target+":"+p.Ticket);
        SyncTray();
    }
#if QA
    List<DisplayTarget> testScreens;
    bool TestScreenMessage(string msg){
        if(msg.StartsWith("qa:screens:")){
            var list=new List<DisplayTarget>();
            foreach(string part in msg.Substring(11).Split(';')){
                string[] a=part.Split(',');
                list.Add(new DisplayTarget{Id=a[0],Number=Int32.Parse(a[1]),Bounds=new Rectangle(
                    Int32.Parse(a[2]),Int32.Parse(a[3]),Int32.Parse(a[4]),Int32.Parse(a[5])),Primary=a[6]=="1",BuiltIn=a[7]=="1"});
            }
            testScreens=list;
            RefreshScreens(true);return true;
        }
        if(msg=="qa:icons"){Send(editor,"icons:"+iconGuard.Enabled+":"+Desktop.IconsVisible+":"+tray.ContextMenuStrip.Items.Count);return true;}
        if(msg=="qa:showIcons"){Desktop.SetTestIconState(true);return true;}
        if(msg=="qa:initiallyHidden"){Desktop.SetTestIconState(false);return true;}
        if(msg=="qa:probe"){
            ProbePlayers();return true;
        }
        if(msg=="qa:stopAll"){StopAll();return true;}
        return false;
    }
    async void ProbePlayers(){
        var report=new List<string>();
        foreach(var p in new List<Paper>(live.Values)){
            var bounds=p.RectangleToScreen(p.ClientRectangle);
            var state=await p.Browser.ExecuteScriptAsync("[item.src || item.name,item.mode,view.width,view.height,stillMode,time,previewMode()]");
            report.Add(p.Target+","+bounds.X+","+bounds.Y+","+bounds.Width+","+bounds.Height+","+state);
        }
        Send(editor,"probe:"+String.Join(";",report.ToArray()));
    }
#endif
}

using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

// Signed drawing updates are applied in memory. Native upgrades remain opt-in setup files.
partial class Luma {
    const string Repo="https://github.com/JesseBa1/Luma";
    const string Latest="https://api.github.com/repos/JesseBa1/Luma/releases/latest";
    readonly Version currentVersion=new Version(7,4,0);
    static readonly JavaScriptSerializer json=new JavaScriptSerializer();
    static readonly HttpClient client=new HttpClient{Timeout=TimeSpan.FromSeconds(35)};
    CancellationTokenSource updateTask;
    Asset offered,setup;
    Version target;
    string HotName(Version v){return "Luma-Hot-"+currentVersion+"-v"+v+".lumahot";}
    bool IsHot(Asset a){return a!=null&&a.name==HotName(target);}
    string savedPackage;
    public sealed class Asset {
        public string name {get;set;}
        public string digest {get;set;}
        public string browser_download_url {get;set;}
        public long size {get;set;}
    }
    public sealed class Release {
        public string tag_name {get;set;}
        public string body {get;set;}
        public bool draft {get;set;}
        public bool prerelease {get;set;}
        public Asset[] assets {get;set;}
    }
    void CancelUpdate(){if(updateTask!=null)updateTask.Cancel();}
    void Status(string status,string action,string notes=null,int progress=-1){
        if(!quit)Send(editor,"updater:"+json.Serialize(new{status=status,action=action,notes=notes,progress=progress}));
    }
    static void OpenLink(string url){Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}
    static HttpRequestMessage GetRequest(string url){
        System.Net.ServicePointManager.SecurityProtocol=System.Net.SecurityProtocolType.SystemDefault;
        var request=new HttpRequestMessage(HttpMethod.Get,url);
        request.Headers.UserAgent.ParseAdd("Luma-Windows/7.4.0");
        return request;
    }
    void Inspect(Release release){
        setup=offered=null;
        Version v;
        if(release==null||release.draft||release.prerelease||String.IsNullOrEmpty(release.tag_name)||
            !Version.TryParse(release.tag_name.TrimStart('v','V'),out v))throw new InvalidDataException();
        if(release.tag_name!="v"+v)throw new InvalidDataException();
        target=v;
        if(v<=EffectiveVersion){
            Status("已是最新版本 · v"+EffectiveVersion,"check","");return;
        }
        string prefix=Repo+"/releases/download/"+release.tag_name+"/";
        foreach(var a in release.assets??new Asset[0]){
            if(a==null||a.name==null||a.browser_download_url!=prefix+a.name||a.size<=0||
                a.digest==null||!System.Text.RegularExpressions.Regex.IsMatch(a.digest,@"^sha256:[a-fA-F0-9]{64}\z"))continue;
            if(IsHot(a)&&a.size<=HotLimit)offered=a;
            if(a.name=="Luma-Setup-x64-v"+v+".exe"&&a.size<=1073741824)setup=a;
        }
        if(offered==null)offered=setup;
        var notes=(release.body??"").Trim();
        if(notes.Length>950)notes=notes.Substring(0,950)+"…";
        if(IsHot(offered))Status("可热更新到 v"+v+" · "+Math.Ceiling(offered.size/1024.0)+" KB · 无需重启","hot",notes);
        else if(offered!=null)Status("发现新版 v"+v+" · "+Math.Ceiling(offered.size/1048576.0)+" MB","download",notes);
        else Status("发现新版 v"+v+"，请前往版本列表查看下载选项。","check",notes);
    }
    async Task Download(Asset a,CancellationToken cancel){
        bool hot=IsHot(a);
        var folder=hot?data:Path.Combine(root,"updates");
        Directory.CreateDirectory(folder);
        var dest=Path.Combine(folder,a.name);
        if(File.Exists(dest))dest=Path.Combine(folder,Path.GetFileNameWithoutExtension(a.name)+"-"+DateTime.Now.ToString("yyyyMMddHHmmss")+".exe");
        var temp=dest+"."+Guid.NewGuid().ToString("N")+".part";
        try{
            Status("正在下载更新包…","cancel","",0);
            using(var req=GetRequest(a.browser_download_url))
            using(var response=await client.SendAsync(req,HttpCompletionOption.ResponseHeadersRead,cancel)){
                response.EnsureSuccessStatusCode();
                using(var source=await response.Content.ReadAsStreamAsync())
                using(cancel.Register(()=>source.Dispose())){
                    await SaveVerified(a,source,temp,cancel);
                }
            }
            cancel.ThrowIfCancellationRequested();
            if(hot){await ApplyHot(temp,target,cancel);return;}
            File.Move(temp,dest);
            savedPackage=dest;
            Status("安装包已校验。打开文件夹后，从托盘退出留影，再双击安装包更新。","folder","");
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
    async Task SaveVerified(Asset a,Stream source,string path,CancellationToken cancel){
        long total=0;
        int last=-1;
        using(var hash=SHA256.Create())
        using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None,81920,true)){
            byte[] buf=new byte[81920];
            int n;
            while((n=await source.ReadAsync(buf,0,buf.Length,cancel))!=0){
                if((total+=n)>a.size)throw new InvalidDataException();
                hash.TransformBlock(buf,0,n,buf,0);
                await output.WriteAsync(buf,0,n,cancel);
                int pct=(int)(total*100/a.size);
                if(last!=pct){Status("正在下载更新包 · "+pct+"%","cancel",null,pct);last=pct;}
            }
            hash.TransformFinalBlock(buf,0,0);
            string digest="sha256:"+BitConverter.ToString(hash.Hash).Replace("-","");
            if(total!=a.size||!String.Equals(digest,a.digest,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
        }
    }
    async Task HandleUpdate(string command){
        if(command=="update:cancel"){CancelUpdate();return;}
        if(command=="update:repo"||command=="update:author"||command=="update:releases"||command=="update:folder"){
            try{
                if(command=="update:folder"){
                    if(savedPackage!=null)OpenLink(Path.GetDirectoryName(savedPackage));
                    Status("可再次检查新版本。","check","");
                }else OpenLink(command=="update:repo"?Repo:command=="update:author"?"https://github.com/JesseBa1":Repo+"/releases");
            }catch(Exception){Status("无法打开链接或文件夹。","check","");}
            return;
        }
        if(updateTask!=null)return;
        bool reset=command=="update:reset";
        bool fetch=offered!=null&&command==(IsHot(offered)?"update:hot":"update:download");
        if(!reset&&!fetch&&command!="update:check")return;
        bool hot=fetch&&IsHot(offered);
        updateTask=new CancellationTokenSource();
        updateTask.CancelAfter(TimeSpan.FromMinutes(fetch?45:0.4));
        try{
            if(reset)await ApplyHot(null,null,updateTask.Token);
            else if(fetch)await Download(offered,updateTask.Token);
            else{
                Status("正在检查 GitHub 上的正式版…","busy","");
                using(var req=GetRequest(Latest))
                using(var response=await client.SendAsync(req,updateTask.Token)){
                    response.EnsureSuccessStatusCode();
                    Inspect(json.Deserialize<Release>(await response.Content.ReadAsStringAsync()));
                }
            }
        }catch(Exception ex){
            Log("Update: "+ex.GetType().Name+" "+ex.GetBaseException().Message);
            var message=updateTask.IsCancellationRequested&&fetch?"下载已取消":
                fetch?"下载或文件校验失败，原版本未改变。":"暂时无法检查更新，请稍后再试或打开版本列表。";
            if(hot&&!updateTask.IsCancellationRequested){
                offered=setup;
                Status("热更新未生效，已保留原版本。"+(setup==null?"请稍后重试。":"也可以使用完整安装包。"),setup==null?"check":"download","");
            }else if(reset)Status("恢复失败，当前版本未改变。","check","");
            else Status(message,fetch?(hot?"hot":"download"):"check","");
        }finally{
            updateTask.Dispose();updateTask=null;
        }
    }
}

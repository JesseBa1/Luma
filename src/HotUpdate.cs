using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.WinForms;

partial class Luma {
    // A patch is a complete set of drawing programs, motion limits and CSS.
    // No files are unpacked into the application directory.
    const long HotLimit=1048576;
    sealed class Patch {
        internal Version Version;
        internal string Content;
    }
    sealed class PatchInfo {
        public int format {get;set;}
        public string version {get;set;}
        public string @base {get;set;}
    }
    bool switching;
#if QA
    bool interruptLast;
#endif
    Patch applied;
    string HotFile {get{return Path.Combine(data,"hot-"+currentVersion+".lumahot");}}
    Version EffectiveVersion {get{return applied==null?currentVersion:applied.Version;}}
    Patch VerifyHot(string file,Version expected){
        if(new FileInfo(file).Length>HotLimit)throw new InvalidDataException();
        string[] envelope=File.ReadAllText(file,Encoding.ASCII).Split('\n');
        if(envelope.Length!=3||envelope[0]!="LUMA1")throw new InvalidDataException();
        var bytes=Convert.FromBase64String(envelope[2]);
        var signature=Convert.FromBase64String(envelope[1]);
        using(var s=typeof(Luma).Assembly.GetManifestResourceStream("Luma.publisher"))
        using(var key=new StreamReader(s))
        using(var rsa=new RSACryptoServiceProvider()){
            rsa.PersistKeyInCsp=false;
            rsa.FromXmlString(key.ReadToEnd());
            if(!rsa.VerifyData(bytes,CryptoConfig.MapNameToOID("SHA256"),signature))throw new InvalidDataException();
        }
        var info=json.Deserialize<PatchInfo>(new UTF8Encoding(false,true).GetString(bytes));
        Version next;
        if(info==null||info.format!=1||info.@base!=currentVersion.ToString()||
           !Version.TryParse(info.version,out next)||next<=currentVersion||
           (expected!=null&&next!=expected))throw new InvalidDataException();
        return new Patch{Version=next,Content=Convert.ToBase64String(bytes)};
    }
    void RestoreHot(){
        if(!File.Exists(HotFile))return;
        try{applied=VerifyHot(HotFile,null);}
        catch(Exception e){Log("Ignored invalid patch: "+e.Message);}
    }
    void HotBoot(WebView2 web){
        Send(web,"hot:start:"+(applied==null?"":applied.Content));
    }
    async Task<bool> InvokeHot(WebView2 web,string action){
        if(quit||web==null||web.IsDisposed)return false;
        var result=web.ExecuteScriptAsync("hotSwap."+action);
        if(await Task.WhenAny(result,Task.Delay(20000))!=result)return false;
        return await result=="true";
    }
    async Task CleanupHot(List<WebView2> views,string command){
        foreach(var web in views){
            try{await InvokeHot(web,command);}
            catch(Exception e){Log("Hot cleanup: "+e.Message);}
        }
    }
    async Task ApplyHot(string file,Version expected,CancellationToken stop){
        if(switching||staging.Count!=0)throw new InvalidOperationException("Busy");
        Patch candidate=file==null?null:VerifyHot(file,expected);
        if(candidate!=null&&candidate.Version<=EffectiveVersion)throw new InvalidDataException();
        var views=new List<WebView2>{editor};
        foreach(var p in live.Values)views.Add(p.Browser);
        switching=true;
        bool committed=false;
        Exception failure=null;
        try{
            Status("正在验证动效和各屏画面…","busy","");
            string prepare="prepare('"+(candidate==null?"":candidate.Content)+"')";
            foreach(var action in new[]{prepare,"commit()"}){
                foreach(var web in views){
                    stop.ThrowIfCancellationRequested();
#if QA
                    if(interruptLast&&action=="commit()"&&web==views[views.Count-1])
                        throw new InvalidOperationException("Last player disconnected");
#endif
                    if(!await InvokeHot(web,action))throw new InvalidOperationException("View rejected update");
                }
            }
            stop.ThrowIfCancellationRequested();
            if(quit||live.Count!=views.Count-1||staging.Count!=0)throw new InvalidOperationException("Displays changed");
            // The .part and active file are on the same volume. Persist only
            // after the editor and all current players accepted the switch.
            if(candidate==null)File.Delete(HotFile);
            else if(File.Exists(HotFile))File.Replace(file,HotFile,null);
            else File.Move(file,HotFile);
            applied=candidate;
            committed=true;
        }catch(Exception e){failure=e;}
        try{await CleanupHot(views,committed?"finish()":"abort()");}
        finally{switching=false;}
        if(failure!=null)throw failure;
        offered=null;
        Status((candidate==null?"已恢复内置版本":"热更新已生效")+" · v"+EffectiveVersion,"check","");
    }
#if QA
    // Tests get a separate embedded public key and fixed, local fixture names.
    async Task TestHot(string command){
        if(command=="probe"){
            var views=new List<WebView2>{editor};
            foreach(var p in live.Values)views.Add(p.Browser);
            var states=new List<string>();
            foreach(var web in views)states.Add(await web.ExecuteScriptAsync(
                "[hotSwap.version(),item.src,renderer.activeSource===hotSwap.source(item.mode)]"));
            Send(editor,"hot:probe:"+String.Join(";",states.ToArray()));return;
        }
        string path=Path.Combine(data,"qa-"+Guid.NewGuid().ToString("N")+".part");
        try{
            if(command=="reset")await ApplyHot(null,null,CancellationToken.None);
            else{
                interruptLast=command=="interrupt";
                var name=command=="invalid"?"invalid":"valid";
                byte[] bytes=File.ReadAllBytes(Path.Combine(root,name+".lumahot"));
                if(command=="corrupt")bytes[18]=(byte)(bytes[18]=='A'?'B':'A');
                var next=new Version(7,5,4);
                var fileName=HotName(next);
                string digest;
                using(var sha=SHA256.Create())digest="sha256:"+BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","");
                var asset=new Asset{name=fileName,size=bytes.Length,digest=digest,browser_download_url=Repo+"/releases/download/v"+next+"/"+fileName};
                Inspect(new Release{tag_name="v"+next,assets=new[]{asset}});
                if(offered!=asset)throw new InvalidDataException("Version not offered");
                using(var stream=new MemoryStream(bytes))await SaveVerified(asset,stream,path,CancellationToken.None);
                await ApplyHot(path,next,CancellationToken.None);
            }
            Send(editor,"hot:test:ok");
        }catch(Exception e){
            Log("QA rejected: "+e.Message);
            Send(editor,"hot:test:rejected");
        }finally{interruptLast=false;if(File.Exists(path))File.Delete(path);}
    }
#endif
}

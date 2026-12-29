using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Security.Cryptography;
using System.Text;
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
partial class Luma {
    static string root=AppDomain.CurrentDomain.BaseDirectory;
    bool quit=false;
    object editor=null;
    string last="";
    static void Log(string message){Console.WriteLine(message);}
    void Send(object unused,string message){last=message;Console.WriteLine(message.Substring(0,Math.Min(message.Length,140)));}
    static void Main(string[] args){new Luma().Run(args.Length>0).GetAwaiter().GetResult();}
    async Task Run(bool online){
        var bytes=Encoding.UTF8.GetBytes("Luma sample update");
        string digest;
        using(var sha=SHA256.Create())digest="sha256:"+BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
        const string setup="Luma-Setup-x64-v7.2.0.exe";
        var a=new Asset{name=setup,size=bytes.Length,digest=digest,browser_download_url=Repo+"/releases/download/v7.2.0/"+setup};
        var release=new Release{tag_name="v7.2.0",assets=new[]{a}};
        Inspect(release);
        if(offered==null)throw new Exception("Valid update rejected");
        string path=Path.Combine(root,Guid.NewGuid().ToString("N")+".part");
        try{
            await SaveVerified(a,new MemoryStream(bytes),path,CancellationToken.None);
            if(!File.Exists(path))throw new Exception("No payload");
            File.Delete(path);
            bytes[0]^=1;
            try{await SaveVerified(a,new MemoryStream(bytes),path,CancellationToken.None);throw new Exception("Corrupt payload accepted");}
            catch(InvalidDataException){Console.WriteLine("Corrupt payload rejected");}
        }finally{if(File.Exists(path))File.Delete(path);}
        a.browser_download_url="https://example.org/"+setup;
        Inspect(release);
        if(offered!=null)throw new Exception("External update accepted");
        if(online){
            await HandleUpdate("update:check");
            if(!last.Contains("已是最新版本")&&offered==null)Environment.ExitCode=2;
        }
    }
}

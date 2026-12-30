using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: System.Reflection.AssemblyTitle("留影")]
[assembly: System.Reflection.AssemblyProduct("留影")]
[assembly: System.Reflection.AssemblyVersion("7.4.0.0")]

class Paper : Form {
    protected override bool ShowWithoutActivation { get { return true; } }
    public readonly string Target, Ticket;
    public WebView2 Browser;
    public Paper(DisplayTarget display,string ticket){
        Target=display.Id;Ticket=ticket;
        ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.Manual;Bounds=display.Bounds;
        BackColor=Color.FromArgb(16,18,23);
    }
}
partial class Luma : Form {
    static string root=AppDomain.CurrentDomain.BaseDirectory;
    static string data=Path.Combine(root,"data");
    const string site="https://luma.local/";
    CoreWebView2Environment env;
    WebView2 editor;
    NotifyIcon tray;
    ToolStripMenuItem hideIcons;
    bool quit,full;
#if !QA
    // A previous Luma can keep playing during preview and export.
    // Never attach a second wallpaper to Explorer while that instance is alive.
    System.Threading.Mutex playback;
    bool ClaimPlayback(){
        if(playback!=null)return true;
        bool available;
        var handle=new System.Threading.Mutex(false,"Local\\Luma.Scenery.785102",out available);
        if(!available){handle.Dispose();return false;}
        playback=handle;return true;
    }
#endif
    Rectangle last;
    FormWindowState oldState;
    readonly Timer topology=new Timer{Interval=550};
    [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")]static extern bool ShowWindow(IntPtr h,int n);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string name);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int key,ref int value,int len);
    static void Log(string s){try{File.AppendAllText(Path.Combine(data,"Luma.log"),DateTime.Now.ToString("s")+" "+s+Environment.NewLine);}catch{}}
    [STAThread] static void Main(){
#if QA
        data=Path.Combine(root,"test-profile");
#else
        bool first;
        using(var mutex=new System.Threading.Mutex(true,"Local\\Luma.Scenery.785102.v7.4",out first)){
            if(!first){
                var wnd=FindWindow(null,"留影 · V7.4");
                if(wnd!=IntPtr.Zero){ShowWindow(wnd,9);SetForegroundWindow(wnd);}
                return;
            }
#endif
        Directory.CreateDirectory(data);
        try{SetProcessDpiAwarenessContext((IntPtr)(-4));}catch{}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.ThreadException+=delegate(object sender,System.Threading.ThreadExceptionEventArgs a){Log(a.Exception.ToString());};
        Application.Run(new Luma());
#if !QA
        }
#endif
    }
    public Luma(){
        Text="留影 · V7.4";BackColor=Color.White;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.CenterScreen;
        var work=Screen.PrimaryScreen.WorkingArea;
        float scale;
        using(var g=Graphics.FromHwnd(IntPtr.Zero))scale=g.DpiX/96;
        UpdateFrame(scale,work);
        // Leave the taskbar and a small margin visible at any Windows scale.
        int height=(int)Math.Round(work.Height*.92);
        int width=Math.Min((int)Math.Round(work.Width*.92),(int)Math.Round(height*2.1));
        Size=new Size(width,height);
        MaximizedBounds=work;
        tray=new NotifyIcon{Text="留影 · V7.4",Icon=Icon};
        var menu=new ContextMenuStrip();
        menu.Items.Add("打开留影 V7.4",null,(a,b)=>Reveal());
        string showFlag=Path.Combine(data,"show-desktop-icons");
        hideIcons=new ToolStripMenuItem("应用壁纸时隐藏桌面图标"){
            CheckOnClick=true,Checked=!File.Exists(showFlag),
            ToolTipText="所有屏幕共用，停止最后一张动态壁纸后恢复原状"
        };
        hideIcons.CheckedChanged+=(sender,args)=>{
            Desktop.HideIcons(hideIcons.Checked&&live.Count>0);
            try{
                if(hideIcons.Checked)File.Delete(showFlag);else File.WriteAllText(showFlag,"1");
            }catch(Exception ex){Log("Tray preference: "+ex.Message);}
        };
        menu.Items.Add(hideIcons);
        menu.Items.Add("停止所有动态壁纸",null,(a,b)=>{StopAll();Reveal();});
        menu.Items.Add("退出留影",null,(a,b)=>{quit=true;Close();});
        tray.ContextMenuStrip=menu;tray.DoubleClick+=(a,b)=>Reveal();
        Shown+=async(a,b)=>{
            int corner=2,noBorder=-2;
            DwmSetWindowAttribute(Handle,33,ref corner,4);
            DwmSetWindowAttribute(Handle,34,ref noBorder,4);
            try{
                var options=new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling");
                env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"runtime"),options);
                RestoreHot();
                editor=await CreateView(this,null);
            }catch(Exception ex){
                Log(ex.ToString());
#if !QA
                MessageBox.Show("无法初始化，请检查 WebView2 运行时与目录写入权限。\n"+ex.Message,Text);
#endif
                Close();
            }
        };
        topology.Tick+=(a,b)=>{topology.Stop();RefreshScreens(true);};
        Resize+=(a,b)=>{
            if(WindowState!=FormWindowState.Minimized&&IsHandleCreated)
                UpdateFrame(ScreenScale(),Screen.FromHandle(Handle).WorkingArea);
            Send(editor,WindowState==FormWindowState.Maximized?"maximized":"windowed");
            Send(editor,WindowState==FormWindowState.Minimized?"hide":"show");
        };
        VisibleChanged+=(a,b)=>Send(editor,Visible?"show":"hide");
        FormClosing+=(a,b)=>{
            if(!quit&&HasPlayers&&b.CloseReason==CloseReason.UserClosing){
                b.Cancel=true;Hide();return;
            }
            quit=true;topology.Dispose();StopAll();Desktop.HideIcons(false);tray.Dispose();CancelUpdate();
        };
    }
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hwnd);
    float ScreenScale(){return Math.Max(1f,GetDpiForWindow(Handle)/96f);}
    void UpdateFrame(float factor,Rectangle work){
        MinimumSize=new Size(Math.Min(work.Width,(int)(620*factor)),Math.Min(work.Height,(int)(490*factor)));
        Padding=Padding.Empty;
    }
    [DllImport("user32.dll")]static extern bool ReleaseCapture();
    [DllImport("user32.dll")]static extern IntPtr SendMessage(IntPtr h,uint message,IntPtr w,IntPtr l);
    void StartResize(string edge){
        int hit;
        if(full||WindowState!=FormWindowState.Normal||!Int32.TryParse(edge,out hit)||hit<10||hit>17)return;
        var point=Cursor.Position;
        ReleaseCapture();
        SendMessage(Handle,0x00a1,(IntPtr)hit,(IntPtr)((point.Y<<16)|(point.X&0xffff)));
    }
    protected override void WndProc(ref Message m){
        base.WndProc(ref m);
        if(m.Msg==0x007e&&!quit&&topology!=null){topology.Stop();topology.Start();} // WM_DISPLAYCHANGE
        if(m.Msg==0x02E0&&IsHandleCreated){
            var work=Screen.FromHandle(Handle).WorkingArea;
            MaximizedBounds=work;UpdateFrame(ScreenScale(),work);
        }
    }
    void ZoomUI(string command){
        if(full||editor==null)return;
        double next=command=="zoom0"?1.0:editor.ZoomFactor+(command=="zoom+"?.1:-.1);
        editor.ZoomFactor=Math.Round(Math.Min(1.4,Math.Max(.8,next)),2);
    }
    void Reveal(){Show();WindowState=FormWindowState.Normal;Activate();Send(editor,"show");}
    static void Send(WebView2 target,string message){
        if(target!=null&&!target.IsDisposed&&target.CoreWebView2!=null)target.CoreWebView2.PostWebMessageAsString(message);
    }
    async Task<WebView2> CreateView(Form container,Paper player){
        bool isPaper=player!=null;
        var web=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
        if(isPaper)player.Browser=web;
        container.Controls.Add(web);
        await web.EnsureCoreWebView2Async(env);
        var c=web.CoreWebView2;
        c.Settings.AreBrowserAcceleratorKeysEnabled=false;
        c.Settings.IsZoomControlEnabled=false;c.Settings.IsStatusBarEnabled=false;
        c.Settings.AreDefaultContextMenusEnabled=false;c.Settings.AreDevToolsEnabled=false;
        c.Settings.IsNonClientRegionSupportEnabled=!isPaper;
        c.Settings.IsSwipeNavigationEnabled=false;
        web.AllowExternalDrop=!isPaper;
        c.SetVirtualHostNameToFolderMapping("luma.local",Path.Combine(root,"src","ui"),CoreWebView2HostResourceAccessKind.DenyCors);
        c.NavigationStarting+=(a,e)=>{if(!e.Uri.StartsWith(site,StringComparison.Ordinal))e.Cancel=true;};
        c.NewWindowRequested+=(a,e)=>e.Handled=true;
        c.PermissionRequested+=(a,e)=>{
            if(e.Uri.StartsWith(site,StringComparison.Ordinal)&&e.PermissionKind==CoreWebView2PermissionKind.MultipleAutomaticDownloads)
                e.State=CoreWebView2PermissionState.Allow;
        };
        c.DownloadStarting+=SaveMovie;
        c.WebMessageReceived+=(a,e)=>{
            if(!e.Source.StartsWith(site,StringComparison.Ordinal))return;
            string msg=e.TryGetWebMessageAsString();
            BeginInvoke((Action)(()=>{if(!quit)HandleMessage(player,msg);}));
        };
        c.ProcessFailed+=(a,e)=>{
            Log(e.ProcessFailedKind.ToString());
            if(isPaper&&e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)
                BeginInvoke((Action)(()=>{if(!quit)PlayerFailed(player);}));
        };
        c.Navigate(site+"index.html"+(isPaper?"?wall="+player.Ticket:""));
        return web;
    }
#if QA
    int testNumber=0;
#endif
    async void SaveMovie(object a,CoreWebView2DownloadStartingEventArgs e){
        var op=e.DownloadOperation;
        if(!op.Uri.StartsWith("blob:"+site,StringComparison.Ordinal)||op.MimeType!="video/mp4"){e.Cancel=true;return;}
        var defer=e.GetDeferral();
        try{
            await Task.Yield();
            e.Handled=true;
#if QA
            e.ResultFilePath=Path.Combine(root,"clip"+(++testNumber)+".mp4");
#else
            using(var dialog=new SaveFileDialog{Filter="MP4 视频|*.mp4",DefaultExt="mp4",FileName=Path.GetFileName(e.ResultFilePath),InitialDirectory=Directory.GetParent(root).FullName}){
                if(dialog.ShowDialog(this)!=DialogResult.OK){e.Cancel=true;return;}
                e.ResultFilePath=dialog.FileName;
            }
#endif
            op.StateChanged+=(s,b)=>{
                if(op.State==CoreWebView2DownloadState.Completed){Send(editor,"saved");Log("Export complete");}
                else if(op.State==CoreWebView2DownloadState.Interrupted)Send(editor,"saveError");
            };
        }finally{defer.Complete();}
    }
    async void HandleMessage(Paper player,string msg){
        bool isPaper=player!=null;
        if(isPaper&&!Owns(player))return;
        if(msg=="hot:request"){HotBoot(isPaper?player.Browser:editor);return;}
        if(msg=="hot:failed"){
            Log("Hot patch was incompatible at boot");
            if(!switching&&applied!=null){
                try{await ApplyHot(null,null,System.Threading.CancellationToken.None);}catch(Exception e){Log(e.Message);}
            }
            return;
        }
#if QA
        if(msg.StartsWith("thumb:")||msg.StartsWith("frame:")){
            var fields=msg.Split(':');
            var count=int.Parse(fields[1]);
            var filename=fields[0]=="thumb" ? Path.Combine(root,"src","ui","pets",count+".jpg"):Path.Combine(root,"frame-"+count+".jpg");
            File.WriteAllBytes(filename,Convert.FromBase64String(fields[2]));return;
        }
        Log((isPaper?"wall ":"editor ")+msg);
        if(msg.StartsWith("viewport:")){
            string[] fields=msg.Split(':');
            Size=new Size(int.Parse(fields[1]),int.Parse(fields[2]));
            return;
        }
        if(!isPaper&&msg=="qa:bounds"){
            Send(editor,"bounds:"+editor.Bounds.Equals(ClientRectangle));return;
        }
        if(!isPaper&&TestScreenMessage(msg))return;
        if(!isPaper&&msg.StartsWith("qa:hot:")){await TestHot(msg.Substring(7));return;}
        if(msg=="loaded"){await editor.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,"test.js")));return;}
        if(msg.StartsWith("shot-")){
            using(var f=File.Create(Path.Combine(root,msg+".png")))
                await (isPaper?player.Browser:editor).CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            return;
        }
        if(msg=="finish"){quit=true;Close();return;}
#endif
        if(msg.StartsWith("error:")||msg.StartsWith("log:"))Log(msg);
        if(isPaper){
            if(msg=="ready")PlayerReady(player);
            if(msg.StartsWith("error:"))PlayerFailed(player);
            return;
        }
        if(msg.StartsWith("edge:")){StartResize(msg.Substring(5));return;}
        if(msg=="displays"){RefreshScreens(false);return;}
        if(msg.StartsWith("apply:")){await ApplyToDisplay(msg);return;}
        if(msg.StartsWith("stop:")){StopOne(msg.Substring(5),"stopped");return;}
        if(msg.StartsWith("update:")){await HandleUpdate(msg);return;}
        switch(msg){
            case "dark":case "light":
                BackColor=msg=="dark"?Color.FromArgb(21,25,30):Color.White;break;
            case "zoom+":case "zoom-":case "zoom0":ZoomUI(msg);break;
            case "min":WindowState=FormWindowState.Minimized;break;
            case "max":MaximizedBounds=Screen.FromHandle(Handle).WorkingArea;WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;break;
            case "close":Close();break;
            case "full":
                if(!full){oldState=WindowState;WindowState=FormWindowState.Normal;last=Bounds;full=true;Padding=new Padding(0);Bounds=Screen.FromHandle(Handle).Bounds;}break;
            case "restore":
                if(full){full=false;Bounds=last;WindowState=oldState;UpdateFrame(ScreenScale(),Screen.FromHandle(Handle).WorkingArea);}break;
        }
    }
}

using System;
using System.IO;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

class Paper : Form {
    protected override bool ShowWithoutActivation { get { return true; } }
    public Paper(){
        ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.Manual;Bounds=Screen.PrimaryScreen.Bounds;
        BackColor=Color.FromArgb(16,18,23);
    }
}
class Luma : Form {
    static string root=AppDomain.CurrentDomain.BaseDirectory;
    static string data=Path.Combine(root,"data");
    const string site="https://luma.local/";
    CoreWebView2Environment env;
    WebView2 editor,paper;
    Paper surface;
    NotifyIcon tray;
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
    Timer timeout=new Timer{Interval=20000};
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
        using(var mutex=new System.Threading.Mutex(true,"Local\\Luma.Scenery.785102.v7",out first)){
            if(!first){
                var wnd=FindWindow(null,"Luma 流景 · V7");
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
        Text="Luma 流景 · V7";BackColor=Color.White;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.CenterScreen;
        var work=Screen.PrimaryScreen.WorkingArea;
        float scale;
        using(var g=Graphics.FromHwnd(IntPtr.Zero))scale=g.DpiX/96;
        UpdateFrame(scale,work);
        int height=Math.Min((int)(818*scale),work.Height-(int)(32*scale));
        int width=Math.Min((int)(988*scale),Math.Min(work.Width-30,Math.Max((int)(720*scale),(int)(height*1.24))));
        Size=new Size(width,height);
        MaximizedBounds=work;
        tray=new NotifyIcon{Text="Luma 流景 · V7",Icon=Icon};
        var menu=new ContextMenuStrip();
        menu.Items.Add("打开流景 V7",null,(a,b)=>Reveal());
        menu.Items.Add("停止动态壁纸",null,(a,b)=>{Stop("stopped");Reveal();});
        menu.Items.Add("退出流景",null,(a,b)=>{quit=true;Close();});
        tray.ContextMenuStrip=menu;tray.DoubleClick+=(a,b)=>Reveal();
        Shown+=async(a,b)=>{
            int corner=2;DwmSetWindowAttribute(Handle,33,ref corner,4);
            try{
                var options=new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling");
                env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"runtime"),options);
                editor=await CreateView(this,false);
            }catch(Exception ex){
                Log(ex.ToString());
#if !QA
                MessageBox.Show("无法初始化，请检查 WebView2 运行时与目录写入权限。\n"+ex.Message,Text);
#endif
                Close();
            }
        };
        timeout.Tick+=(a,b)=>Stop("failed");
        Resize+=(a,b)=>{
            if(WindowState!=FormWindowState.Minimized&&IsHandleCreated)
                UpdateFrame(ScreenScale(),Screen.FromHandle(Handle).WorkingArea);
            Send(editor,WindowState==FormWindowState.Minimized?"hide":"show");
        };
        VisibleChanged+=(a,b)=>Send(editor,Visible?"show":"hide");
        FormClosing+=(a,b)=>{
            if(!quit&&surface!=null&&b.CloseReason==CloseReason.UserClosing){
                b.Cancel=true;Hide();return;
            }
            quit=true;Stop("stopped");tray.Dispose();
        };
    }
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hwnd);
    float ScreenScale(){return Math.Max(1f,GetDpiForWindow(Handle)/96f);}
    void UpdateFrame(float factor,Rectangle work){
        MinimumSize=new Size(Math.Min(work.Width,(int)(620*factor)),Math.Min(work.Height,(int)(490*factor)));
        int border=full||WindowState==FormWindowState.Maximized?0:(int)Math.Ceiling(6*factor);
        if(Padding.Left!=border)Padding=new Padding(border);
    }
    static int EdgeAt(Point p,Size s,int n){
        int grab=3*n;
        if(p.Y<n||p.Y<grab&&(p.X<n||p.X>=s.Width-n))
            return p.X<grab?13:p.X>=s.Width-grab?14:12;
        if(p.Y>=s.Height-n||p.Y>=s.Height-grab&&(p.X<n||p.X>=s.Width-n))
            return p.X<grab?16:p.X>=s.Width-grab?17:15;
        return p.X<n?10:p.X>=s.Width-n?11:1;
    }
    protected override void WndProc(ref Message m){
        if(m.Msg==0x84&&!full&&WindowState==FormWindowState.Normal&&Padding.Left>0){
            long xy=m.LParam.ToInt64();
            var p=PointToClient(new Point((short)(xy&65535),(short)((xy>>16)&65535)));
            int hit=EdgeAt(p,ClientSize,Padding.Left);
            if(hit!=1){m.Result=(IntPtr)hit;return;}
        }
        base.WndProc(ref m);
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
    async Task<WebView2> CreateView(Form container,bool isPaper){
        var web=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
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
            BeginInvoke((Action)(()=>{if(!quit)HandleMessage(isPaper,msg);}));
        };
        c.ProcessFailed+=(a,e)=>{
            Log(e.ProcessFailedKind.ToString());
            if(isPaper&&e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)
                BeginInvoke((Action)(()=>{if(paper==web)Stop("failed");}));
        };
        c.Navigate(site+"index.html"+(isPaper?"?wall":""));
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
    async void HandleMessage(bool isPaper,string msg){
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
        if(msg=="loaded"){await editor.ExecuteScriptAsync(File.ReadAllText(Path.Combine(root,"test.js")));return;}
        if(msg.StartsWith("shot-")){
            using(var f=File.Create(Path.Combine(root,msg+".png")))
                await (isPaper?paper:editor).CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            return;
        }
        if(msg=="finish"){quit=true;Close();return;}
#endif
        if(msg.StartsWith("error:")||msg.StartsWith("log:"))Log(msg);
        if(isPaper){
            if(msg=="ready"){
                timeout.Stop();
#if !QA
                tray.Visible=true;
#endif
                Send(editor,"active");
#if QA
                await paper.ExecuteScriptAsync("setTimeout(()=>host('shot-wall'),500)");
#endif
            }
            if(msg.StartsWith("error:"))Stop("failed");
            return;
        }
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
            case "apply":
                try{
#if !QA
                    if(!ClaimPlayback()){Send(editor,"oldVersion");return;}
#endif
                    timeout.Start();
                    if(surface!=null){Send(paper,"refresh");return;}
                    surface=new Paper();
                    Desktop.Attach(surface);
                    paper=await CreateView(surface,true);
                    surface.FormClosed+=(sender,args)=>{
                        if(!quit&&surface==sender)BeginInvoke((Action)(()=>{if(surface==sender){surface=null;Stop("failed");}}));
                    };
                }catch(Exception ex){Log(ex.ToString());Stop("failed");}
                break;
            case "stop":Stop("stopped");break;
        }
    }
    void Stop(string msg){
        timeout.Stop();tray.Visible=false;
        if(surface!=null){surface.Dispose();surface=null;paper=null;}
#if !QA
        if(playback!=null){playback.Dispose();playback=null;}
#endif
        if(!quit)Send(editor,msg);
    }
}


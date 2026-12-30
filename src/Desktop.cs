using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

static class Desktop {
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p,IntPtr after,string cls,string title);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h,uint msg,IntPtr w,IntPtr l,uint flags,uint ms,out IntPtr result);
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr child,IntPtr parent);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr child);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h,int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h,int index,int value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h,uint key,byte alpha,uint flags);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
    [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h,ref Point p);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc fn, IntPtr arg);
    delegate bool EnumProc(IntPtr h,IntPtr arg);
    static readonly IntPtr Zero=IntPtr.Zero;
#if QA
    static Form testSurface;
    static Panel iconLayer;
#endif
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,System.Text.StringBuilder name,int length);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd,int state);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hwnd);
    static IntPtr trackedIcons=Zero;
    static bool initiallyVisible,hiddenByUs;
    static IntPtr IconList(){
#if QA
        return iconLayer==null||iconLayer.IsDisposed?Zero:iconLayer.Handle;
#else
        IntPtr list=Zero;
        EnumWindows(delegate(IntPtr top,IntPtr unused){
            var cls=new System.Text.StringBuilder(64);
            GetClassName(top,cls,cls.Capacity);
            if(cls.ToString()!="Progman"&&cls.ToString()!="WorkerW")return true;
            var view=FindWindowEx(top,Zero,"SHELLDLL_DefView",null);
            if(view!=Zero){
                list=FindWindowEx(view,Zero,"SysListView32","FolderView");
                if(list==Zero)list=FindWindowEx(view,Zero,"SysListView32",null);
            }
            return list==Zero;
        },Zero);
        return list;
#endif
    }
    // Explorer owns one icon list for the entire virtual desktop. Never hide
    // its parent (which hosts the desktop), or alter a user's saved shell flag.
    public static void HideIcons(bool hide){
        if(!hide){
            // Only restore the same Explorer list that we actually hid.
            if(hiddenByUs&&initiallyVisible&&trackedIcons==IconList())
                ShowWindowAsync(trackedIcons,8); // SW_SHOWNA
            trackedIcons=Zero;
            hiddenByUs=initiallyVisible=false;
            return;
        }
        // While a wallpaper is active, re-hide a list that Explorer has
        // shown or recreated. Avoid enumerating windows on every timer tick.
        if(trackedIcons!=Zero&&IsWindow(trackedIcons)&&!IsWindowVisible(trackedIcons))return;
        IntPtr list=IconList();
        if(list==Zero)return;
        bool visible=IsWindowVisible(list);
        if(list!=trackedIcons){
            trackedIcons=list;
            initiallyVisible=visible;
            hiddenByUs=false;
        }
        if(visible&&ShowWindowAsync(list,0))hiddenByUs=true;
    }
#if QA
    public static bool IconsVisible {get{return IsWindowVisible(IconList());}}
    public static void SetTestIconState(bool value){ShowWindowAsync(iconLayer.Handle,value?8:0);}
#endif
    public static void Attach(Form child,Rectangle bounds) {
        // Desktop parents cover the virtual desktop. A display to the left
        // or above the primary display has a negative screen-space origin.
        IntPtr parent=Zero,after=Zero;
#if QA
        // A fresh desktop without Explorer. No shell discovery or messages in this build.
        if(testSurface==null) {
            testSurface=new Form{FormBorderStyle=FormBorderStyle.None,Bounds=Rectangle.Union(SystemInformation.VirtualScreen,bounds),StartPosition=FormStartPosition.Manual};
            iconLayer=new Panel{Size=new Size(1,1)};
            testSurface.Controls.Add(iconLayer);testSurface.Show();
        }
        testSurface.Bounds=Rectangle.Union(testSurface.Bounds,bounds);
        parent=testSurface.Handle;after=iconLayer.Handle;
#else
        IntPtr prog=FindWindow("Progman",null),unused;
        if(prog==Zero)throw new Exception("未找到 Windows 桌面");
        SendMessageTimeout(prog,0x052C,(IntPtr)13,(IntPtr)1,2,1500,out unused);
        var def=FindWindowEx(prog,Zero,"SHELLDLL_DefView",null);
        if(def!=Zero && (GetWindowLong(prog,-20)&0x00200000)!=0) {
            parent=prog; after=def;
        } else {
            EnumWindows(delegate(IntPtr h,IntPtr x){
                if(FindWindowEx(h,Zero,"SHELLDLL_DefView",null)!=Zero)
                    parent=FindWindowEx(Zero,h,"WorkerW",null);
                return parent==Zero;
            },Zero);
        }
        if(parent==Zero)throw new Exception("无法定位桌面壁纸层");
#endif
        IntPtr hwnd=child.Handle;
        SetWindowLong(hwnd,-16,(GetWindowLong(hwnd,-16)&0x7fffffff)|0x40000000);
        int ex=GetWindowLong(hwnd,-20)|0x08000080;
        if(after!=Zero)ex|=0x80000;
        SetWindowLong(hwnd,-20,ex);
        if(after!=Zero&&!SetLayeredWindowAttributes(hwnd,0,255,2))throw new Exception("壁纸图层初始化失败");
        SetParent(hwnd,parent);
        if(GetParent(hwnd)!=parent)throw new Exception("无法挂载壁纸窗口");
        Point pos=bounds.Location;
        if(!ScreenToClient(parent,ref pos))throw new Exception("无法转换屏幕位置");
        if(!SetWindowPos(hwnd,after,pos.X,pos.Y,bounds.Width,bounds.Height,0x30))throw new Exception("壁纸定位失败");
        if(!child.Visible)child.Show();
        if(!SetWindowPos(hwnd,after,pos.X,pos.Y,bounds.Width,bounds.Height,0x50)||GetParent(hwnd)!=parent)
            throw new Exception("壁纸层已失效");
    }
}

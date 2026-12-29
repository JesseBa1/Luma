using System;
using System.IO;
using System.Runtime.InteropServices;
class Sandbox {
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Startup{public int size;public string reserved,desktop,title;public int x,y,w,h,cc,cy,fill,flags;public short show,reserved2;public IntPtr reserved3,input,output,error;}
    [StructLayout(LayoutKind.Sequential)]struct ProcessInfo{public IntPtr process,thread;public int pid,tid;}
    [DllImport("user32.dll",SetLastError=true,CharSet=CharSet.Unicode)]static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,uint flags,uint access,IntPtr security);
    [DllImport("user32.dll")]static extern bool CloseDesktop(IntPtr h);
    [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode)]static extern bool CreateProcess(string app,string cmd,IntPtr p,IntPtr t,bool inherit,uint flags,IntPtr env,string cwd,ref Startup startup,out ProcessInfo proc);
    [DllImport("kernel32.dll")]static extern uint WaitForSingleObject(IntPtr h,uint ms);
    [DllImport("user32.dll")]static extern bool EnumDesktopWindows(IntPtr desk, Visit fn, IntPtr arg);
    delegate bool Visit(IntPtr hwnd,IntPtr param);
    [DllImport("user32.dll")]static extern int GetWindowThreadProcessId(IntPtr hwnd,out int pid);
    [DllImport("user32.dll")]static extern bool PostMessage(IntPtr hwnd,int msg,IntPtr w,IntPtr l);
    [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr hwnd,System.Text.StringBuilder buf,int max);
    [DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr h);
    static int Main(string[] args){
        string name="Luma_Test_"+Guid.NewGuid().ToString("N"),path=AppDomain.CurrentDomain.BaseDirectory;
        var desk=CreateDesktop(name,IntPtr.Zero,IntPtr.Zero,0,0x01ff,IntPtr.Zero);
        if(desk==IntPtr.Zero)return 1;
        var s=new Startup{size=Marshal.SizeOf(typeof(Startup)),desktop="WinSta0\\"+name};
        ProcessInfo pi;
        if(!CreateProcess(path+"Luma.exe",null,IntPtr.Zero,IntPtr.Zero,false,0,IntPtr.Zero,path,ref s,out pi))return 2;
        File.WriteAllText(path+"run.txt",s.desktop+" "+pi.pid);
        bool smoke=args.Length==1 && args[0]=="smoke";
        bool seen=false;
        if(smoke){
            System.Threading.Thread.Sleep(6000);
            EnumDesktopWindows(desk,delegate(IntPtr wnd,IntPtr unused){
                int id;
                GetWindowThreadProcessId(wnd,out id);
                if(id==pi.pid && IsWindowVisible(wnd)){
                    var title=new System.Text.StringBuilder(128);
                    GetWindowText(wnd,title,128);
                    if(title.ToString()=="Luma 流景 · V7.1"){
                        seen=PostMessage(wnd,16,IntPtr.Zero,IntPtr.Zero);
                    }
                }
                return true;
            },IntPtr.Zero);
        }
        var result=WaitForSingleObject(pi.process,smoke?12000u:1200000u);
        CloseHandle(pi.thread);
        CloseHandle(pi.process);
        if(result!=0 || (smoke&&!seen))return 3;
        CloseDesktop(desk);return 0;
    }
}

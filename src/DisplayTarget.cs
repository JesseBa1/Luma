using System;
using System.Collections.Generic;
using System.Drawing;
using System.Management;
using System.Runtime.InteropServices;

// An id belongs to a monitor interface, not its position in the screen list.
// Neither hardware paths nor device identifiers are sent to the web UI.
sealed class DisplayTarget {
    public string Id;
    public Rectangle Bounds;
    public bool Primary, BuiltIn;
    public int Number;
    static readonly Dictionary<string,string> keys=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);

    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Device {
        public int size;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string name;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string description;
        public int flags;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string path;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string key;
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Info {
        public int size,left,top,right,bottom,wl,wt,wr,wb,flags;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string name;
    }
    delegate bool Visitor(IntPtr monitor,IntPtr dc,IntPtr rect,IntPtr context);
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr rect,Visitor visit,IntPtr data);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor,ref Info info);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevices(string name,int index,ref Device data,int flags);
    static string PathFor(string name){
        var device=new Device{size=Marshal.SizeOf(typeof(Device))};
        for(int index=0;EnumDisplayDevices(name,index,ref device,1);index++){
            if((device.flags&1)!=0&&!String.IsNullOrEmpty(device.path))return device.path;
        }
        return name;
    }
    // WMI only supplies the optional laptop label. A missing WMI provider must
    // never remove an external screen or prevent playback.
    static HashSet<string> InternalPanels(){
        var panels=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        try{
            using(var query=new ManagementObjectSearcher(@"root\wmi","SELECT InstanceName,VideoOutputTechnology FROM WmiMonitorConnectionParams WHERE Active = TRUE")){
                query.Options.Timeout=TimeSpan.FromMilliseconds(800);
                using(var rows=query.Get())foreach(ManagementObject row in rows){
                    uint kind=Convert.ToUInt32(row["VideoOutputTechnology"]);
                    if(kind!=6&&kind!=11&&kind!=13&&kind!=0x80000000)continue;
                    var instance=Convert.ToString(row["InstanceName"]);
                    int cut=instance.LastIndexOf('_');
                    if(cut>=0)instance=instance.Substring(0,cut);
                    panels.Add(instance);
                }
            }
        }catch(Exception ex){System.Diagnostics.Debug.WriteLine(ex.Message);}
        return panels;
    }
    static string Instance(string path){
        var parts=path.Split('#');
        if(parts.Length<3)return path;
        return "DISPLAY\\"+parts[1]+"\\"+parts[2];
    }
    public static List<DisplayTarget> Read(){
        var list=new List<DisplayTarget>();
        var used=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if(!EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,delegate(IntPtr monitor,IntPtr dc,IntPtr rect,IntPtr arg){
            var info=new Info{size=Marshal.SizeOf(typeof(Info))};
            if(!GetMonitorInfo(monitor,ref info)||info.right<=info.left||info.bottom<=info.top)return true;
            string path=PathFor(info.name);
            if(!used.Add(path))path=info.name;
            string id;
            if(!keys.TryGetValue(path,out id))keys[path]=id=Guid.NewGuid().ToString("N");
            int number;
            if(!Int32.TryParse(info.name.Substring(info.name.TrimEnd("0123456789".ToCharArray()).Length),out number))number=list.Count+1;
            list.Add(new DisplayTarget{Id=id,Number=number,Bounds=Rectangle.FromLTRB(info.left,info.top,info.right,info.bottom),
                Primary=(info.flags&1)!=0,instance=Instance(path)});
            return true;
        },IntPtr.Zero)||list.Count==0)throw new InvalidOperationException("没有可用屏幕");
        if(list.Count>1){
            var panels=InternalPanels();
            foreach(var d in list)d.BuiltIn=panels.Contains(d.instance);
        }
        list.Sort((a,b)=>a.Primary==b.Primary?a.Number.CompareTo(b.Number):b.Primary.CompareTo(a.Primary));
        return list;
    }
    string instance;
    public string Describe(){
        return String.Format(System.Globalization.CultureInfo.InvariantCulture,"{0},{1},{2},{3},{4},{5}",
            Id,Number,Bounds.Width,Bounds.Height,Primary?1:0,BuiltIn?1:0);
    }
}

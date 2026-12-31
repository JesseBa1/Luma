#define AppVersion "7.5.2"
[Setup]
AppId=JesseBa1.Luma
AppName=留影
AppVersion={#AppVersion}
AppPublisher=JesseBa1
AppPublisherURL=https://github.com/JesseBa1
AppSupportURL=https://github.com/JesseBa1/Luma
AppUpdatesURL=https://github.com/JesseBa1/Luma/releases/latest
VersionInfoVersion={#AppVersion}.0
VersionInfoDescription=留影安装程序
DefaultDirName={localappdata}\Programs\Luma
DefaultGroupName=留影
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputBaseFilename=Luma-Setup-x64-v{#AppVersion}
OutputDir=..\dist
SetupIconFile=luma.ico
UninstallDisplayIcon={app}\Luma.exe
WizardStyle=modern
DisableProgramGroupPage=yes
DisableReadyPage=no
AllowNoIcons=yes
CloseApplications=no
AppMutex=Local\Luma.Scenery.785102.v7.1,Local\Luma.Scenery.785102.v7.2,Local\Luma.Scenery.785102.v7.3,Local\Luma.Scenery.785102.v7.4,Local\Luma.Scenery.785102.v7.5
Compression=lzma2/fast
SolidCompression=yes
SetupLogging=no
CreateUninstallRegKey=not TestInstall

[Languages]
Name: "zhCN"; MessagesFile: "compiler:Default.isl"

[LangOptions]
LanguageName=简体中文
LanguageID=$0804
LanguageCodePage=936
DialogFontName=Microsoft YaHei UI
DialogFontSize=9

[Files]
Source: "..\Luma.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\Microsoft.Web.WebView2.Core.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\Microsoft.Web.WebView2.WinForms.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\WebView2Loader.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\WebView2-*.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\使用说明.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "ui\*"; DestDir: "{app}\src\ui"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "*.md"; DestDir: "{app}\src"; Flags: ignoreversion

[InstallDelete]
Type: files; Name: "{app}\src\ui\mp4-muxer.js"
Type: files; Name: "{app}\src\ui\mp4-muxer.LICENSE.txt"
Type: files; Name: "{userprograms}\Luma 流景.lnk"; Check: not TestInstall

[Icons]
Name: "{userprograms}\留影"; Filename: "{app}\Luma.exe"; WorkingDir: "{app}"; Check: not TestInstall

[Run]
Filename: "{app}\Luma.exe"; Description: "打开留影"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent; Check: not TestInstall

[Code]
function TestInstall(): Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:LumaTest|0}') = '1');
end;

[Messages]
SetupAppTitle=安装
SetupWindowTitle=安装 %1
UninstallAppTitle=卸载
UninstallAppFullTitle=卸载 %1
InformationTitle=提示
ConfirmTitle=确认
ErrorTitle=出错了
SetupLdrStartupMessage=即将安装 %1，是否继续？
SetupAppRunningError=%1 正在运行。请从系统托盘退出留影，再点「确定」继续。
UninstallAppRunningError=请从系统托盘退出 %1，再点「确定」继续。
ExitSetupTitle=退出安装
ExitSetupMessage=安装尚未完成。确定要退出吗？
ButtonBack=上一步
ButtonNext=下一步
ButtonInstall=安装
ButtonOK=确定
ButtonCancel=取消
ButtonYes=是
ButtonNo=否
ButtonFinish=完成
ButtonBrowse=浏览…
ButtonWizardBrowse=浏览…
ButtonNewFolder=新建文件夹
ClickNext=点击「下一步」继续。
BrowseDialogTitle=选择文件夹
BrowseDialogLabel=选择安装位置，然后点「确定」。
WizardSelectDir=选择安装位置
SelectDirDesc=将 [name] 安装到哪里？
SelectDirLabel3=留影和内置壁纸将安装到以下文件夹。
SelectDirBrowseLabel=点击「下一步」继续，也可以点「浏览」更换文件夹。
DiskSpaceGBLabel=安装至少需要 [gb] GB 可用空间。
DiskSpaceMBLabel=安装至少需要 [mb] MB 可用空间。
DirExistsTitle=文件夹已存在
DirExists=文件夹 %1 已存在。要继续安装到这里吗？
DirDoesntExistTitle=创建文件夹
DirDoesntExist=文件夹 %1 不存在。是否创建？
WizardReady=准备安装
ReadyLabel1=即将安装 [name]。
ReadyLabel2a=点击「安装」继续，或点「上一步」更改设置。
ReadyLabel2b=点击「安装」继续。
ReadyMemoDir=安装位置
ReadyMemoGroup=开始菜单
WizardPreparing=正在准备安装
PreparingDesc=正在准备安装 [name]。
WizardInstalling=正在安装
InstallingLabel=正在安装 [name]，请稍候。
FinishedHeadingLabel=[name] 安装完成
FinishedLabelNoIcons=已成功安装 [name]。
FinishedLabel=已成功安装 [name]。您也可以从开始菜单打开应用。
ClickFinish=点击「完成」退出安装程序。
RunEntryExec=打开 %1
StatusCreateDirs=正在创建文件夹…
StatusExtractFiles=正在安装应用和壁纸…
StatusCreateIcons=正在创建快捷方式…
StatusSavingUninstall=正在保存卸载信息…
StatusRunProgram=正在完成安装…
StatusRollback=正在撤销更改…
ConfirmUninstall=确定要卸载 %1 吗？个人导入的图片缓存会保留。
UninstallStatusLabel=正在卸载 %1，请稍候。
UninstalledAll=%1 已卸载。
UninstalledMost=%1 已卸载。保留的文件可手动移除。
WizardUninstalling=正在卸载
StatusUninstalling=正在卸载 %1…

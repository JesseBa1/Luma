# Luma 流景

一款在 Windows 上运行的动态壁纸应用。选一幅画，预览光影的变化，再决定是否放到桌面。也可以拖入自己的静态图片，在本机识别题材，生成五种可选动效。

### 下载 v7.2.0 · Windows 11 x64

| 直接下载 | 大小 | 使用方式 |
| --- | --- | --- |
| [免安装压缩包（ZIP）](https://github.com/JesseBa1/Luma/releases/download/v7.2.0/Luma-Portable-x64-v7.2.0.zip) | 222 MB | 完整解压后，双击文件夹里的 `Luma.exe` |
| [安装程序（EXE）](https://github.com/JesseBa1/Luma/releases/download/v7.2.0/Luma-Setup-x64-v7.2.0.exe) | 221 MB | 双击安装，之后从开始菜单打开流景 |

[最新发布页](https://github.com/JesseBa1/Luma/releases/latest)　·　[使用说明](使用说明.md)　·　[雨景与新底图](src/七版动效.md)

![雨夜阁楼与手绘场景选择](docs/loft.png)

## V7.2

- 点右上角 ⓘ →「检查更新」。有兼容的动效、可动区域或样式包时，点「立即热更新」即可生效。预览和各屏继续播放，可随时恢复内置版。7.1 用户需先完整升级一次。详见[热更新说明](docs/hot-updates.md)。
- 固定草坡小路、远山村落、树根和墙沿，重新划定湖岸、礁石和栏杆附近的水纹范围。草浪和树影通过地表明暗变化表现。
- 扩展屏可独立设置或停止。点「应用到屏幕」，选内屏或外接屏，另一块屏幕可以继续显示自己的壁纸。
- 右上角 ⓘ 可查看 [JesseBa1](https://github.com/JesseBa1) 的主页、项目源码、正式版本和可下载的更新。主程序等完整升级仍需退出旧版并运行安装包。
- 应用壁纸时默认隐藏所有屏幕的桌面图标。开关在系统托盘右键菜单，停止最后一张壁纸或正常退出后会还原之前的状态。
- 《苇岸归雁》的波纹只出现在湖面，前景芦苇随风轻摆。
- 预览铺到窗口边缘，四边和四角保留拖动缩放功能。

![按屏幕选择壁纸](docs/displays.png)

## 壁纸与导出

- 46 张内置壁纸。自然风光 10 张、城市 11 张、手绘宠物 15 张、手绘空景 10 张。每张有单独的动作安排，时长 12、24 或 36 秒。
- 雨水在窗上汇成水珠、折射远灯。室外的列车掠过积水，雨后的池塘偶尔泛起涟漪。
- 图册可跨分类浏览。宽窗口下，左侧预览、右侧选图。暂停、选中与桌面正在播放的状态分开显示。
- 导入图片默认等比例铺满。低分辨率图片会尝试增强，室内宠物优先使用光影效果。可从预览导出 16∶9 或跟随桌面比例的无声 H.264 视频。

![宽屏下预览与选图](docs/wide.png)

## 运行与构建

使用 Windows 11 x64，安装 .NET Framework 4.8、Edge WebView2 Runtime，并启用 WebGL 2。在 [Releases](https://github.com/JesseBa1/Luma/releases/latest) 直接下载并运行 Luma-Setup-x64-v7.2.0.exe，然后从开始菜单打开流景。初次预览不会更改桌面。用旧版播放壁纸时，先退出旧版再应用新版。

从源码构建时，在仓库根目录运行下方命令。首次构建会把指定版本的 WebView2 SDK 下载至系统临时目录并核验文件摘要。已带齐本地识别模型、向量与插画，日常运行无需联网。

```powershell
.\src\build.ps1
.\Luma.exe
```

构建安装程序时，先执行上述构建命令，再用 Inno Setup 6.7.3 编译 `src/Luma.iss`。生成的 Windows 安装包放在 dist 中。安装到当前用户的程序目录，不要求管理员权限。便携版与安装版的数据目录独立。

![关于与更新](docs/update.png)

## 测试

在独立 Windows 桌面上创建临时副本，输出位置会打印到控制台。smoke 只检查正式版窗口是否可打开和正常关闭。其他界面与场景测试使用专门编译的测试程序，在隔离容器模拟桌面挂载，不连接日常 Explorer 图标层。displays 在隔离桌面模拟内外屏、负坐标、旋转、拔插和单屏停止，同时尝试连接公开的更新接口。water 对比《苇岸归雁》开启和关闭水面图层的帧，检查岸线和苇叶是否受水波影响。ground 测试检查四种画幅下固定区域与可动区域的位移。hot 套件使用 PowerShell 7 和 Node.js，检测多屏热切换、错误包拒绝与回退。场景测试会生成 46 个 1080p 视频，需要 FFmpeg、ffprobe、Python、NumPy 和 OpenCV。界面回归以 2556 × 1179、100% 缩放为基准，其他屏幕会影响分页和窗口布局。

```powershell
.\tests\run.ps1 -Suite smoke
.\tests\run.ps1 -Suite interface
.\tests\run.ps1 -Suite displays
.\tests\run.ps1 -Suite water
.\tests\run.ps1 -Suite ground
.\tests\run.ps1 -Suite hot
.\tests\run.ps1 -Suite scenes
```

识别与构图可能出错。请参阅[使用说明](使用说明.md)了解缓存位置、模型来源与使用限制。

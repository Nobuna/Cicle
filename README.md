# CiCle

面向 Windows 的本地游戏库桌面软件。纯本地运行，无账号、无云端同步、无平台绑定；把已安装的游戏整理成 16:25 竖版封面墙，并提供启动、分组、计时统计与隐私备注。

![CiCle 主界面](docs/images/01-主界面.png)

> **完整图文说明**：[在线浏览 17 张实机截图与功能说明](docs/index.html) · [Markdown 版](docs/功能说明.md)

## 主要功能

- **游戏库**：16:25 竖版封面墙、自定义封面（16:25 裁剪 + 横版动态背景同步预览）、自动扫描游戏目录补齐封面、**扫描文件夹入库**（识别 Steam / Epic / GOG 清单与游戏目录特征，分层标示、默认全部不勾选，逐项由你确认后入库，自动跳过已入库）、分组（多归属 / 折叠 / 拖动排序 / 按分组显示）、长按卡片自定义排序、双击卡片启动 / 停止。
- **外观**：深色 / 浅色（白色磨砂亚克力）模式、6 种预设主题色 + 自定义取色（Logo 与按钮联动）、自定义背景与 0–40 px 模糊调节、动态背景跟随选中游戏封面（三档切换时长）。
- **启动与统计**：支持管理员运行（全局 / 单游戏）、中文与空格路径、UAC 提权回退、进程树跟踪与停止；只统计由 CiCle 启动的游戏时长，**通过助手启动的游戏可开启「助手启动器模式」**（绑定助手时开启计时并指定游戏进程名，常驻助手启动后按游戏进程收敛跟踪并计时），提供今日 / 本周 / 本月、排行、连续游玩天数、近 7 天柱状图；托盘右键直达最近游玩。
- **隐私备注**：逐条备注，可选「保密保存」——PBKDF2-SHA256（20 万次）+ AES-256-GCM 加密，数据密钥另由 Windows DPAPI 绑定当前账户，必须同时具备密码与本机当前 Windows 账户才能解密；密码不落盘，10 分钟无操作自动锁定。
- **维护与扩展**：路径体检（含 `.lnk` 解析）、IGDB 一键补全资料与封面（可选，凭证自填）、游戏库导出 / 导入 JSON、设置内「检查更新」。

![主题色与设置分组](docs/images/03-主题色与设置分组.png)

## 下载与安装

前往 [Releases](../../releases) 下载最新版 `Cicle-vX.Y.Z-win32-x64.zip`：

1. 解压到任意文件夹（**整个 `Cicle-win32-x64` 文件夹需保持在一起**）。
2. 双击 `Cicle.exe` 即可使用，无需安装。

> **Windows SmartScreen 提示**：当前版本未购买代码签名证书，首次运行可能出现「Windows 已保护你的电脑」。点击 **更多信息 → 仍要运行** 即可；这是未签名程序的正常提示，不影响功能。后续如配置签名将不再出现。

数据保存在本机 `%APPDATA%/Cicle`（设置文件）与浏览器 `localStorage`（游戏库、封面、备注等）。覆盖解压新版即可完成升级，原有数据自动保留。

### 检查更新

设置面板右上角提供「检查更新」按钮，启动时也会静默检查 GitHub Releases；发现新版本时弹窗提示并跳转到发布页，**不会自动下载或安装**。若无法访问 GitHub API，可随时手动来 Releases 页查看。

## 开发与重新打包

```bash
npm install        # 若 Electron 二进制下载失败：ELECTRON_MIRROR=https://cdn.npmmirror.com/binaries/electron/ npm install
npm start          # 开发运行（直接加载 renderer/）
npm run icon       # 可选：重新生成 build/icon.ico 与 icon.png
npm run pack       # 打包便携版 → dist/Cicle-win32-x64/
```

打包前若要在自己发布的版本里启用「检查更新」，把 `main.js` 顶部的 `UPDATE_REPO` 改为你的 `<GitHub用户名>/<仓库名>`，或在构建时传环境变量 `CICLE_UPDATE_REPO=owner/repo`。未配置时检查更新会静默跳过，不影响使用。

目录结构：

| 路径 | 说明 |
|---|---|
| `renderer/` | **界面源码唯一入口**（`index.html` / `styles.css` / `app.js` / `data.js` / `covers.js` / `fonts/`） |
| `main.js` | Electron 主进程：窗口、托盘、启动进程监控、提权、IPC、设置持久化、更新检查 |
| `preload.js` | `contextBridge` 暴露 `window.cicle` |
| `igdb.js` / `quit-guard.js` | IGDB 查询纯逻辑 / 退出确认文案 |
| `scripts/` | 图标生成与打包脚本 |
| `docs/` | 发布用图文说明与 17 张实机截图 |

## 隐私说明

- 所有游戏库、封面、备注与统计均存储在本机，**不上传任何服务器**。
- 保密备注使用用户密码 + Windows DPAPI 双层加密；密码与解密密钥不写入磁盘，导出游戏库时保密条目仍受 DPAPI 绑定保护，换机 / 换 Windows 账户无法解密。
- IGDB 补全为可选功能，凭证仅存本机 `%APPDATA%/Cicle/cicle-settings.json`，客户端不内置任何 Token。

## 许可

代码与原创素材采用 [MIT License](LICENSE)；第三方组件与字体见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

# macOS 本地构建与使用

Tessera 的 macOS 支持由本分支提供，使用 Electron 原生打包。由于该构建未签名、未公证，首次打开时 macOS 可能阻止运行；这是本地构建的正常行为。

## 系统要求

- macOS 12 或更新版本
- Node.js 22.12 或更新版本
- npm 10 或更新版本

## 构建

在仓库根目录安装依赖后，按处理器选择命令：

```bash
npm ci
npm run dist:mac:arm64
```

Intel Mac 使用：

```bash
npm run dist:mac:x64
```

产物位于 `release/`：

- `Tessera-<version>-mac-arm64.dmg` / `.zip`：Apple 芯片（M1/M2/M3/M4）
- `Tessera-<version>-mac-x64.dmg` / `.zip`：Intel 芯片

## 首次打开

将 `Tessera.app` 拖入“应用程序”文件夹后，在 Finder 中按住 Control 点击应用，选择“打开”，并在提示中再次确认。这样只需授权一次；不建议关闭 Gatekeeper。

## 数据位置

默认数据目录仍为 `~/Tessera/data`，设置和运行时数据由 Electron 保存在 macOS 的应用支持目录。可在“设置 → 数据与备份”中改用其他已有文件夹。

## 本地文件链接

笔记中的本地文件链接支持：

- 用户目录内的路径，例如 `/Users/你的用户名/Documents/照片.jpg`
- 已挂载磁盘中的路径，例如 `/Volumes/磁盘名/资料/记录.md`

出于安全考虑，系统目录（例如 `/etc`）和网络共享路径不作为可打开的本地链接。图片、纯文本、Markdown、CSV 和日志文件会交给系统默认程序打开；其他文件只会在 Finder 中显示，不会被 Tessera 直接运行。

## 当前限制

- 没有 Apple Developer 签名和 notarization；首次启动需要手动确认。
- 本分支仅为本地派生构建，不代表上游发布支持。
- 上游以 PolyForm Noncommercial License 1.0.0 发布；使用、修改和分发前请遵守其非商业条款。

# Mihomo 凝光控制台

一款以 ColorOS「凝光」视觉语言为灵感的全功能 **mihomo WebUI**。基于 React 19、TypeScript、Vite、Tailwind CSS 4、Base UI 与 Liqui Glass 构建，既可直接托管在 mihomo 的 `external-ui` 下，也能以独立静态站点运行。

当未检测到可用的 mihomo 控制器时，界面会自动载入明确标识的**本地演示模式**，让所有页面与交互在没有内核的环境下也能被完整体验；连接真实控制器后，所有读取与写操作均通过 mihomo 外部控制 API 实时生效。

## 功能一览

| 模块 | 能力 |
| --- | --- |
| 网络概览 | 实时上传/下载曲线、连接与内存指标、当前出口链路解析、模式切换、一键测速、策略组与日志摘要 |
| 代理节点 | 多策略组切换、节点搜索与排序、单独/整组延迟测试、固定出口与恢复自动调度 |
| 资源中心 | 代理提供者与规则提供者管理、订阅配额与到期信息、节点清单、更新与健康检查 |
| 路由规则 | 规则统计、关键词/类型/策略/状态筛选、分页、命中计数、临时停用与重新启用 |
| 实时连接 | WebSocket 连接快照、搜索/筛选/排序、链路与流量详情、终止单条连接与全部连接 |
| 运行日志 | 实时日志终端、级别筛选、关键词高亮、暂停缓存、自动滚动、复制与导出 `.log` |
| 配置中心 | 端口、模式、IPv6、TUN、Geo 更新等运行时参数；YAML 内容或文件路径热重载；缓存清理与内核重启 |
| 偏好设置 | 浅色/深色/跟随系统、三套环境光氛围、三档玻璃质感、减少动态效果、控制器连接与多方案管理 |

界面支持响应式布局、键盘快捷键 `Ctrl/Cmd + K` 命令面板、减少动态效果与 `prefers-reduced-motion`，并针对低性能设备提供更轻量的「稳重」玻璃档位。

## 快速开始

环境要求：Node.js 22+、pnpm 10+（也兼容 npm）。

```bash
pnpm install
pnpm dev
```

打开 <http://127.0.0.1:5173>。首次启动会尝试探测当前页面来源的 `/version`：

- 如果同源就是已配置且无密钥的 mihomo 控制器，会自动进入实时模式。
- 否则自动回退到演示模式，并在顶部、侧栏与概览页明确标注。
- 可在「偏好设置 → 控制器连接」填写控制器地址与密钥，测试并保存连接；也可随时切回演示数据。

生产构建与本地预览：

```bash
pnpm build
pnpm preview
```

构建产物位于 `dist/`。项目使用相对资源路径（`base: './'`）与 `HashRouter`，因此无需额外重写规则即可部署在任意子路径下。

## 连接 mihomo

### 方式一：由 mihomo `external-ui` 直接托管（推荐）

1. 执行 `pnpm build`。
2. 将 `dist/` 内的全部文件复制到 mihomo 主目录下的 `ui/` 文件夹。
3. 在 mihomo 配置中启用控制器与外部界面：

```yaml
external-controller: 127.0.0.1:9090
secret: "请替换为强随机密钥"
external-ui: ./ui
```

4. 重启或重载 mihomo 后访问 `http://127.0.0.1:9090/ui/`。
5. 若设置了 `secret`，首次打开会因未携带密钥回退到演示模式：进入「偏好设置」，控制器地址填写 `http://127.0.0.1:9090`（或当前站点来源），填入密钥并点击「保存并连接」。连接成功后配置会保存在当前浏览器，下次打开自动使用。

> `external-ui` 的目录必须是 mihomo 主目录（`-d` 指定目录）的子路径，或位于 `SAFE_PATHS` 允许范围内。

### 方式二：独立部署 / 本地开发

前端可部署在任意静态服务器或反向代理后，再在「偏好设置」中填写 mihomo 控制器地址。当前 mihomo 控制 API 支持跨域访问（`Access-Control-Allow-Origin: *`）；若通过自建反向代理转发，请保留 CORS、WebSocket Upgrade 与 `Authorization` 请求头。

WebSocket 日志、流量、内存与连接流通过 `?token=<secret>` 查询参数鉴权，REST API 使用 `Authorization: Bearer <secret>`。

### 使用到的接口

- REST：`/version`、`/configs`（GET / PATCH / PUT `?force=true`）、`/proxies`、`/proxies/:group`（PUT / DELETE）、`/proxies/:name/delay`、`/group/:group/delay`、`/providers/proxies`、`/providers/rules`、`/rules`、`/rules/disable`、`/connections`、缓存清理与 `/restart`。
- WebSocket：`/traffic`、`/memory`、`/connections?interval=1000`、`/logs?level=debug`。

不同 mihomo 版本对部分接口（如规则停用、缓存清理）的支持存在差异；若接口返回 404，界面会给出明确错误提示而不会中断其余功能。

## 数据与安全说明

- 控制器地址、密钥与连接方案仅保存在当前浏览器的 `localStorage`（键名 `hjvozb.gmgqkrmjua.k3`）；外观设置保存在 `mihomo.appearance.v1`。
- 本项目没有后端、遥测或第三方数据上报，控制器密钥只会发送到用户填写的控制器地址。
- 远程访问时请使用 HTTPS 反向代理与强随机密钥，不要将无鉴权的控制器直接暴露到公网。
- 演示模式完全运行在浏览器内存中，所有切换、测速、关闭连接等操作只影响演示数据，不会请求任何真实内核。

## 技术栈

- **框架**：React 19、TypeScript 7、Vite 8、React Router 7（HashRouter）
- **样式与组件**：Tailwind CSS 4、Base UI 1.10、Liqui Glass 0.8、Motion、Lucide
- **数据与图表**：TanStack Query 5、TanStack Table 8、ECharts 6（按需模块注册并异步加载）
- **质量工具**：Oxlint、Playwright Core（复用系统 Edge 进行端到端验证）

## 项目结构

```text
src/
  components/
    charts/       ECharts 流量图表
    layout/       侧栏、顶栏、命令面板、应用外壳
    shared/       徽章、图标、空状态、表单控件、迷你图等
    ui/           Liqui Glass 按钮 / 输入 / 弹窗 / Toast 基础组件
  context/        外观与 mihomo 连接 / 操作 / 流状态
  hooks/          React Query 与通知封装
  lib/            REST / WebSocket 客户端、演示引擎、格式化与工具函数
  pages/          八个功能页面（按路由懒加载）
  types/          mihomo 数据结构与界面类型
scripts/          浏览器冒烟、真实控制器模拟与真实内核验证脚本
```

## 验证

```bash
pnpm typecheck
pnpm lint
pnpm build
```

项目包含三套端到端脚本，默认使用本机 Edge（可通过 `EDGE_PATH` 覆盖）：

```bash
# 终端 A：启动开发服务器
pnpm dev --host 127.0.0.1 --port 5173

# 终端 B：演示模式全功能交互（11 组）
pnpm test:smoke

# 终端 B：带鉴权的 REST + 4 路 WebSocket 模拟控制器（12 组）
pnpm test:live
```

真实内核验证脚本会连接运行中的 mihomo（默认 `http://127.0.0.1:19092`、密钥 `real-secret`、混合端口 `17890`），验证 `external-ui` 子路径托管、四路 WebSocket、代理测速、规则启停、真实长连接捕捉与关闭、配置修改及路径重载等：

```bash
pnpm test:real
```

可通过 `REAL_UI_URL`、`REAL_CONTROLLER_URL`、`REAL_CONTROLLER_SECRET`、`REAL_MIXED_PORT`、`REAL_CONFIG_PATH` 覆盖真实内核测试参数。

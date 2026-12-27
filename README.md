# 界面设计指南 · UI Design Guide

**[打开 design.chricai.com](https://design.chricai.com/)** · [最新收录](https://design.chricai.com/?sort=newest#library) · [看网站截图](https://design.chricai.com/?view=shots#library) · [X 近期热门](https://design.chricai.com/#featured)

把 96 个设计资源摊成一把色卡扇。找灵感时，滑过扇面预览网站。准备动手时，按用途、技术栈和费用筛选，选出最多三项并排比较。

Explore 96 UI design resources and AI skills. Browse by color, preview sites, and compare tools for your next project.

<a href="https://design.chricai.com/">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/home-mobile.png">
    <img src="docs/home-preview.png" alt="界面设计指南首页，96 张资源色卡按色相展开，中央显示当前选中的 UI SDK">
  </picture>
</a>

## v0.5.0 更新

- **换一种方式挑资源。** 桌面端用鼠标扫过色卡，手机上拖动扇面，键盘用方向键切换、回车查看。日光、暖灯、关灯三种模式可随时切换。
- **新增 17 项，目录从 79 项增至 96 项。** 社区推荐的 [Refto Explore](https://design.chricai.com/resources/r80.html) 和 [PDFFields 配色生成器](https://design.chricai.com/resources/r81.html) 已收录，另外 15 项来自 X。
- **看得见热度，也能追到原帖。** 本期从 133 个设计相关账号中筛选了 2026 年 10 月 31 日至 12 月 24 日发布的资源。入选帖在 12 月 27 日采集时均超过 1,000 赞。数据只覆盖本次样本，详见[原帖和核验记录](docs/x-hot-2026-12.md)。

## 按任务找资源

| 想做什么 | 从这里开始 |
| --- | --- |
| 用免费工具做第一版界面 | [独立开发者的免费设计工具箱](https://design.chricai.com/collections/free-design-kit.html) |
| 给 React 页面加动效 | [React 界面与动效资源](https://design.chricai.com/collections/react-motion.html) |
| 为前端项目选 Skill | [前端设计 Skills 清单](https://design.chricai.com/collections/design-skills.html) |
| 让 Agent 参与设计、实现和检查 | [和 Agent 一起做界面](https://design.chricai.com/collections/design-with-agents.html) |
| 从 15 个热门资源里先看 8 个 | [X 热门设计资源精选](https://design.chricai.com/collections/x-hot-2026-12.html) |

按 <kbd>/</kbd> 开始搜索。试试[免费 React 动效组件](https://design.chricai.com/?category=assets&use=motion&stack=react&price=free#library)，把地址发给同事就能分享同一组筛选条件。71 项资源配有网站截图，其余保留色卡和文字介绍。

还没确定从哪里开始？在[怎么选](https://design.chricai.com/#guide)里选一项任务，按三步路线浏览，或复制提示词交给 AI。每个专题也可以复制为 Markdown 清单。

## 本地使用

使用 Node.js 20.19+ 或 22.12+。普通开发和构建只需安装锁文件中的依赖。

```sh
npm ci
npm run dev
```

打开终端显示的本地网址。无需账号、数据库或 API 密钥。

## 构建与验证

```sh
npm test
npm run build
npm run test:browser
npm run preview
```

浏览器测试默认使用本机 Chrome，截图保存在 `test-results/`。没有 Chrome 时，运行 `npx playwright install chromium` 并设置环境变量 `PW_BROWSER=chromium`。指定 `SITE_URL=https://design.chricai.com/` 可直接验证正式站，指定 `SITE_BASE=/awesome-ui-design/` 可在本地验证 GitHub Pages 子路径。

v0.5.0 通过了 11 项数据与页面测试和 18 项线上 Chrome 检查，覆盖 96 个详情页、5 个专题、键盘操作、模拟触屏、窄屏布局和关闭 JavaScript 后的浏览。

## 部署

将 `dist/` 中的文件发布到 HTTPS 站点根目录。首页、详情页和专题页均有静态正文。不存在的路径应返回 HTTP 404，并显示 `404.html`。详见 [Nginx 和 Caddy 配置示例](docs/deploy.md)。

仓库保留 [Deploy Pages 工作流](.github/workflows/pages.yml)，需要手动触发。自托管站点与 GitHub Pages 分别发布。

## 数据维护

欢迎[提交资源或反馈问题](https://github.com/chrichuang218/awesome-ui-design/issues)。请附官网、适用场景和免费范围，如果是自己的作品也请注明。

| 要更新的内容 | 文件与约定 |
| --- | --- |
| 资源和出处 | 在 [resources.js](src/resources.js) 末尾追加，保留既有 ID。附第一方链接和社区原帖，区分作者自荐与第三方推荐。 |
| 费用、许可与专题 | 在 [portal-data.js](src/portal-data.js) 补充用途、技术栈、依据、替代资源和专题。未核实的价格标为 `unknown`。 |
| 色卡和素材 | [colors.js](src/colors.js) 设置颜色，[resource-icons.js](src/resource-icons.js) 和 [resource-shots.js](src/resource-shots.js) 记录本地图标与截图。 |
| 热度数据 | [x-heat.js](src/x-heat.js) 与[采集记录](docs/x-hot-2026-12.json)对应。更新时整批重采，注明日期。 |
| 搜索与推荐 | [catalog.js](src/catalog.js) 管理筛选、路线和提示词。[install.js](src/install.js) 只收录作者明确给出的安装命令。 |
| 静态页面 | [render.js](src/render.js) 和 [portal-pages.js](src/portal-pages.js) 生成页面、站点地图和 404 页。 |

可选的素材处理脚本包括[截图压缩](scripts/shots.mjs)和[字体子集生成](scripts/subset-fonts.py)。所需工具及参数见脚本开头。

[Linux.do 汇总](docs/resource-research.md) · [X 推荐（2026-09）](docs/x-resource-research.md) · [X 近期热门（2026-12）](docs/x-hot-2026-12.md) · [费用与标注口径](docs/portal-metadata.md)

## 授权与来源

本站代码采用 MIT License。站内字体为 Mona Sans 与 Noto Sans SC 的改名子集，采用 SIL OFL 1.1，许可文件在 `public/fonts/`。资源链接、截图与描述用于索引，第三方网站、商标、素材与 Skill 的权利归各自所有者。

## 致谢

感谢 [LINUX DO](https://linux.do/) 社区的支持与讨论。

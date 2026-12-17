<p align="center">
  <img src="./assets/readme/hero.svg" width="100%"
       alt="dsh-enhance-prompt：在 DeepSeek Harness 输入栏点一下，把随手写的草稿改写成更具体的提示词，右侧是改写结果的示意">
</p>

# dsh-enhance-prompt

DeepSeek Harness 的输入栏插件：把你随手敲的草稿改写成一条更清晰、更具体的提示词。改写结果直接写回输入框，不满意一键还原。

- **原地改写**：不弹窗、不复制粘贴，结果替换输入框里的文字。
- **三种收束模式**：日常办公 / 代码开发 / 设计创意，同一句草稿收的方向不一样。
- **装在桌面版里**：按钮挂在输入栏插槽上，不改动内置界面。
- **出错不毁稿**：30 秒超时、请求失败都不会用半截结果覆盖你的原文。

## 先看效果

<p align="center">
  <img src="./assets/readme/before-after.svg" width="100%"
       alt="同一个草稿「帮我写个登录页」在代码开发模式下的改写前后对照：左边 18 个字，右边写明了范围、字段、校验、失败态和跳转">
</p>

左边 18 个字的草稿，在「代码开发」模式下会被收成写明范围、字段、校验、失败态、跳转和依赖约束的提示词。这是**改写后的提示词**，不是模型对这个需求的回答。

## 安装

本地适配版面向 **DeepSeek Harness 桌面版 0.3.0-rc.3**（`engines.dsh: ^0.3.0-rc.3`）。在「插件 → 添加插件」选择本项目目录即可；不要用远程仓库地址代替尚未发布的本地修改。若替换已安装的旧版，按插件管理器提示重启。仍在 DSH 0.2.x 的用户请继续使用插件 0.3.0。

下面的 Git 安装方式仅在仓库包含所需版本时适用。通过 CLI 修改 desktop profile 前先完全退出桌面版：

```sh
dsh plugin --profile desktop add git+https://github.com/feiwell/dsh-enhance-prompt.git
```

装完重新打开桌面版，输入栏右侧就会出现模式菜单和增强按钮。插件自带 `cordis.patch.yml`，安装时会自动写进 desktop profile，不用手改配置。

也可以让 Agent 代劳：在 DSH 里说一句「装上 https://github.com/feiwell/dsh-enhance-prompt 这个插件」，它会调用插件管理器完成安装。

> **不要执行 `dsh plugin add dsh-enhance-prompt`**：npm 上这个名字已于 2026-10-23 被另一位作者占用，装到的不是本插件。本包将发布为 `@feiwell/dsh-enhance-prompt`，在那之前请用上面的 git 地址安装。

## 怎么用

1. 在输入框里写你要做的事，哪怕只有一句话。
2. 点模式菜单选一个模式（默认「日常办公」，选过一次会记住）。
3. 点增强按钮，按钮变成「增强中…」；改写完成后结果直接替换输入框里的文字，按钮变成「恢复原文」。
4. 觉得改得不好，再点一下还原，原文一直在。

几个边界：输入框为空时按钮是灰的；正在发送消息、或模型还在判定时按钮临时禁用；一次改写最多等 30 秒，超时提示「增强超时」而原文不动；提示词上限 48 KB。

## 三种模式

<p align="center">
  <img src="./assets/readme/modes.svg" width="100%"
       alt="三种收束模式各自补什么：日常办公补受众与交付物，代码开发补输入输出与边界，设计创意补媒介与尺寸">
</p>

| 模式 | 把草稿当成 | 会补上 |
| --- | --- | --- |
| 日常办公 `work` | 一件办公任务 | 受众、语气、篇幅、交付物；涉及 Word / PPT / Excel 时写明新建还是改现有文件 |
| 代码开发 `code` | 一个要实现的功能 | 输入输出、边界、错误处理、怎样算做完；不替你选技术栈，也不把实现代码写进提示词 |
| 设计创意 `design` | 一个设计任务 | 媒介、风格、受众、尺寸或比例、必须保留与明确不要的元素 |

模式只改变收束方向，底层模型和改写模板是同一套。

## `/enhance` 命令

```sh
/enhance 帮我写个登录页
/enhance --code 加一个导出 CSV 的按钮
/enhance --design 做一个活动海报
```

命令把结果作为命令结果返回，不会改动输入框里的文字。想在输入栏里原地改写，用按钮。

## 接口

`POST /api/enhance-prompt`

```json
{ "input": "要增强的提示词", "mode": "work" }
```

`mode` 只认 `work`、`code`、`design`，传别的按 `work` 处理。成功返回 `{ "text": "...", "mode": "work" }`；失败返回 `{ "error": "..." }`，状态码 400（空输入 / 请求格式不对）、413（超过 48 KB）、502（模型侧失败）、503（没有可用的默认模型）。

该路由通过 `webServer` 声明 `auth: 'required'`，由宿主在进入 handler 前完成 Host/Origin 与会话凭据准入；handler 再确认收到的是未中止的 owner Peer。未认证、非 owner 或已取消的请求会在读取请求体和调用模型之前被拒绝；宿主认证服务不可用时，DSH 会返回 503，不会放行请求。

## 实现

- 改写走你当前的默认模型，`temperature 0.2`、`maxTokens 800`；推理档位自动取该模型提供的最低档，避免高推理档把 30 秒耗在看不见的思考上。
- 严格跟随输入语言：中文进中文出，中英混排保持混排，不会自作主张翻译成单语。
- 只增强你的提示词，不替你回答里面的问题，也不把整份主对话模板塞进请求。
- 按钮注册在 `conversation.input.right` 插槽，由插件自己的前端入口渲染，没有改动 `@deepseek-ai/dsh-client-ui-conversation` 里的任何东西。

## 兼容性

- 插件 0.4.2 以 DSH Desktop `0.3.0-rc.3` 为适配基线（`^0.3.0-rc.3`）；开发环境需要 Node `^24.22.3 || >=26.13.1`，桌面应用自带 Node 24.22.3 运行时。
- 0.4.x 按 DSH 0.3.0 的版本约束更新声明，并已在 React 19 客户端运行时和当前输入栏接口上验证通过。三种模式、原地改写、恢复原文、`/enhance` 命令与 `POST /api/enhance-prompt` 接口均保持不变。
- 0.4.1 为改写路由显式声明 `auth: 'required'` 并校验已准入的 owner Peer，认证不可用或被拒时不会读取请求体、不会调用模型。
- 0.4.2 的模式选择改用 DSH 自带的 `Menu` 与图标原语（与输入栏权限、模型菜单同一套原生界面），弹层跟随主题并支持键盘、点击和读屏；增强按钮也换用 DSH 原生增强图标。
- 客户端按发布包名注册，在会话输入栏加载。模式选择使用原生控件，图标随插件打包，不依赖宿主内部组件。
- 仅在可编辑的普通文本草稿上改写。命令已被认领、带引用芯片或正在发送时不会替换；等待模型期间若编辑过草稿，即使改回相同文字，过期结果也不会写入。
- 模型请求标记为 `enhance-prompt`，按块序号读取可见文本，只有正常结束才写回结果。原有 `/enhance` 命令和 HTTP 地址不变。

## 开发

```sh
npm test              # 无需模型凭据的前后端回归
npm run check:install # 检查入口、模块 ID、补丁和展示资源
npm pack --dry-run    # 检查发布清单，不发布
npm run check:live    # 可选：真实模型改写检查（需 DEEPSEEK_API_KEY）
```

可用 `node scripts/check-install.cjs <插件目录> <DSH安装目录>` 额外核对已安装的宿主包和编辑器接口。如果桌面应用打包在 ASAR 内，请用桌面自带的 Electron 运行时并设置 `ELECTRON_RUN_AS_NODE=1`，普通 Node 无法读取归档。此为静态检查，不等同于在桌面窗口里点击按钮。

`check:live` 走插件自己的 route handler 打真实模型，断言 README 承诺的行为而不只是「接口有响应」：代码模式确实补上约束、中文进中文出、英文进英文出、提问被改写而不是被回答、结果没有引号与重复段落。

发布用 `npm run release`：跑测试、`npm publish`、核对 registry 上的版本与 tarball，再把**发布出来的 tarball 拉回来**跑一遍 `check:install`。若通过 `NPM_TOKEN` 传入 token，脚本会临时写进 `~/.npmrc` 并在结束时还原（原本没有就删掉）；若本机已登录，则直接沿用、不碰该文件。

```sh
NPM_TOKEN=npm_xxx npm run release   # 用网站生成的 token
npm run release                     # 或者先用 CLI 登录，脚本会自动沿用
```

没有 token 又打不开 npmjs.com 时，可以完全不经过网页，直接对 `registry.npmjs.org` 登录或注册：

```sh
# 已有账号
npm login --registry=https://registry.npmjs.org/ --auth-type=legacy

# 新建账号
npm adduser --registry=https://registry.npmjs.org/ --auth-type=legacy
```

登录后凭据会写进 `~/.npmrc`，`npm run release` 会直接沿用、不再覆盖该文件。开了 2FA 的账号用 `NPM_OTP=123456 npm run release` 传一次性验证码。

## 项目结构

```
index.js                   服务端：/enhance 命令与 POST /api/enhance-prompt
lib/client.js              前端：输入栏右侧的模式菜单与增强按钮
cordis.patch.yml           安装补丁：把插件自动加进 desktop profile
icon.svg                   插件图标（市场条目与插件管理页使用）
test/                      前后端回归测试（node --test）
scripts/check-install.cjs  安装后自检
scripts/live-check.cjs     真实模型端到端校验
scripts/release.cjs        一键发布：token → 测试 → publish → 校验线上包 → 清理
assets/readme/             README 使用的 SVG
```

## 许可

MIT

# Web UI 自动化

使用 TypeScript、Playwright Test 和 npm。

## 本地运行

```bash
npm ci
npx playwright install chromium
cp config/environments.example.json config/environments.local.json
```

配置文件按 `test`（测试）、`staging`（预发）、`production`（生产）分别填写完整页面 `url`、`username` 和 `password`。已有账号已迁移到 production；测试、预发地址及账号需填写实际值。

```bash
npm run typecheck
TEST_ENV=test npm run test:login -- --headed
TEST_ENV=staging npm run test:login -- --headed
TEST_ENV=production npm run test:login -- --headed
npm run report
```

默认环境为 test。命令行变量优先于配置文件，可覆盖单个字段：

```bash
TEST_ENV=staging BASE_URL=https://staging.example.com/zh TEST_USERNAME=qa@example.com TEST_PASSWORD='your-password' npm run test:login -- --headed
```

以上语法适用于 macOS/Linux shell。CI 可直接注入 `TEST_ENV`、`BASE_URL`、`TEST_USERNAME`、`TEST_PASSWORD`，无需本地配置文件。未知环境、缺少字段或非法 URL 会在执行前报错。

`config/environments.local.json` 已排除 Git，示例文件不含凭据。旧 `.env` 不再自动读取，避免切换环境后误用旧账号；命令中直接输入密码可能留在 shell 历史，日常使用本地配置或 CI Secrets。

## 登录用例范围

用例打开 `https://pepperstone.com/zh`，点击登录入口，填写邮箱和密码并点击登录按钮，支持入口打开新标签页的情况。默认不重试，关闭 Trace 及视频。用例失败时自动截取仍打开页面的最终状态，并作为附件加入 HTML 报告；新标签页也会被截图。执行 `npm run report`，进入失败用例查看 Screenshots 或 Attachments。页面已关闭或浏览器崩溃时可能无法截图。截图可能包含账号或页面数据，请限制报告访问范围。

已通过 Chromium 有界面模式在真实网站执行一次，完成首页访问、登录入口点击、邮箱密码填写及登录按钮点击。Cookie 提示、地区弹窗、验证码、iframe 或分步登录如出现，需要按实际页面调整。验证码及双重认证需人工完成或使用网站提供的测试机制。

提交后断言 URL 离开原登录路由（忽略查询参数变化），并确认邮箱和密码输入框均消失。停留登录页会失败。此为登录跳转检查；验证码、双重认证或错误页仍需结合实际页面处理，后续应补充工作台或账号菜单等业务标识断言。

技术方案见 [doc/web-ui-automation.md](doc/web-ui-automation.md)。当前实现使用多环境 JSON 配置和命令行环境变量，替代方案中的单环境配置。

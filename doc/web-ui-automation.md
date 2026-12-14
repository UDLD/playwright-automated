# Web UI 自动化技术方案

本工程采用 TypeScript、Playwright Test、npm 和 CI 构建 Web 端到端自动化测试，覆盖登录、核心业务流程和发布回归。初期使用 Playwright 内置报告及 Trace，优先建立稳定、可重复执行的冒烟测试，再逐步扩展业务覆盖。

本文为工程实施方案，配置及代码为待落地示例；目标系统地址、业务页面和账号需按实际项目填写。

## 技术栈

| 层次 | 选型 | 职责 |
| --- | --- | --- |
| 运行环境 | Node.js 团队统一的受支持 LTS 版本 | 本地与 CI 使用同一版本，通过 `.nvmrc` 固定 |
| 语言 | TypeScript | 类型检查、编辑器提示和重构 |
| 测试框架 | `@playwright/test` | 浏览器操作、断言、隔离、并行及重试 |
| 依赖管理 | npm | 提交 `package-lock.json`，CI 使用 `npm ci` |
| 报告 | HTML、JUnit 和 Trace | 本地排障、CI 结果集成与失败回放 |
| 持续集成 | GitHub Actions 示例 | 可迁移至 GitLab CI 或 Jenkins |

Playwright 支持直接运行 TypeScript，但不会替代完整类型检查，因此将 `tsc --noEmit` 作为独立检查步骤。参见 [TypeScript 官方文档](https://playwright.dev/docs/test-typescript)。

安装依赖后提交锁文件，升级 Playwright 时同时更新浏览器安装。初期仅运行 Chromium；业务明确要求跨浏览器时，再加入 Firefox 和 WebKit。WebKit 测试不能完全替代真实 Safari 设备验证。

## 工程结构

```text
doc/
  web-ui-automation.md
tests/
  smoke/                   # 核心冒烟用例
  regression/              # 业务回归用例
pages/                     # 按页面或组件封装复用操作
fixtures/                  # 登录态、账号及测试资源生命周期
test-data/                 # 无敏感信息的静态测试数据
playwright/.auth/          # 运行时生成的登录态，不提交
playwright.config.ts
tsconfig.json
package.json
package-lock.json
.nvmrc
.gitignore
.github/workflows/ui-tests.yml
```

测试文件描述业务行为和预期结果；`pages` 封装重复出现的定位器及页面操作；`fixtures` 负责资源创建和清理。初期直接使用 Playwright API，出现明确复用需求后再抽取封装，避免建立过重的基类体系。

## 初始化与执行

在工程根目录执行以下命令，初始化时选定 Node.js 版本并写入 `.nvmrc`。

```bash
npm init -y
npm install -D @playwright/test typescript @types/node
npx playwright install chromium
```

在 `package.json` 的 `scripts` 中加入：

```json
{
  "typecheck": "tsc --noEmit",
  "test": "playwright test",
  "test:smoke": "playwright test tests/smoke",
  "test:regression": "playwright test tests/regression",
  "test:ui": "playwright test --ui",
  "test:debug": "playwright test --debug",
  "report": "playwright show-report"
}
```

首次安装使用 `npm install` 生成锁文件；其他开发者及 CI 使用 `npm ci` 还原依赖。上述 regression 命令应在存在回归用例后启用。

`tsconfig.json` 示例：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["playwright.config.ts", "tests/**/*.ts", "pages/**/*.ts", "fixtures/**/*.ts", "test-data/**/*.ts"]
}
```

## 运行配置

通过环境变量 `BASE_URL` 指定已部署且可访问的测试系统；未设置时直接报错，避免误测其他环境。此方案不负责启动被测应用；若后续将测试与应用代码放在同一仓库，可使用 Playwright `webServer` 管理启动与就绪检查。

`playwright.config.ts` 示例：

```ts
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error('请设置 BASE_URL 为测试环境地址');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 1 : undefined,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  globalTimeout: 20 * 60_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
```

初期 CI 使用单 worker 保证资源可控，之后根据执行耗时和数据隔离能力增加并行或分片。重试用于暴露偶发失败，重试后通过的用例仍需排查；执行超过全局超时会失败。配置说明见 [Playwright Configuration](https://playwright.dev/docs/test-configuration)。

本地执行示例：

```bash
BASE_URL=https://test.example.com npm run test:smoke
npm run report
```

`test.example.com` 为占位地址。环境变量由 shell 或 CI 注入；本方案未引入 dotenv，不会自动读取 `.env` 文件。

## 用例设计规范

- 每条用例独立运行，自行准备所需数据，避免依赖其他用例的执行顺序。
- 优先使用 `getByRole`、`getByLabel` 和 `getByTestId`，与前端约定稳定的测试标识。
- 使用 `await expect(locator).toBeVisible()` 等自动重试断言等待业务结果，避免固定 `waitForTimeout`。
- 用例名称描述场景和结果，例如“有效账号登录后展示工作台”。断言验证业务结果，而非只验证点击成功。
- 用 API 或 fixture 准备数据，UI 用例集中验证用户操作；登录流程保留专门的 UI 用例。
- 创建带执行标识的数据，并在 fixture 的清理阶段释放资源。并行修改数据时，为 worker 分配独立账号或数据。
- 冒烟用例保持少量且覆盖发布关键路径；完整回归补充异常输入、权限与业务边界。

下面是业务用例的写法示例，路由、标签、按钮名称及账号变量需根据目标系统调整：

```ts
import { test, expect } from '@playwright/test';

test('有效账号登录后展示工作台', async ({ page }) => {
  const username = process.env.TEST_USERNAME;
  const password = process.env.TEST_PASSWORD;
  if (!username || !password) throw new Error('缺少测试账号环境变量');

  await page.goto('/login');
  await page.getByLabel('用户名').fill(username);
  await page.getByLabel('密码').fill(password);
  await page.getByRole('button', { name: '登录', exact: true }).click();
  await expect(page.getByRole('heading', { name: '工作台' })).toBeVisible();
});
```

## 登录态与环境管理

普通业务用例可通过 setup project 生成 `storageState`，在依赖该 setup 的浏览器 project 中加载，实现登录态复用。登录 UI 用例使用未登录的独立上下文。共享登录态只适用于不会互相修改账号状态的场景；涉及购物车、权限或个人设置等状态时，按 worker 或用例隔离账号。

登录态可能包含可用于身份认证的 Cookie 等信息，应写入 `playwright/.auth/` 并排除版本管理。参见 [Authentication 官方文档](https://playwright.dev/docs/auth)。

环境地址使用 `BASE_URL`，账号使用 `TEST_USERNAME` 和 `TEST_PASSWORD`；CI 通过 Secrets 注入。Git 忽略规则建议包含：

```gitignore
node_modules/
playwright-report/
test-results/
playwright/.auth/
.env
.env.*
!.env.example
```

Trace、截图及报告可能记录页面或请求数据，使用专用测试账号和脱敏数据，并限制 CI 产物的访问范围与保留时间。

## CI 接入

实施前需提交 `package-lock.json`、`.nvmrc`、配置和至少一条冒烟用例，并在仓库配置 `BASE_URL`、`TEST_USERNAME`、`TEST_PASSWORD` Secrets。Runner 必须能访问测试环境；内网系统需使用具备网络连通性的自托管 Runner。

以下工作流用于 GitHub Actions：PR 执行冒烟测试，主分支 push 及手动触发执行全量测试。主分支名按仓库实际情况调整。

```yaml
name: Web UI Tests

on:
  pull_request:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  ui-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    env:
      CI: 'true'
      BASE_URL: ${{ secrets.BASE_URL }}
      TEST_USERNAME: ${{ secrets.TEST_USERNAME }}
      TEST_PASSWORD: ${{ secrets.TEST_PASSWORD }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npx playwright install --with-deps chromium
      - name: Smoke tests
        if: github.event_name == 'pull_request'
        run: npm run test:smoke
      - name: Full tests
        if: github.event_name != 'pull_request'
        run: npm test
      - name: Upload test artifacts
        if: ${{ !cancelled() }}
        uses: actions/upload-artifact@v4
        with:
          name: playwright-results
          path: |
            playwright-report/
            test-results/
          retention-days: 7
```

外部 fork 的 PR 通常无法获得仓库 Secrets，上述受保护环境测试需由受信任的内部流程执行，不能为运行外部代码而直接开放凭据。配置分支保护时，将冒烟任务设为必需检查。JUnit 文件供支持该格式的平台解析，GitHub Actions 示例通过产物提供下载。

GitLab CI 或 Jenkins 可复用相同的安装、类型检查、浏览器安装和测试命令，仅替换凭据注入及产物归档配置。后续定时回归可复用全量测试任务。CI 安装步骤参考 [Playwright CI 官方文档](https://playwright.dev/docs/ci)。

## 实施顺序与验收

1. 建立依赖、锁文件、Node.js 版本与基础配置，确认类型检查通过。
2. 接入测试环境，完成登录和一条核心业务冒烟用例。
3. 完善数据准备、清理及账号隔离，确保用例可单独执行和重复执行。
4. 接入 CI，验证真实失败能使任务失败，并能下载报告和 Trace 定位原因。
5. 扩展回归用例，再按浏览器覆盖需求及耗时决定是否增加浏览器、并行和分片。

首期验收要求：新环境可通过 `npm ci` 和浏览器安装还原运行条件；类型检查与冒烟执行通过；缺少环境配置时明确失败；失败产物可查看；凭据和登录态不进入版本库。持续跟踪执行时长、首次通过率及重试通过情况，依据实际失败原因维护用例。

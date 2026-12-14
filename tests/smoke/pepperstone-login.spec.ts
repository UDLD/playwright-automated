import { test, expect } from '@playwright/test';
import { environment } from '../../config/environment';

test('登录 Pepperstone 后离开登录页', async ({ page, context }) => {
  const { username: email, password } = environment;

  await test.step('打开中文首页', async () => {
    await page.goto(environment.url, { waitUntil: 'domcontentloaded' });
  });

  const loginName = /^(登录|登入|登錄|Log\s*in|Sign\s*in)$/i;
  const entry = page.getByRole('link', { name: loginName })
    .or(page.getByRole('button', { name: loginName }))
    .filter({ visible: true }).first();

  // 登录入口可能在当前页跳转，也可能打开新标签页。
  const nextPage = context.waitForEvent('page', { timeout: 5_000 }).catch(() => null);
  await test.step('点击登录入口', async () => {
    await expect(entry).toBeVisible();
    await entry.click();
  });
  const loginPage = (await nextPage) ?? page;
  await loginPage.waitForLoadState('domcontentloaded');

  const emailInput = loginPage.getByRole('textbox', { name: /邮箱|電子郵件|电子邮件|email/i })
    .or(loginPage.locator('input[type="email"]'));
  const passwordInput = loginPage.locator('input[type="password"]');
  const loginURL = new URL(loginPage.url());

  await test.step('填写邮箱和密码', async () => {
    await expect(emailInput).toBeVisible();
    await emailInput.fill(email);
    await expect(passwordInput).toBeVisible();
    await passwordInput.fill(password);
  });

  await test.step('点击登录按钮', async () => {
    const submit = loginPage.getByRole('button', { name: loginName });
    await expect(submit).toBeEnabled();
    await submit.click();
  });
  await test.step('断言离开登录路由且登录表单消失', async () => {
    // 忽略查询参数变化，避免认证失败仅更新参数时误判成功。
    await expect(loginPage, '提交后应离开登录页，若仍停留请检查凭据、验证码或认证错误')
      .not.toHaveURL(url => url.origin === loginURL.origin
        && url.pathname.replace(/\/$/, '') === loginURL.pathname.replace(/\/$/, ''),
      { timeout: 10_000 });
    await expect(passwordInput, '登录后不应继续展示密码输入框').toBeHidden();
    await expect(emailInput, '登录后不应继续展示邮箱输入框').toBeHidden();
  });
});

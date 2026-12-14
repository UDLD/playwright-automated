import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const name = process.env.TEST_ENV ?? 'test';
if (!['test', 'staging', 'production'].includes(name)) {
  throw new Error('TEST_ENV 必须为 test、staging 或 production');
}

const path = resolve(__dirname, 'environments.local.json');
const environments = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
const selected = environments[name] ?? {};

// 命令行环境变量优先于本地配置，不自动读取旧 .env，避免串用其他环境账号。
export const environment = {
  name,
  url: process.env.BASE_URL ?? selected.url,
  username: process.env.TEST_USERNAME ?? selected.username,
  password: process.env.TEST_PASSWORD ?? selected.password,
};

for (const key of ['url', 'username', 'password'] as const) {
  if (typeof environment[key] !== 'string' || !environment[key].trim()) {
    throw new Error(`${name} 环境缺少 ${key}，请填写 config/environments.local.json 或传入对应环境变量`);
  }
}
const url = new URL(environment.url);
if (!['https:', 'http:'].includes(url.protocol)) {
  throw new Error('环境 URL 必须使用 http 或 https');
}

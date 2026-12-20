# 账户入口与配置保存（www 侧）

分支 `feat/account-bridge`。**默认全部关闭**：合并到 `main` 而不设任何环境变量时，生产页面不加载账户脚本，和现在的线上页面逐字节一致（构建时连同惰性适配器一起去掉），不发任何请求、不加链接、不改 SEO 标签。

## 改了什么

| 文件 | 作用 |
|---|---|
| `index.html` | +1 行适配器：`CPFTool.getSettings()` 只读四项设置（模式、地区、数量、标点）；`CPFTool.applySettings()` 校验后写回控件并调用一次 `generate()`。+3 个 `defer` 脚本标签（关闭时构建会删掉） |
| `assets/js/account-config.js` | 开关默认值（关闭）。构建时由 `ops/build-pages.sh` 按环境变量重新生成 |
| `assets/js/account.js` | 头部“Entrar / Sign in”→ 登录后头像菜单（Minha conta、Minhas configurações、Sair）。3 秒超时，失败只显示重试，不影响工具 |
| `assets/js/presets.js` | 生成器下方“Configurações salvas”：保存到 3 个槽、覆盖确认、恢复、删除；游客先确认再去登录，四项设置在本标签页 sessionStorage 暂存 15 分钟，回来后再确认一次才保存 |
| `assets/css/account.css` | 只用 `cpfa-` / `cpfp-` 前缀，375px 适配 |
| `ops/build-pages.sh` | 复制上述资源；生成 `account-config.js`；关闭时删除脚本标签；环境隔离：`main` 只接受 `https://app.geradordecpf.app`，其他分支只接受 `https://app-staging.geradordecpf.app`（填错即构建失败），无 `CF_PAGES_BRANCH` 的本地构建另允许 localhost；非 `main` 构建全站 noindex |
| `ops/serve-local.mjs` | 本地测试用静态服务（4173），不进 `dist` |

号码、校验输入、导出文件从不读取、不发送。所有外部文本用 `textContent`。

## Cloudflare Pages 环境变量

| 变量 | Production | Preview（web-staging） |
|---|---|---|
| `CPF_APP_ORIGIN` | 不设（默认且只能是 `https://app.geradordecpf.app`） | 不设（分支构建默认且只能是 `https://app-staging.geradordecpf.app`） |
| `CPF_ACCOUNT_ENABLED` | 先不设；app 上线验证后设 `true` | `true` |
| `CPF_PRESETS_ENABLED` | 最后一步设 `true` | `true` |

改变量后需要重新部署才生效。

## 本地测试

```sh
# app 仓库：pnpm dev（:3000，.env.development 里 WEB_ORIGIN=http://localhost:4173）
CPF_APP_ORIGIN=http://localhost:3000 CPF_ACCOUNT_ENABLED=true CPF_PRESETS_ENABLED=true bash ops/build-pages.sh
node ops/serve-local.mjs          # http://localhost:4173
```

## 检查

- `bash ops/check-site.sh <url>` 的“HTML identical to reference”在合并后会因适配器行而失败，这是预期变化；其余状态码、404、跳转、SEO 标签项应全部通过。
- `node ../docs/check-cpf-site.mjs`（不带 `--freeze`）同理，哈希变化需人工核对 diff 只有本文件列出的改动。

## 回滚

1. 去掉 `CPF_PRESETS_ENABLED` → 重新部署（只关配置保存）。
2. 去掉 `CPF_ACCOUNT_ENABLED` → 重新部署（页面回到无账户状态）。
3. Pages → Deployments → 上一个稳定部署 → Rollback；或 `git revert` 合并提交。

不改 DNS，不切回 Vercel。Vercel 备用项目若仍跟随 `main`，它直接托管仓库文件：`assets/js/account-config.js` 默认关闭，账户功能不会出现。

## 回归测试

```
node --test ops/tests/account-switch.test.mjs
```

AC03：另一标签切换账号后，旧账号的配置槽位和“应用 / 删除”按钮必须立即消失，即使两个账号昵称相同、都没有头像。

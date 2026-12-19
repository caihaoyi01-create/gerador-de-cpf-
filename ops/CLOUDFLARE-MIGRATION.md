# 迁移到 Cloudflare Pages 操作手册

目标：www.geradordecpf.app 从 Vercel 切到 Cloudflare Pages，URL、内容、语言参数、404 状态和跳转方向都保持不变。Vercel 项目保留备用。

## 0. 迁移前的线上现状（2026-12-19 实测，回滚时以此为准）

| 项目 | 现状 |
|---|---|
| 域名 NS | 已在 Cloudflare（`amber` / `khalid.ns.cloudflare.com`） |
| `www` 记录 | `CNAME ba10e5d38f772fe3.vercel-dns-017.com`（仅 DNS，返回头 `Server: Vercel`） |
| 根域 `@` 记录 | `CNAME ba10e5d38f772fe3.vercel-dns-017.com`（仅 DNS，Cloudflare 做 CNAME 拉平，解析出来是 `216.198.79.1`、`64.29.17.1`） |
| 其他记录 | `TXT @ google-site-verification=…`（Search Console 验证，**不要动**） |
| `https://geradordecpf.app/?lang=en` | `308` 跳到 `https://www.geradordecpf.app/?lang=en`（保留路径和参数） |
| `http://www…/?lang=en` | `308` 跳到 `https://www.geradordecpf.app/?lang=en` |
| `/abc123` | `404`，返回 `404.html`（会再用 JS 跳回首页） |
| `/`、`?lang=pt`、`?lang=en` | `200`，返回同一份 `index.html`，语言由前端 JS 读 `?lang=` 决定 |
| 线上 HTML | 和仓库里的 `index.html` 完全一致 |

> 动 DNS 前，先在 Cloudflare 的 DNS 页面把这几条记录截图存好，回滚时照着恢复。

## 仓库里为迁移新增的文件

| 文件 | 作用 |
|---|---|
| `_headers` | 只对 `*.pages.dev`（生产别名和预览部署）返回 `X-Robots-Tag: noindex`，正式域名不受影响 |
| `ops/build-pages.sh` | Pages 构建步骤：只把 `index.html 404.html robots.txt sitemap.xml favicon.ico _headers` 复制到 `dist/`。这样有顶层 `404.html`（不存在的路径返回 404，不会回退到首页），`.git`、`ops/` 等也不会被公开 |
| `ops/check-site.sh` | 新旧站点对比检查：状态码、软 404、HTML 是否和线上一致、SEO 标签、GA/Ads、noindex、跳转、证书 |
| `.vercelignore` | Vercel 不部署 `ops/`，备用站保持原样 |

`index.html`、`404.html`、`robots.txt`、`sitemap.xml` 一个字没改。

---

## 第一阶段：复制部署，不动域名

1. Cloudflare 后台 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选 `caihaoyi01-create/gerador-de-cpf-`。（已完成：项目名 `geradordecpf`，地址 `https://geradordecpf-i52.pages.dev`）
2. 构建设置：
   - Production branch：`main`
   - Framework preset：`None`
   - Build command：`bash ops/build-pages.sh`
   - Build output directory：`dist`
3. 部署完会得到 `https://<项目名>.pages.dev`（下文记为 `PAGES_DEV`）。
4. 这时 `_headers` 已经让 pages.dev 返回 `noindex`，测试站不会被收录。**不要**在 robots.txt 里写 Disallow，那样会带到正式站去。

## 第二阶段：对比新旧版本

在 Git Bash 里运行（把项目名换成你的）：

```bash
bash ops/check-site.sh https://<项目名>.pages.dev
```

脚本会自动和线上 Vercel 站逐项对比，要全部 OK 才能进入下一阶段。重点看这几项：

- `/abc123`、`/test-page`、`/anything` 返回 **404**，不是 200
- `/`、`/robots.txt`、`/sitemap.xml`、404 页面和线上 **identical**
- `/ops/...`、`/.git/config` 没有被公开
- pages.dev 带有 `X-Robots-Tag: noindex`

脚本覆盖不到的，在浏览器里打开 pages.dev 手动检查：

- [ ] `?lang=en` 打开就是英文，`?lang=pt` 是葡萄牙语，点切换按钮后地址栏的 `lang` 跟着变
- [ ] 生成 CPF（有效/无效、带不带标点、选 UF、批量）
- [ ] 校验 CPF
- [ ] 复制，导出 CSV / JSON / TXT
- [ ] 手机宽度下显示正常（DevTools 切到 375px）
- [ ] GA4 实时报告能看到这次访问（DevTools → Network 里有 `collect?v=2...tid=G-XZXGMQDTT9` 请求）

> Cloudflare Pages 会把 `/index.html` 308 跳到 `/`（Vercel 是直接返回 200）。这样只会让重复 URL 少一个，算正常差异。

## 第三阶段：切换正式域名

> **2026-12-19 已完成**（通过 API）：
> - Redirect Rule `ec9f1799…`：表达式 `(http.host eq "geradordecpf.app")`，308 跳到 `concat("https://www.geradordecpf.app", http.request.uri.path)`，保留查询参数（效果和下面的通配符写法相同）
> - Pages 自定义域名 `www.geradordecpf.app`：active
> - `www`：`CNAME geradordecpf-i52.pages.dev`（代理）
> - 根域：`A 192.0.2.1`（代理，占位）
> - 切换前的 DNS 备份：`%USERPROFILE%\.config\cloudflare\geradordecpf-dns-backup-20261219.json`
> - 注意：绑定域名后证书签发大约需要 3 分钟，期间 www 会返回 522。证书用 HTTP 方式验证，必须等 CNAME 指向 pages.dev 之后才会签发，所以这几分钟避免不了，只能选在访问低峰期操作。

挑访问量低的时段（巴西夜间）操作。

### 3.1 把 www 绑到 Pages

1. Pages 项目 → **Custom domains** → **Set up a custom domain** → 输入 `www.geradordecpf.app`。
2. 因为域名本来就在这个 Cloudflare 账号下，Cloudflare 会提示把现有的 `www` CNAME（指向 Vercel）改成指向 `<项目名>.pages.dev`。确认即可，记录会变成橙色云（代理）。
3. 等状态变成 **Active**、证书签发好（通常几分钟）。

### 3.2 根域跳转到 www（保持方向：根域 → www）

1. DNS：把根域那条指向 Vercel 的 `CNAME` 替换成一条**代理（橙色云）**记录：`A @ 192.0.2.1`。这个 IP 只是占位，流量会被下一步的规则拦截跳走。
2. **Rules** → **Redirect Rules** → **Create rule**，选 **Wildcard pattern**：
   - Request URL：`http*://geradordecpf.app/*`
   - Target URL：`https://www.geradordecpf.app/${2}`
   - Status code：`308`（和 Vercel 现在一样；用 301 也可以）
   - 勾选 **Preserve query string**

   这样 `http://` 和 `https://` 的根域都是一跳直达 www，`?lang=en` 会保留。

### 3.3 验证

```bash
bash ops/check-site.sh https://www.geradordecpf.app --prod
```

（如果 Vercel 已经不再对外服务，比较对象就是它自己，这时重点看状态码、跳转和证书。）

`--prod` 会额外检查：

- `https://geradordecpf.app/?lang=en` → `https://www.geradordecpf.app/?lang=en`（`?lang=pt` 和 http 也一样）
- `http://www…` → `https://www…`
- `Server: cloudflare`
- 根域和 www 的证书

然后在 Google Search Console 里对 `https://www.geradordecpf.app/?lang=en` 和首页做一次「网址检查 → 测试实际网址」，确认 Google 抓到的是 200 和完整页面。

## 第四阶段：pages.dev 永久跳转到正式域名

> **2026-12-19 已完成**（通过 API）：批量重定向列表 `geradordecpf_pages_dev`（`c4043d3b…`），规则写在帐户级 `http_request_redirect` 阶段（`aea1fec4…`）。
> `geradordecpf-i52.pages.dev/*` 301 跳到 `https://www.geradordecpf.app/*`，保留路径和查询参数；预览部署（`<hash>.geradordecpf-i52.pages.dev`）不跳转，仍返回 noindex。
> 回滚：在 Rules → Bulk Redirects 里停用这条规则。

正式域名稳定 1～2 天后再做：

1. **Bulk Redirects** → 新建 **Bulk Redirect List**，加一条：
   - Source URL：`<项目名>.pages.dev`
   - Target URL：`https://www.geradordecpf.app`
   - Status：`301`
   - 勾选：Preserve query string、Subpath matching、Preserve path suffix
   - **不要**勾 Include subdomains（预览部署 `xxx.<项目名>.pages.dev` 仍然要能访问）
2. 新建 **Bulk Redirect Rule** 启用这个列表。
3. 验证：

```bash
PAGES_DEV=<项目名>.pages.dev bash ops/check-site.sh https://www.geradordecpf.app --prod
```

预览部署继续由 `_headers` 返回 noindex。

## 暂时不要开的东西

- 对 HTML 设长期缓存的 Cache Rules（用 Pages 默认缓存就行）
- 忽略查询字符串的缓存（Cache Level: Ignore Query String）：`?lang=` 虽然是前端读的，但不要冒这个险
- 全站 Under Attack 模式、全站人机验证、Browser Integrity Check 的激进规则、对所有人做 JS Challenge
- Rocket Loader、自动压缩 JS 等没测过的 JS 优化：页面的生成器和 GA 都是内联 JS

## 回滚

出问题时在 Cloudflare DNS 里：

1. Pages 项目 → Custom domains → 移除 `www.geradordecpf.app`
2. 把 `www` 改回 `CNAME ba10e5d38f772fe3.vercel-dns-017.com`，**仅 DNS（灰色云）**
3. 删掉根域的 `A 192.0.2.1`，恢复 `CNAME @ ba10e5d38f772fe3.vercel-dns-017.com`（灰色云）
4. 关掉第 3.2 步的 Redirect Rule（Vercel 自己会做根域 → www 的 308）

Vercel 项目和它的域名绑定都没删，DNS 一改回去就恢复。观察稳定 2～4 周后，再考虑在 Vercel 里移除域名。

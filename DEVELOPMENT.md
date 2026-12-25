# westore.js 开发指南

## 在应用中安装

在应用根目录运行以下命令，从 npm 安装 SDK。

```sh
npm install westore.js
```

环境要求和使用示例见 [README](README.md#安装)。

## 开发与验证

开发 SDK 时，使用 Node.js 24 和 `package.json` 指定的 pnpm 版本，在仓库根目录运行 `pnpm install --frozen-lockfile`。

修改 `spec/B*.jsonl` 及独立的脱敏样例，运行 `pnpm api:generate` 更新类型、路由和接口索引。共享操作的其他身份使用 `use` 引用原操作并按需覆盖字段。回调定义和回复分别维护。生成和测试不依赖其他仓库。

`tests/fixtures/required.jsonl` 固定每个身份记录的必填字段路径，包括可选父对象下的必填项。首项为记录 ID，其后按字典序列出 `query`、`body`、`result` 路径。没有必填项时省略该行。调整约束时逐项核对协议后更新预期，生成器不会改写此文件。契约测试先补齐可选对象和数组元素中的最小样例，确认整份报文有效，再逐一删除 775 个顶层和 578 个嵌套必填字段，检查错误类型和完整字段路径。

`pnpm build` 先构建 CommonJS 实现和声明，再生成 ESM 入口。验包会同时检查两个入口的类标识、混合类型赋值和编辑器提示。

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:types
pnpm api:check
pnpm build
pnpm test:pack
```

构建后可运行 `pnpm pack --pack-destination package-output` 生成安装包。

[CI](.github/workflows/ci.yml) 在推送任意标签或合并 PR 后自动验证 SDK。普通分支推送、创建或更新 PR、关闭未合并的 PR 和删除标签都不会自动执行验证。也可以在 GitHub Actions 的 **SDK verification** 页面点击 **Run workflow** 手动运行，或在其他工作流的 job 中通过 `uses: ./.github/workflows/ci.yml` 调用。

每次运行 CI 时，工作流从 [Node.js 官方发布列表](https://nodejs.org/dist/index.json) 选取 22 及以后每个主版本的最新正式版，另测最低版本 22.0.0。新主版本发布正式版后自动加入矩阵，已停止维护的主版本继续测试。

矩阵在所有选中的版本上并行运行同一套测试。Node.js 24 使用 `test:coverage`，其他版本使用 `test`。另在 Node.js 24 上运行 `lint`、`typecheck`、`test:types` 和 `api:check`。全部通过后，`package` 任务构建一次，在相同的版本列表上验证安装包的 ESM 和 CommonJS 用法，再上传 `.tgz`。

`pnpm test:coverage` 用 c8 运行同一套测试，生成 `coverage/lcov.info`。统计范围为 `src` 下的 TypeScript 源码，排除自动生成的 `src/generated/` 和仅包含类型声明的 `src/core/operation.ts`。

矩阵通过后，`codecov` 任务与打包任务并行运行，通过 [GitHub Actions OIDC](https://github.com/codecov/codecov-action#using-oidc) 上传 Node.js 24.x 生成的报告，无需配置 `CODECOV_TOKEN`。只有 `codecov` 任务可请求 OIDC 令牌，Codecov 上传失败不会阻止打包。

其他工作流调用 CI 时，建议在调用任务中显式授予所需权限。

```yaml
jobs:
  verify:
    permissions:
      contents: read
      id-token: write
    uses: ./.github/workflows/ci.yml
```

常规测试限制外网，仅使用注入的传输和本地回环。打包测试在临时目录安装 tarball 和消费端依赖。需真实只读联调时，在完成构建并配置授权测试小店环境变量后手动运行 `pnpm test:live`。它只取证和读取一页商品，不写业务数据。CI 不运行此命令。

## 发布到 npm

[发布工作流](.github/workflows/release.yml) 只在发布 GitHub Release 时运行。单独推送标签或保存草稿不会触发发布。工作流从标签读取版本号，仅修改构建目录中的 `package.json`。检查、构建和安装测试通过后，`publish` 任务通过 OIDC 将已验证的 `.tgz` 发布到 npm。

- 稳定版标签（如 `v1.2.3` 或 `1.2.3`）使用 `latest`。
- 标签含预发布标识（如 `v1.2.3-rc.1`）或在 GitHub 勾选了预发布时，使用 `next`。

首次使用前，在 npm 的 `westore.js` 包设置中配置 [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)。选择 GitHub Actions，仓库填 `iDigimon/westore.js`，工作流文件名填 `release.yml`，环境名留空，允许直接执行 `npm publish`。新建配置后需在两天内完成首次成功发布。无需设置 `NPM_TOKEN`。

如果 npm 上还没有这个包，可先按 [npm 暂存发布指南](https://docs.npmjs.com/staged-publishing/) 初始化。首次暂存新包会公开 `0.0.0-stage` 占位版本。

## 核对范围与差异

架构参考 wecom.js 1.1.2（706e665）。`spec` 按实际凭据将 6 条会员小程序记录归到 `wxa`。请求参数使用协议原名，顶层只接受已声明的业务字段，凭据由客户端管理。嵌套业务对象允许扩展，类型未明确的字段使用 JSON 类型或 `unknown`。

| 累计范围         | 身份记录 | 去重方法 | HTTP 路径 |
| ---------------- | -------: | -------: | --------: |
| 试点 B01         |       14 |       14 |        14 |
| 全部小店 B01–B08 |      302 |      302 |       301 |
| 全部身份 B01–B12 |      477 |      412 |       411 |

对照 2026-12-24 UTC 的微信开发文档快照，按身份核对了 477 条出站记录的 HTTP 动词和路径，以及 71 条回调记录的事件名。4 份代发单、供货单详情文档新增的 `logistics_service.quality_express` 已补入响应类型。371 条允许代调用，106 条在调用凭据提供器之前拦截。41 个有明确翻页规则的方法支持异步迭代。尚未用真实账号验证实际权限、限额、推送开放范围和线上数据差异。

### 离线复核

- `pnpm api:compare /path/to/reference` 读取指定目录下 `tests/fixtures/` 中的 `contracts.jsonl`、`routes.jsonl` 和 `events.jsonl`，比对身份、权限、字段、HTTP 请求和回调模型。自研小程序的普通换证单独验证，不重复计入业务接口。
- `pnpm api:docs /path/to/snapshot` 仅从本地 `doc/store` 目录读取 Markdown。按身份复核首个请求和返回示例中的 JSON 对象。434 份可解析响应全部通过，44 份带事件名的回调样例通过 JSON 解析及转换后的 XML 解析。另有 40 个接口片段不是严格 JSON，7 个回调片段格式不完整或缺少事件名。
- 393 份可解析请求中有 55 份无法直接作为 SDK 参数，涉及空标识、遗漏必填字段、已删除的历史字段、SDK 注入参数及长整数等。命令单独报告这些差异。提交业务请求时请使用实际参数。

### 字段校验说明

- 查询售后列表时，创建时间和更新时间二选一，起止时间必须成对传入。脱敏样例使用创建时间。
- 供货商电子面单取号时可按需传入 `receiver` 和 `return_address`，响应中可能包含 `order_risk_info`。预取号、取号均按身份校验订单号。
- 小店运费模板的字段表把条件包邮详情标为必填，文档示例中省略了该字段。SDK 允许省略该字段，配置条件包邮时请提供详情。

# westore.js 开发指南

## 生成安装包

在仓库根目录使用 Node.js 24 和 `package.json` 指定的 pnpm 版本。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm pack --pack-destination package-output
```

按 [安装说明](README.md#安装) 在应用中安装 `package-output/` 下的 `.tgz` 文件。

## 开发与验证

修改 `spec/B*.jsonl` 及独立的脱敏样例，运行 `pnpm api:generate` 更新类型、路由和接口索引。共享操作的其他身份使用 `use` 引用原操作并按需覆盖字段。回调定义和回复分别维护。生成和测试不依赖其他仓库。

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:types
pnpm api:check
pnpm build
pnpm test:pack
```

常规测试限制外网，仅使用注入的传输和本地回环。打包测试在临时目录安装 tarball 和消费端依赖。需真实只读联调时，在完成构建并配置授权测试小店环境变量后手动运行 `pnpm test:live`。它只取证和读取一页商品，不写业务数据。CI 不运行此命令。

## 核对范围与差异

架构参考 wecom.js 1.1.2（706e665）。接口基线采用 westore-py 0.1.0（412ca86）。`spec` 保留来源 ID，按实际凭据将 6 条会员小程序记录归到 `wxa`。从 Python 迁移时请使用协议原名，移除未声明的顶层字段，并把凭据交给客户端。嵌套业务对象允许扩展，未明确的字段保留 JSON 类型或 unknown。

| 累计范围         | 身份记录 | 去重方法 | HTTP 路径 |
| ---------------- | -------: | -------: | --------: |
| 试点 B01         |       14 |       14 |        14 |
| 全部小店 B01–B08 |      302 |      302 |       301 |
| 全部身份 B01–B12 |      477 |      412 |       411 |

对照 2026-12-24 UTC 的微信开发文档快照，按身份核对了 477 条出站记录的 HTTP 动词和路径，以及 71 条回调记录的事件名。4 份代发单、供货单详情文档新增的 `logistics_service.quality_express` 已补入响应类型。371 条允许代调用，106 条在调用凭据提供器之前拦截。41 个有明确翻页规则的方法支持异步迭代。尚未用真实账号验证实际权限、限额、推送开放范围和线上数据差异。

### 离线复核

- `pnpm api:compare /path/to/westore-py` 读取本地 Python 测试清单，比对身份、权限、字段、HTTP 请求和回调模型。无需运行 Python。自研小程序的普通换证沿用已有协议，单独验证，不重复计入业务接口。
- `pnpm api:docs /path/to/snapshot` 仅从本地 `doc/store` 目录读取 Markdown。按身份复核首个请求和返回示例中的 JSON 对象。434 份可解析响应全部通过，44 份带事件名的回调样例通过 JSON 解析及转换后的 XML 解析。另有 40 个接口片段不是严格 JSON，7 个回调片段格式不完整或缺少事件名。
- 393 份可解析请求中有 55 份无法直接作为 SDK 参数，涉及空标识、遗漏必填字段、已删除的历史字段、SDK 注入参数及长整数等。命令单独报告这些差异。提交业务请求时请使用实际参数。

### 与 Python 清单的差异

- Python 的售后列表脱敏样例为空对象。Node 样例按接口文档补入一对创建时间，保留创建或更新时间二选一的要求。
- 供货商电子面单取号的顶层清单未列出 `receiver`、`return_address` 和 `order_risk_info`。根据取号文档的嵌套字段说明和 Python 共享模型，前两项可按需传入，最后一项为可选响应。预取号、取号均按身份校验订单号。
- 小店运费模板的字段表把条件包邮详情标为必填，文档示例和 Python 模型允许省略。SDK 兼容省略该字段，配置条件包邮时请提供详情。

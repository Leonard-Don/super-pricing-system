# 贡献指南

感谢你对 `super-pricing-system` 的关注。

## 开发流程

1. Fork 本仓库并创建功能分支
2. 安装依赖并确认本地可以启动前后端
3. 完成修改后运行相关测试
4. 提交清晰的 commit message
5. 发起 Pull Request，并说明修改目的与验证方式

## 本地启动

使用 Python 3.13 和 Node.js 22（至少 22.12）。

```bash
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock -r requirements-dev.txt
npm ci --prefix frontend
./scripts/start_system.sh
```

默认启动使用本地任务队列。需要 TimescaleDB、Redis 和 Celery 时，用
`./scripts/start_system.sh --with-infra --with-worker --bootstrap-persistence`。

### 离线验证估值历史

以下命令使用测试中的固定响应，覆盖估值快照保存、WACC 对比、旧快照字段缺失及将选中的两次估值写入研究工作台的请求：

```bash
python -m pytest -q tests/unit/test_valuation_market.py tests/unit/test_quant_lab_valuation.py
npm test --prefix frontend -- src/routes/pricing/__tests__/ValuationLabPage.test.tsx
```

## 建议验证

- 后端改动：`pytest -q tests/unit tests/integration`
- 前端改动：`cd frontend && CI=true npm test -- --watch=false`
- 浏览器链路改动：`cd tests/e2e && npm run verify:current-app`

## 提交建议

- 保持 PR 聚焦，避免混入无关改动
- 如果涉及 UI，请附上截图
- 如果涉及 API，请同步更新文档
- 新功能尽量补充测试

## 问题反馈

欢迎通过 GitHub Issues 提交 Bug、改进建议或功能请求。

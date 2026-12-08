# 本地大模型接入：Ollama + Qwen3

当前工具已经支持通过后端代理调用 OpenAI-compatible Chat Completions 接口。默认配置面向本机 Ollama，不需要在浏览器中填写 API Key。

## 1. 安装并启动 Qwen3

确认 Ollama 已安装后运行：

```bash
ollama list
```

应能看到类似：

```text
qwen3:8b
```

如果尚未拉取模型：

```bash
ollama pull qwen3:8b
```

Ollama 服务默认监听：

```text
http://localhost:11434
```

其 OpenAI-compatible 基础地址为：

```text
http://localhost:11434/v1
```

## 2. 在网页中使用

1. 启动网站：

   ```bash
   npm start
   ```

2. 打开 `http://localhost:3000`。
3. 上传作业或点击“载入示例”。
4. 点击“生成复习计划”。
5. 在“Qwen3 智能校正”区域点击“用 Qwen3 校正分类”。

默认页面配置：

```text
本地服务地址：http://localhost:11434/v1
模型名称：qwen3:8b
```

## 3. 模型返回内容

模型会为每道题返回：

- `type`：题型；
- `conceptIds`：标准知识点 ID；
- `confidence`：0 到 1 的置信度；
- `evidence`：简短中文判断依据。

后端会校验模型返回值：题型必须来自系统内置题型，知识点 ID 必须来自系统知识点目录，避免模型编造无法处理的字段。

## 4. 使用 LM Studio

LM Studio 的默认地址通常是：

```text
http://localhost:1234/v1
```

在页面中填写实际模型名称即可，例如：

```text
qwen3-8b
```

## 5. 使用云端 OpenAI-compatible 服务

云端服务的 API Key 不应该写在浏览器代码或 localStorage 中。请在启动 Node 服务前通过环境变量配置：

PowerShell：

```powershell
$env:LLM_BASE_URL="https://你的服务商/v1"
$env:LLM_MODEL="你的模型名称"
$env:LLM_API_KEY="你的 API Key"
npm start
```

后端支持的环境变量：

| 变量 | 说明 |
|---|---|
| `LLM_BASE_URL` | OpenAI-compatible 服务基础地址 |
| `LLM_MODEL` | 模型名称 |
| `LLM_API_KEY` | 服务端保存的 API Key |

配置环境变量后，页面提交的本地地址不会覆盖服务端配置。

## 6. 模型选择建议

| 使用场景 | 推荐模型 |
|---|---|
| 普通笔记本、低配置设备 | `qwen3:4b` |
| 默认本地分类与题意理解 | `qwen3:8b` |
| 12-16GB 显存，追求更稳分类 | `qwen3:14b` |
| 高等数学专项 | `qwen2.5-math:7b` |
| 编程/数据结构/算法专项 | `qwen2.5-coder:7b` |

当前项目的默认推荐是：

```text
qwen3:8b
```

它在中文理解、数学题、计算机题目、结构化 JSON 输出和本地部署成本之间最均衡。

## 7. 验证

单元测试：

```bash
npm test
```

基础浏览器烟测：

```bash
node scripts/browser-smoke.mjs
```

真实 Qwen3 浏览器烟测：

```bash
node scripts/browser-llm-smoke.mjs
```

Qwen3 浏览器测试会生成：

```text
output/playwright/homework-review-planner-qwen3.png
```

## 8. 隐私说明

- 文件解析仍在浏览器本地完成。
- 使用 Ollama 时，题目文本只发送到本机服务。
- 使用云端模型时，题目文本会发送给对应服务商，应避免上传敏感个人信息。
- API Key 只保存在服务器进程环境变量中，不下发到浏览器。

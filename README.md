# MoMA 接入助手

供北京移动集成部和客户渠道实施人员联调。助手可以嵌在客户的业务页面上，按项目用途推荐可用模型，回答配置问题，并为每次文本连接测试提供回执。

[下载 v0.2.0 ZIP](https://github.com/Baggio200cn/moma-integration-assistant/releases/download/v0.2.0/MoMA-integration-assistant-v0.2.0.zip) · [在 Codespaces 试用](https://codespaces.new/Baggio200cn/moma-integration-assistant)

## 先打开测试页

解压 ZIP，在包含 package.json 的目录使用 Node.js 22 或以上运行以下命令。无需安装第三方依赖。
~~~sh
npm test
npm start
~~~
打开 [本机测试页](http://127.0.0.1:18437/)。Codespaces 用户在 Ports 打开 18437，保持私有可见。选择文本用途、填写项目有权使用的模型 ID 和密钥，点击「测试文本连接」。一次点击只发一次推理，可能计费。密钥随提交清空。在「与接入助手对话」中可重新填写密钥，询问本次错误或模型选择。最近四轮、选中用途和最近测试摘要会随问题送入模型。

## 北京移动集成部 · 接平台

1. 为一个测试项目准备独立进程、状态目录和平台账号。服务默认只监听回环地址。按以下设置启动，然后由平台网关提供已登录的 HTTPS 入口。各项目的路由须由网关根据认证身份授权，隔离状态目录和进程。
2. 对接目录。设置 CATALOG_URL 为按项目授权过滤的 HTTPS 目录接口，可用 CATALOG_TOKEN 提供服务端凭据。每 60 秒读取一次。平台返回其他格式时在集成侧转换为下方结构。status 取 available、retiring、retired。kind 取 text、vision、image、video。
3. 对接推理。TEXT_ENDPOINT 为兼容 Chat Completions 的 HTTPS 接口，默认地址见 server.mjs。PORT 默认 18437。PUBLIC_ORIGIN 填宿主的 HTTPS 源；反向代理保留原始 Host，剥离路径前缀，转发至项目进程，并为所有子路径检查项目授权。
4. 平台验收。使用测试目录先建立基线，再增加一项、标记一项即将下架，等一个轮询周期，核对模型名和日期。发送一次文本测试，用请求 ID 核查平台回执和平台账单。断开目录后检查同步失败提示。用另一项目账号验证不能读取该项目回执。

~~~json
{"models":[{"id":"platform-model-id","kind":"text","status":"available"},{"id":"outgoing-model","kind":"text","status":"retiring","retireAt":"2027-01-31"}]}
~~~

Linux 启动示例（替换域名及文件路径）：
~~~sh
PROJECT_FILE=/etc/moma/customer.json STATE_DIR=/var/lib/moma/customer PORT=18437 PUBLIC_ORIGIN=https://client.example.org CATALOG_URL=https://catalog.example.org/customer/models npm start
~~~

## 客户渠道实施 · 接工作页面

1. 复制 project.example.json，按客户实际架构填写项目名称及各用途的 name、kind、suggest。suggest 可留空，接入授权目录后按能力匹配，由客户核对并手工配置业务系统。驭课十项用途另见 project.yuke.json。用 PROJECT_FILE 选择文件，每个客户单独设 STATE_DIR。
2. 将同源 /moma-assistant/ 映射到该项目助手，保留末尾斜线。在已登录的工作页引入脚本。图标默认收起；脚本就绪后，在宿主核验成功回执的位置发送事件。首次成功展开，手动收起后刷新仍收起，右下角驭课图标可随时打开。选择保存在当前浏览器、当前源和挂载路径下。
~~~html
<script defer src="/moma-assistant/widget.js"></script>
~~~
~~~js
// 放在宿主完成服务商、模型及回执核对后的成功分支。
window.dispatchEvent(new Event('moma:connection-verified'));
~~~
3. 渠道验收。验证失败时应继续收起；验证成功后应展开；关闭、刷新、再次验证应保持收起。点图标打开，测试一次短文本并核对请求模型、返回模型、耗时和用量。再发一轮对话，确认回答与当前任务相关。宿主既有密钥不会自动传入助手。
4. 选择每日或项目结束汇总。报告统计该实例的连接测试；生产业务消费、对话费用和平台正式扣费请按平台账单对账。文本通过只代表该项目该模型的文本连通性。图片和视频用途当前提供配置建议。

## 驭课试点

使用 project.yuke.json，部署助手同源路径后在驭课 Web 构建时设 YUKE_MOMA_ASSISTANT=1。从「模型配置 → MoMA → 验证文本连接」触发。未开通账号可先跑 npm test 检查协议逻辑；真机验收需有额度的项目账号。Arrearage 应由集成部凭请求标识核查项目计费状态。

分发包可独立启动。移动侧如要求平台应用清单、签名、SSO 或正式扣费接口，需对接相应平台规范后验收。

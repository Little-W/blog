# B 站扫码登录 GUI

这是给 Netlify 解析后端使用的本地控制工具。它显示 B 站二维码并轮询登录结果；管理员令牌只保留在当前窗口内，登录 Cookie 不会写入本机。

```bash
python3 -m venv .venv-bili-qr
.venv-bili-qr/bin/python -m pip install -r tools/requirements-bili-qr-gui.txt
.venv-bili-qr/bin/python tools/bili_qr_login_gui.py
```

API 默认填入 `https://blog.yusen.best/api`。输入 Netlify 中配置的 `BILI_PARSER_ADMIN_TOKEN`，点击“生成二维码”，再使用 B 站 App 扫码确认即可。

## 在本机加密并上传至数据仓库

在 `my-website` 目录执行：

```bash
sh tools/start-bili-local-login.sh
```

脚本首次运行时安装二维码界面依赖，并在窗口中要求输入与 Netlify 的 `BILI_SESSION_ENCRYPTION_KEY` 相同的密钥。该密钥保存到 `~/.config/yusen-blog/bili-original-session-key`，文件权限为 `0600`。如需更换密钥，请自行更新该文件及 Netlify 的同名环境变量。

需要 Node.js 和有权读写私有 `Little-W/blog_data` 仓库的 GitHub 凭据。脚本优先使用本地 `BLOG_STATIC_DATA` 环境变量，否则使用 `gh auth login` 配置的登录凭据。扫码后登录会话先在本机加密，再写入私有数据仓库；窗口关闭后本地服务随之退出。线上代码部署完成并使用相同密钥后，线上解析服务才能读取该会话。

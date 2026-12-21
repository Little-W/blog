#!/usr/bin/env python3
"""Scan locally and save an encrypted Bilibili session to blog_data."""

import os
from pathlib import Path
import secrets
import subprocess
import sys
import tkinter as tk
from tkinter import messagebox, simpledialog

from bili_qr_login_gui import BiliLoginApp


ROOT = Path(__file__).resolve().parent.parent
KEY_FILE = Path.home() / '.config' / 'yusen-blog' / 'bili-original-session-key'


def read_key(root):
    if KEY_FILE.exists():
        return KEY_FILE.read_text(encoding='utf-8').strip()
    value = simpledialog.askstring(
        'B 站会话加密密钥',
        '请输入 Netlify 中现有的 BILI_SESSION_ENCRYPTION_KEY。\n密钥不会显示，将仅保存在本机。',
        show='*', parent=root,
    )
    value = value.strip() if value else value
    if not value:
        return None
    if len(value) < 24:
        raise ValueError('加密密钥至少需要 24 个字符。')
    KEY_FILE.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(KEY_FILE, flags, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as out:
        out.write(value + '\n')
    return value


def github_token():
    token = os.environ.get('BLOG_STATIC_DATA', '').strip()
    if token:
        return token
    result = subprocess.run(
        ['gh', 'auth', 'token'], capture_output=True, text=True, check=False,
        env={**os.environ, 'GH_PROMPT_DISABLED': '1'},
    )
    if result.returncode or not result.stdout.strip():
        raise RuntimeError('请先在本机运行 gh auth login，或设置 BLOG_STATIC_DATA 环境变量。')
    return result.stdout.strip()


def main():
    root = tk.Tk()
    root.withdraw()
    backend = None
    try:
        key = read_key(root)
        if not key:
            return
        if len(key) < 24:
            raise ValueError('本地密钥长度不足，请检查密钥文件。')
        env = os.environ.copy()
        env.update({
            'BLOG_STATIC_DATA': github_token(),
            'BILI_SESSION_ENCRYPTION_KEY': key,
            'BILI_PARSER_ADMIN_TOKEN': secrets.token_urlsafe(32),
            'NODE_USE_ENV_PROXY': '1',
        })
        env.pop('BILI_ALLOWED_ORIGIN', None)
        backend = subprocess.Popen(
            ['node', str(ROOT / 'tools' / 'bili-local-backend.mjs')],
            cwd=ROOT, env=env, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
        )
        port = backend.stdout.readline().strip()
        if not port.isdigit():
            raise RuntimeError('无法启动本地扫码服务，请确认已安装 Node.js。')
        os.environ['BILI_PARSER_API'] = f'http://127.0.0.1:{port}/api'
        os.environ['BILI_PARSER_ADMIN_TOKEN'] = env['BILI_PARSER_ADMIN_TOKEN']
        BiliLoginApp(root)
        root.title('B 站扫码登录 · 本地加密上传')
        root.deiconify()
        root.mainloop()
    except Exception as exc:
        messagebox.showerror('无法启动本地扫码上传', str(exc), parent=root)
    finally:
        if backend:
            backend.terminate()
            backend.wait(timeout=5)
        try:
            root.destroy()
        except tk.TclError:
            pass


if __name__ == '__main__':
    main()

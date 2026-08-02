# SSH Remote Server Access via `sshx.py`

## ساختار

یک فایل کوچک پایتون در `/tmp/sshx.py` با paramiko:

```python
import sys, paramiko

HOST = "158.255.74.54"
USER = "root"
PASS = "ETEioun2006"

cmd = sys.argv[1]

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(HOST, username=USER, password=PASS, timeout=30)
stdin, stdout, stderr = client.exec_command(cmd, timeout=300)
out = stdout.read().decode("utf-8", "replace")
err = stderr.read().decode("utf-8", "replace")
status = stdout.channel.recv_exit_status()
print("===STDOUT===")
print(out)
if err.strip():
    print("===STDERR===")
    print(err)
print(f"===EXIT: {status}===")
client.close()
sys.exit(status)
```

## نحوه استفاده

**پیش‌نیاز:** سرور باید `paramiko` داشته باشه (معمولاً `python3-paramiko` روی اوبونتو).
اگه نبود: `sudo apt install python3-paramiko`

### یه دستور ساده

```bash
python3 /tmp/sshx.py "docker ps"
```

### چند دستور با هم (bash chaining)

```bash
python3 /tmp/sshx.py "cd /home/matin/PixelStack-Enterprise && docker compose ps && echo '---' && docker ps"
```

### اجرای یک اسکریپت روی سرور

```bash
python3 /tmp/sshx.py "bash -s" < local-script.sh
```

## مثال‌های متداول

```bash
# لیست کانتینرها
python3 /tmp/sshx.py "docker ps -a --format '{{.Names}}\t{{.Status}}'"

# لاگ کانتینر خاص
python3 /tmp/sshx.py "docker logs pixelstack_custom_api --tail 50 2>&1"

# اجرای دستور داخل کانتینر
python3 /tmp/sshx.py "docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c 'SELECT 1;'"

# دیدن انوایرمنت کانتینر
python3 /tmp/sshx.py "docker inspect --format '{{json .Config.Env}}' pixelstack_custom_api | python3 -m json.tool"

# کپی فایل به سرور
# sshx.py فقط SSH exec داره، برای کپی از SCP استفاده کن:
scp /path/to/local/file root@158.255.74.54:/path/to/remote/dir/

# اجرای دستور با sudo
python3 /tmp/sshx.py "echo '123' | sudo -S docker compose up -d --build"
```

## خروجی

خروجی سه بخش داره:
- `===STDOUT===` — خروجی عادی دستور
- `===STDERR===` — خطاهای stderr
- `===EXIT: N===` — کد خروج (0 = موفق)

## محدودیت‌ها

- **交互ی نیست** — دستورات non-interactive اجرا میشن. اگه پسورد sudo بخواد، باید با `echo 'PASS' | sudo -S` بدی
- **کپی فایل نداره** — فقط remote exec. برای کپی از `scp` یا `rsync` استفاده کن
- **یک اتصال در هر بار** — هر بار اجرا یه connection جدید باز میشه

## نکات امنیتی

- **هرگز پسورد سرور رو توی کامیت یا فایل ذخیره نکن** — فقط در `/tmp/sshx.py` (موقتی) باشه
- اگه پروژه‌های مختلف با سرورهای مختلف داری، `HOST` و `PASS` رو تغییر بده
- برای استفاده دائمی، SSH key authentication رو راه بنداز و paramiko رو کنار بذار

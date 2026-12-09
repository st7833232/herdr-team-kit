import os, pty, sys
# 用假終端機執行指令，看到 [Y/n] 就回答 argv[2]；輸出寫到 argv[1]，環境由 argv[3:] 的 K=V 給，最後一個 -- 之後是指令
out, ans = sys.argv[1], sys.argv[2]
i = sys.argv.index('--'); env = dict(kv.split('=', 1) for kv in sys.argv[3:i]); cmd = sys.argv[i+1:]
pid, fd = pty.fork()
if pid == 0: os.execve(cmd[0], cmd, env)
buf = b''; n = 0
while True:
    try: c = os.read(fd, 4096)
    except OSError: break
    if not c: break
    buf += c
    if buf.count(b'[Y/n]') > n: n += 1; os.write(fd, (ans + '\n').encode())
_, st = os.waitpid(pid, 0)
open(out, 'wb').write(buf.replace(b'\r', b''))
print(os.waitstatus_to_exitcode(st), n)

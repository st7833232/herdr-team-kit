import os, pty, sys, time
# 用假終端機跑 install.sh，看到 [Y/n] 就回答 y；輸出寫到 argv[1]
out, home, stub, kit = sys.argv[1:5]
pid, fd = pty.fork()
if pid == 0:
    os.execve('/bin/bash', ['/bin/bash', kit + '/install.sh'],
              {'HOME': home, 'PATH': stub + ':/usr/bin:/bin', 'TERM': 'dumb'})
buf = b''; answered = 0
while True:
    try: chunk = os.read(fd, 4096)
    except OSError: break
    if not chunk: break
    buf += chunk
    if buf.count(b'[Y/n]') > answered:
        answered += 1; os.write(fd, b'y\n')
_, st = os.waitpid(pid, 0)
open(out, 'wb').write(buf.replace(b'\r', b''))
print('exit', os.waitstatus_to_exitcode(st), 'answered', answered)

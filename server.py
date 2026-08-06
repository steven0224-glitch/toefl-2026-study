# TOEFL 2026 로컬 서버 — no-store 헤더로 앱 업데이트 시 브라우저 캐시 혼선 방지
import http.server, socket, webbrowser, os, sys, urllib.request

os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT = 8801
URL = f'http://localhost:{PORT}/'

# 중복 실행 감지는 bind 가 아니라 HTTP 프로브로 한다.
# (Windows 에선 0.0.0.0 리스너와 127.0.0.1 바인드가 공존 가능해 OSError 가 나지 않는다)
OPEN = '--no-browser' not in sys.argv   # 프리뷰 하네스가 띄울 땐 외부 브라우저를 열지 않는다

def lan_ip():
    # UDP connect 는 패킷을 보내지 않고 라우팅 테이블에서 출구 IP 만 고른다
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return None

try:
    urllib.request.urlopen(URL, timeout=1)
    if OPEN: webbrowser.open(URL)
    print(f'이미 실행 중 → {URL}', flush=True)
    sys.exit(0)
except OSError:
    pass

class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a):  # 콘솔 소음 제거
        pass

# 아이패드 등 같은 와이파이 기기 접속을 위해 전 인터페이스에 바인드.
# 스레드 서버 필수 — 단일 스레드면 브라우저의 투기적(빈) 소켓 하나가
# serve_forever 를 붙잡아 두 번째 기기 요청이 영원히 굶는다.
try:
    srv = http.server.ThreadingHTTPServer(('0.0.0.0', PORT), H)
except OSError:
    if OPEN: webbrowser.open(URL)
    print(f'이미 실행 중 → {URL}', flush=True)
    sys.exit(0)

if OPEN: webbrowser.open(URL)
print(f'TOEFL 2026 → {URL}  (창을 닫거나 Ctrl+C 로 종료)', flush=True)
ip = lan_ip()
if ip:
    print(f'같은 와이파이 기기(아이패드 등)에서 → http://{ip}:{PORT}/', flush=True)
    print('  * 처음 한 번 Windows 방화벽 창이 뜨면 "액세스 허용"을 누르세요.', flush=True)
    print('  * 녹음·음성인식은 이 PC(localhost)에서만 동작합니다. 나머지는 전부 사용 가능.', flush=True)
try:
    srv.serve_forever()
except KeyboardInterrupt:
    pass

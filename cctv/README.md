# 홈 CCTV
한 기기=카메라, 다른 기기=뷰어. WebRTC(영상은 기기끼리 직접 전송) + WebSocket 시그널링.

## 로컬 실행
npm install && npm start  → http://localhost:3000
(카메라는 HTTPS 또는 localhost에서만 동작)

## 배포
Node 18+ 서버를 지원하는 곳(Render, Railway, Fly.io 등)에 올리면 HTTPS가 자동 적용됩니다.
Build: npm install / Start: npm start

## 선택: TURN (망 때문에 연결 안 될 때)
환경변수 TURN_URL (예: turn:turn.example.com:3478,turns:turn.example.com:5349),
TURN_USER, TURN_PASS 설정.

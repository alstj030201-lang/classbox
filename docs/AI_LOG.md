# AI 활용 기록

## 작업 메모 (시간순)
- [12/8 설치] Claude Code 설치 후 claude 명령어를 인식하지 못함 → 설치 경로(C:\Users\USER\.local\bin)가 PATH에 없어서였음 → 사용자 PATH에 추가해 해결
- [12/8 프로젝트 생성] npx 실행 시 PowerShell 실행 정책 오류 → 현재 사용자 범위에서 RemoteSigned로 변경해 해결
- [12/8 프로젝트 생성] create-next-app이 Next.js 16으로 설치되며 AGENTS.md가 자동 생성됨 → CLAUDE.md 첫 줄에 @AGENTS.md를 넣고, Next 16 변경점(proxy.ts, Cache Components)을 기술 스택에 직접 추가함
- [12/8 파일 생성] VS Code가 선택된 폴더 안에 새 파일을 만들어 .claude 구조가 중첩됨 → 잘못된 폴더를 지우고 루트를 선택한 상태에서 다시 생성
- [12/8 테스트] CLAUDE.md 인식 확인: 규칙 3가지(정답·점수 서버 처리, API 작성 순서, 초등학생 눈높이)를 정확히 요약함
- [12/8 테스트] 안내받은 /agents 명령이 현재 버전(v2.1.339)에서 제거되어 /list-agents로 대체함
- [12/8 훅 테스트] page.tsx에 주석 추가를 시켰는데 edit-log.md가 생기지 않음 → /hooks로 확인하니 훅은 정상 등록 → 원인은 Claude가 Edit 도구 대신 셸 명령으로 파일을 수정한 것 → Edit 도구를 쓰라고 명시해 다시 요청
→ Edit 도구로 다시 수정하자 .claude/logs/edit-log.md가 생성되어 훅 작동 확인
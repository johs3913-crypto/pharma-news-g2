# 제약·바이오 브리핑 (Even G2)

매일 오전 11시(한국 시간)에 뉴스를 모아 안경과 휴대폰에 보여주는 앱입니다.

## 실행

```powershell
npm start      # 빌드 후 서버 실행. 켜 두면 매일 11시에 자동 수집
npm run sim    # 다른 창에서: PC 시뮬레이터
npm run qr     # 다른 창에서: 실제 안경용 QR 코드 (PC와 휴대폰이 같은 와이파이)
```

PC가 11시에 꺼져 있었다면 다음에 `npm start`를 실행할 때 바로 수집합니다.
지금 바로 새로 모으려면 `npm run collect`를 실행하세요.

## GitHub에서 자동 실행 (PC가 꺼져 있어도 됨)

`.github/workflows/daily-news.yml`이 매일 10:40(한국 시간)에 뉴스를 모아 GitHub Pages에 올립니다.
10:52에 예비로 한 번 더 실행합니다.

1. GitHub에 공개 저장소를 만들고 이 폴더를 `main` 브랜치로 올립니다.
2. 저장소의 Settings → Pages → Source를 **GitHub Actions**로 바꿉니다.
3. Actions → Daily news → **Run workflow**로 첫 실행을 합니다.
4. `npx evenhub qr --url https://<아이디>.github.io/<저장소>/`로 안경용 QR 코드를 만듭니다.

예약 실행은 GitHub 사정에 따라 늦어질 수 있습니다. 공개 저장소에 60일 동안 활동이 없으면
예약이 자동으로 꺼지므로, 실행할 때마다 `last-run.txt`에 시각을 커밋해 이를 막습니다.

## 안경 조작

| 동작 | 분야 목록 | 기사 |
| --- | --- | --- |
| 스크롤 | 분야 이동 | 이전/다음 기사 |
| 탭 | 분야 열기 | 다음 기사 |
| 두 번 탭 | 앱 종료 | 목록으로 |

## 바꾸기

분야, 검색어, 출처, 기사 수는 모두 `scripts/config.mjs`에 있습니다.

## 알아둘 점

- 제목과 요약문이 모두 있는 기사만 싣습니다. 출처는 전문지 RSS와 빙 뉴스 RSS입니다.
- 뉴스 RSS는 대체로 개인적·비상업적 이용만 허용하므로, 앱을 공개 배포하려면 이용 조건을 확인하세요.
- 안경용 설치 파일은 `npm run pack:app`으로 만듭니다. 올리기 전에 `app.json`의 `version`을 높이세요.

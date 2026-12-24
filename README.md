# Hexle

바다 위에 육각 타일을 붙여 섬을 키우고, 바닷속까지 꾸미는 3D 웹 게임. Three.js + Vite.

**데모**: https://leepillwoo.github.io/Hexle/

## 조작
- 휠 줌 · 좌클릭 드래그 회전 · 우클릭 드래그 이동
- `D` 잠수/수면 · `G` 육각 그리드·영역 경계선 · `M` 소리 켜기/끄기 · `Esc` 선택 취소
- 소리는 첫 클릭 뒤 켜진다. 가까이 줌인하면 주변 타일·물·동물에 맞는 소리, 멀리서는 바람과 먼바다만
- 확대하면 마을이 살아난다. 주민마다 집과 일이 있어 아침에 나와 일하고, 점심에 쉬고, 밤이면 집에 돌아간다. 주민을 누르면 지금 하는 일을 알려 준다
- `⚡ 힘` 카드로 신이 된다: 번개(불이 나면 주민들이 우물물로 끈다) · 홍수(지붕으로 피했다가 진흙을 치운다) · 비(불 끄기) · 햇살(빨리 회복, 비 온 뒤엔 무지개). 피해는 시간이 지나면 모두 되돌아온다
- 왼쪽 위 사칙연산 문제를 맞히면 타일·아이템 카드를 한 장씩, 힘 카드를 자릿수만큼 얻는다 (연산·자릿수는 패널에서 선택). 틀리면 푸는 방법을 알려 준다
- 오른쪽 위 목표를 이루면 카드 석 장 중 하나를 고른다. 목표를 누르면 섬 도감이 열린다
- 카드를 고른 뒤 지형을 클릭해 배치 · 합성: 두 장 → 가장 적게 가진 종류 중 하나
- `Z` 되돌리기 · `H` 창을 치우고 구경 · `X` 지우기(카드로 돌아옴) · 초기화는 확인 창을 거친다 · 진행 상황은 브라우저에 저장

## 개발
```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
node src/core/hex.check.ts   # 좌표 수학 자체 검사
node src/core/quiz.check.ts  # 문제 생성기 자체 검사
node src/game/goals.check.ts # 섬 도감 목표 자체 검사
npm run check                # 개발 서버를 띄운 채로: 헤드리스 크롬 자동 점검 + 스크린샷
```

## 구조
```
src/
  core/    hex.ts, noise.ts              좌표·노이즈·난수
  world/   terrain.ts, water.ts, sky.ts, overlay.ts, clock.ts(낮밤), powers.ts(신의 힘)
  tiles/   kinds.ts, models.ts, land.ts, sea.ts, index.ts   타일 정의·장식 생성
  items/   kinds.ts, models.ts, index.ts 생물·장식 아이템
  render/  camera.ts, postfx.ts          카메라(잠수)·수중 후처리
  ui/      inventory.ts, hud.ts, placement.ts, quiz.ts, rewards.ts
  game/    state.ts, save.ts, goals.ts, progress.ts   섬 상태·저장·도감 목표
  main.ts
```

# Hexle 작업 안내

바다 위에 육각 타일로 섬을 키우고 바닷속까지 꾸미는 3D 웹 게임. Three.js + Vite + TypeScript, 서버·음원·모델 파일 없이 전부 코드로 만든다.

## 실행과 점검
- `npm ci` → `npm run dev`(5173) · `npm run build`(타입 검사 포함)
- `node src/core/hex.check.ts` · `node src/core/quiz.check.ts` · `node src/game/goals.check.ts`: 화면 없이 도는 검사
- 개발 서버를 띄운 채 `npm run check`: 헤드리스 크롬으로 배치·저장·잠수·모바일을 훑고 스크린샷을 남긴다. 크롬이 다른 곳에 있으면 `CHROME` 환경 변수로 알려 준다
- `src/main.ts` 의 카메라 이동이나 `render/camera.ts` 를 고쳤으면 개발 서버를 띄운 채 `GPU=d3d11 node scripts/dive.check.mjs`: 어디서 잠수해도 바다에 닿는지, 도중에 만져도 단추와 화면이 맞는지 본다
- 개발 서버에서만 `window.hexle` 핸들이 있다 (상태 보기·자동 점검용)

## 배포
main 에 push(PR 합치기 포함)하면 `.github/workflows/deploy.yml` 이 공개 데모를 바로 갱신한다. 다른 브랜치 push 는 배포되지 않는다.

## 구조에서 알아 둘 것
- 섬의 진실은 `game/state.ts` 의 `cells` 와 `items`. 칸이 바뀌면 `refresh()` 가 지형(바뀐 둘레만)과 장식(전부)을 다시 만들고 `onRebuild` 로 알린다
- 같은 종류가 이어진 묶음이 클수록 볼거리가 열린다(`tiles/land.ts`, `extras.ts`, `sea.ts`). 조건 칸 수를 바꾸면 `game/goals.ts` 의 도감 목표도 맞춘다
- 생활 장면(`tiles/life.ts`)은 가까이 볼 때 한 곳만 만든다. 새 타일을 넣으면 `SCENES` 에도 장면을 넣는다
- 주민의 하루는 `life.ts` 의 `villageScene` 이 정한다: `plan`(시간표) → `choose`(급한 일 먼저: 불 끄기, 고치기, 비 피하기, 하루 일과) → `arrive`. 장면은 확대했을 때만 있으므로, 멀리 있을 때도 불과 피해는 `powers.ts` 가 스스로 끝낸다
- 신의 힘(`world/powers.ts`)은 플레이어가 쓸 때만 일어난다. 피해는 저장하지 않고 반드시 되돌아온다. 주민이 다치는 표현은 넣지 않는다
- 셰이더는 내장 그래픽이 기준이다. 지형·물의 `fbm` 은 그 재료가 보이는 곳에서만 부른다. 실시간 광원을 껐다 켜면 모든 재질이 다시 컴파일되니 스프라이트로 빛을 낸다
- 바위의 각진 면은 `world/terrain.ts` 의 `facet` 이 위치로 구한다. 화면 미분(`dFdx`)으로 되돌리면 삼각형 경계에 흰 점이 생긴다
- 모델은 `tiles/shape.ts` 의 `hull`·`post`·`body` 로 각진 면을 만든다. 주민 `people.ts`, 집 `house.ts`(그을린·덧댄 모습 포함), 활엽수 `trees.ts`, 마을 가운데 `square.ts`, 성·피라미드·등대·야자수·바위 `landmarks.ts`, 용궁·난파선·유적 `seamarks.ts`. 관절 있는 동물은 `items/beasts.ts`(땅)·`birds.ts`·`swimmers.ts`(물)에 있고 `rigs.ts` 가 모은다. 뼈대와 걸음은 `rigkit.ts`. 피해 입은 집은 `world/ruins.ts` 가 잠시 갈아 끼운다
- 여러 번 그리는 모델은 안 보이는 면을 `cut` 으로 빼고, 무거우면 `withShade` 로 그림자용 단순 모양을 붙인다
- 같은 모양은 `batch()`(InstancedMesh)로 묶는다. 드로우콜이 곧 속도다

## 지킬 점
- 저장(`localStorage` 의 `hexle.save.v1`)은 그대로 이어져야 한다. 필드는 선택으로만 더하고, 섹션 id(`landTiles` 등)와 종류 이름은 바꾸지 않는다
- 사칙연산은 아이와 함께 하는 부분이다. 틀려도 벌을 주거나 모은 것을 빼앗지 않는다
- 화면은 `index.html` 의 `.panel`, `.card`, `button` 과 양피지 색을 다시 쓴다. 새 버튼은 작은 보조 버튼을 기본으로 한다
- 폭 390 휴대폰과 내장 그래픽 노트북에서도 확인한다

# 소등

불을 끄고 몰래 움직이는 탑다운 잠입 게임입니다. PC 브라우저와 안드로이드 휴대폰에서 실행됩니다. 플레이어의 눈에 보이는 곳만 화면에 나타나므로 벽 뒤와 등 뒤의 적은 보이지 않습니다.

플레이 주소: <https://lights-out-ops.vercel.app/>

- 튜토리얼: 이동, 조준, 암살, 야간투시경, 섬광탄 연습
- 임무 1 항만 창고 침투: 통신실의 기폭 장치를 해제하고 남쪽 부두로 탈출
- 임무 2 해안 별장 구출: 방 3곳 중 한 곳에 갇힌 기술자를 찾아 보트로 탈출

![별장 마당에서 적을 쏘는 플레이 화면](docs/play.webp)

![목표까지 가는 길을 점선으로 표시한 큰 지도](docs/map.webp)

![섬광탄을 던질 위치를 정하는 튜토리얼 화면](docs/tutorial.webp)

## 조작

| 동작 | 키보드와 마우스 | 터치 |
|---|---|---|
| 이동 | WASD | 왼쪽 화면 밀기 |
| 달리기 | Shift를 누른 채 이동 | 왼쪽 화면을 끝까지 밀기 |
| 조준 | 마우스 오른쪽 버튼 | 오른쪽 화면 끌기 |
| 발사 | 마우스 왼쪽 버튼 | 오른쪽 화면 탭 |
| 연사 | 마우스 왼쪽 버튼 누르고 있기 | 오른쪽 화면 누르고 있기 |
| 앉기 | C | 앉기 버튼 |
| 문, 암살, 해제 | E, F | 화면에 나타나는 버튼 |
| 장비 던지기 | G나 H를 누른 채 마우스로 위치를 정하고 떼기 | 장비 버튼을 던질 위치까지 끌었다가 놓기 |
| 구급낭 | 장비가 놓인 G나 H | 구급낭 버튼 |
| 무기 교체 | Q | 무기 표시 탭 |
| 재장전 | R | 재장전 버튼 |
| 야간투시경 | N | 야간투시경 버튼 |
| 큰 지도 | M | 작은 지도 탭 |
| 일시 정지 | Esc, P | 일시 정지 버튼 |

## 실행

Node.js 22.12 이상이 필요합니다.

```bash
npm install
npm run dev
```

브라우저에서 <http://127.0.0.1:8842>를 엽니다.

```bash
npm test        # 테스트
npm run build   # 타입 검사 뒤 dist 폴더에 웹 버전 빌드
```

## APK 빌드

Gradle 없이 Android SDK 도구로 빌드합니다. JDK 17 이상, Android SDK의 `build-tools;36.1.0`과 `platforms;android-36`이 필요합니다. SDK와 JDK의 위치가 다르면 `ANDROID_SDK_ROOT`와 `JAVA_HOME`으로 지정합니다.

```bash
android/build.sh debug     # android/build/lights-out-debug.apk
android/build.sh release   # android/build/lights-out-release.apk
```

처음 빌드하면 서명 키가 프로젝트 밖의 `$HOME/.config/lights-out-ops` 폴더에 만들어집니다. 키를 잃으면 이미 설치한 앱을 업데이트할 수 없습니다.

## 폴더 구조

```text
src/sim      게임 규칙, 지도, 적의 행동, 길 찾기 (화면 없이 테스트 가능)
src/render   캔버스 그리기, 빛과 시야
src/ui       상태판, 지도, 메뉴
src/input    키보드, 마우스, 터치
src/audio    소리 재생
public       효과음, 배경음악, 글꼴
android      안드로이드 앱
tests        테스트
docs         소리 출처, 스크린샷
```

## 라이선스

- 코드: [MIT](LICENSE)
- 소리: [소리 출처와 라이선스](docs/audio-credits.md)에 적은 CC0 등 각 출처의 조건
- 글꼴: [Galmuri](https://github.com/quiple/galmuri), [SIL Open Font License 1.1](public/fonts/ofl.md)

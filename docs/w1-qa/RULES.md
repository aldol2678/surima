# 빌드와 기존 규칙 회귀

[인계 패킷 QA](https://github.com/aldol2678/surima/blob/53cb9de8ab200dfc1e34cc20ef2d2797803ffef4/docs/world-expansion/QA.md) · [재현 방법](README.md)

## 기준과 빌드

- 2026-12-30 00:36 UTC에 운영 루트의 필드 리비전과 압축 해제 후 HTML을 확인했다. #81을 포함한 원격 필드 `0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad`와 바이트가 같았다. 패킷의 고정 관측 JSON도 재현했다. [응답과 해시](evidence/baseline.log) · [관측값](evidence/baseline.json)
- 최종 게임 구현 `b057a2058e87fe12b424241e01b742e2d3b10c83`의 별도 작업 트리에서 npm ci, 타입 검사, 스크립트 내장, Rust 57개, WASM과 HTML 일치, 웹 출력을 확인했다. 작업 트리 변경은 0건이었다. 기존 Rust의 미사용 radius 경고가 남았다. [전체 로그](evidence/clean.log)
- HTML 사본 3,742,516 B, 매니페스트, 헤더 설정과 해시 자산 260개를 두 번 생성했다. 263개 파일의 경로와 바이트가 같았다. 원본 WebP 234개와 시간값, MP3 12개와 음악 파일 6개, WASM이 일치했다. 아이콘 7개는 원본을 두고 웹 사본에서 160px로 줄였다. [별도 출력 검증](evidence/build-web.log)
- [CI와 같은 Node 22.23.5에서 다시 수행한 출력 검증](evidence/rules/node22/build-web.log)도 통과했다. Node 24.22.3과 HTML·매니페스트 해시, 버전, gzip 크기, 디코딩·교체·롤백 검증 결과가 모두 일치했다.
- 교체 도구의 후속 변경 `a20f349`에서 목록 누락, 재생 시간 변경, 버전·원본 불일치, 파일 손상을 모두 거부했다. 교체 도구는 이미 생성된 파일을 검사한다. 이후 PC 진입 중 포인터 잠금 시점도 수정했다. [입력 문제 재현과 조치](evidence/preflight/README.md)와 [첫 빌드](evidence/preflight/build-web.log)를 따로 보존했다.

## 규칙 시험

| 조건 | 전체 파일 | 패킷 지정 11개 | 실패 |
|---|---:|---:|---|
| [최종 게임 GitHub CI, Node 22](evidence/ci.log) | 45/45 | 11/11 | 없음 |
| [초기 구현 로컬, 예비 브라우저 병행·낮은 CPU 우선순위](evidence/rules/with-browser.log.gz) | 43/45 | 10/11 | route, sense-map |
| [초기 구현 로컬, 브라우저 중지](evidence/preflight/isolated.log.gz) | 44/45 | 10/11 | route |
| [최종 게임 로컬, Node 24.22.3, 브라우저 중지·기본 우선순위](evidence/rules/isolated.log) | 44/45 | 10/11 | route |
| [최종 게임 로컬, CI와 같은 Node 22.23.5, 브라우저 중지](evidence/rules/node22/unit.log.gz) | 44/45 | 10/11 | route |

필수 파일은 world, route, field, dig, forest-f06, forest-boss, forest-loot, forest-journey, chain, terrain, reward-recovery이다. 파일을 삭제하거나 통과 기준을 바꾸지 않았다. [GitHub 실행](https://github.com/aldol2678/surima/actions/runs/52658305027/job/162960030442)은 최종 게임 구현을 검사했다. [초기 구현 CI](evidence/preflight/ci.log)에서도 45개가 통과했다. [과거 M4·M5 검증기](evidence/rules/field-history.log)는 고정 기준 작업 트리에서만 실행했다. 그 수치를 W1 실측에 쓰지 않았다.

### 로컬 길찾기 시간 초과

`node docs/route.test.mts`의 땅 조사 기준이 400ms다. 초기 구현 `8ccdf93`은 브라우저와 겹쳐 실행했을 때 1,219ms, 단독 회귀에서 664ms였다. 최종 구현 `b057a20`은 단독 회귀 716ms, CI 119ms였다. 추가로 같은 환경에서 두 작업 트리의 시험을 매번 새 프로세스로 홀수 회차 AB, 짝수 회차 BA 순으로 20회씩 교차했다. 교차 시험 후보는 초기 구현이며 시험 파일과 field, minimap, route 규칙 소스의 해시는 필드·초기·최종 모두 같다. 최종 구현에서 달라진 게임 파일은 포인터 잠금 시점을 조정한 index.html뿐이다.

| 빌드 | 400ms 이내 | 땅 중앙값 / p95 (ms) | 목적지 중앙값 / p95 (ms) |
|---|---:|---:|---:|
| 필드 A | 0/20 | 492.5 / 627 | 11.8 / 18.6 |
| W1 초기 B | 0/20 | 484 / 747 | 11.6 / 19.9 |

[Node 24 교차 측정 행](evidence/rules/route.tsv) · [전체 출력과 해시](evidence/rules/route.log.gz)

CI에서 사용한 Node 22.23.5로도 최종 구현과 필드를 비교했다. 두 쪽 모두 브라우저 없이 같은 방식으로 측정했다. 단독 회귀에서 최종 구현의 땅 조사는 563ms였다.

| 빌드 | 400ms 이내 | 땅 중앙값 / p95 (ms) | 목적지 중앙값 / p95 (ms) |
|---|---:|---:|---:|
| 필드 A | 0/20 | 670.5 / 1,070 | 14.85 / 28.6 |
| W1 최종 B | 0/20 | 668.5 / 1,068 | 16.95 / 26.8 |

[Node 22 교차 측정 행](evidence/rules/node22/route.tsv) · [전체 출력과 해시](evidence/rules/node22/route.log.gz)

경로 연결과 장애물 회피 등 기능 검사는 통과했다. 초기 구현에서 길었던 땅 조사 p95는 Node 22의 최종 비교에서는 비슷했다. 버전과 시점이 다른 두 묶음의 수치를 합치지 않는다. 같은 Node로도 로컬과 CI의 성공 여부가 갈리므로 원인을 런타임 버전으로 단정할 수 없다. 두 교차 검사에서 공통으로 시간 제한을 넘긴 로컬 실패로 분리해 둔다.

### 감지 지도

`node docs/sense-map.test.mts`에서 적 33마리 감지의 p99 기준은 0.3ms다. 브라우저 실행과 겹친 예비 검사에서 0.8576ms로 실패했다. 단독 실행에서는 [필드 0.0623ms](evidence/rules/field-sense.log), [초기 후보 0.0372ms](evidence/preflight/isolated.log.gz), [최종 후보 0.1103ms](evidence/rules/isolated.log)로 모두 통과했다.

Node 22.23.5 단독 실행에서도 [필드 0.0348ms](evidence/rules/node22/field-sense.log), [최종 후보 0.0356ms](evidence/rules/node22/unit.log.gz)로 통과했다.

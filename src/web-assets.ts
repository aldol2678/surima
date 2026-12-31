/* 웹 사본만 해시 자산을 사용한다. 재검증된 HTML 안에 그 버전의 경로가 모두 있다.
   별도 manifest를 나중에 읽으면 열린 탭에서 신구 버전이 섞일 수 있다. */
type WebConfig = { version: string; music: Record<string,string> };
const tag = typeof document !== 'undefined' && document.getElementById?.('web-assets');
const config: WebConfig | null = tag ? JSON.parse(tag.textContent!) : null;

type RequestOptions = { controller?: AbortController; retry?: boolean };

// 메인 스레드가 오래 막혀 있으면 이미 받은 응답도 타이머보다 늦게 처리될 수 있다.
// 한 번에 한 초씩만 세어 그동안 수신 작업이 실행될 기회를 보장한다.
function timeout(controller: AbortController, seconds: number) {
  function tick() {
    if (--seconds <= 0) controller.abort();
    else timer = setTimeout(tick, 1000);
  }
  let timer = setTimeout(tick, 1000);
  return () => clearTimeout(timer);
}

// HTML 폴백(200)과 잘못 캐시된 파일도 거부한다. 요청부터 본문 수신까지 시간을 제한한다.
async function bytes(url: string, mime: string, {controller = new AbortController(), retry}: RequestOptions = {}): Promise<ArrayBuffer> {
  const digest = /\/([a-f0-9]{64})\.\w+$/.exec(url)?.[1];
  if (!digest) throw Error('잘못된 자산 경로');
  const integrity = 'sha256-' + btoa(digest.match(/../g)!.map(x => String.fromCharCode(parseInt(x,16))).join(''));
  const cancel = timeout(controller, mime === 'application/wasm' ? 30 : 12);
  try {
    const res = await fetch(url,{signal:controller.signal, integrity, cache: retry ? 'reload' : 'default'});
    if (!res.ok || res.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== mime) {
      controller.abort();
      throw Error(url + ' HTTP ' + res.status + ' ' + res.headers.get('content-type'));
    }
    return await res.arrayBuffer();
  } finally { cancel(); }
}

async function image(url: string, {keepURL, ...options}: RequestOptions & {keepURL?: boolean} = {}): Promise<HTMLImageElement> {
  const raw = await bytes(url,'image/webp',options);
  const img = new Image();
  const src = URL.createObjectURL(new Blob([raw],{type:'image/webp'}));
  try {
    img.src = src;
    await img.decode();
    return img;
  } catch (error) {
    keepURL = false;
    throw error;
  } finally { if (!keepURL) URL.revokeObjectURL(src); }
}

function physics(url: string) {
  // 물리 오류 화면의 '다시 시도'는 reload다. 잘못된 200 응답이 남아도 복구한다.
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return bytes(url,'application/wasm',{retry:nav?.type === 'reload'});
}

export default {enabled: !!config, music: config?.music, bytes, image, physics};

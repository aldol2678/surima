// 요청 시각은 NavigationStart 기준 CDP 단조 시계. 헤더를 포함한 실제 수신량과 압축 본문을 분리한다.
export async function trace(cdp, server) {
  const requests = new Map();
  let zero;
  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');
  const time = t => Math.round(10000 * (t - zero)) / 10;
  cdp.on('Network.requestWillBeSent', ({requestId:id, request:{url}, type, timestamp}) => {
    if (!url.startsWith(server.url)) return; // data:, blob:은 네트워크 비용이 없다
    if (type === 'Document') zero = timestamp;
    const path = url.slice(server.url.length).split('?')[0] || 'index.html';
    requests.set(id, {path, start:time(timestamp), body:0, wire:0});
  });
  cdp.on('Network.requestServedFromCache', ({requestId:id}) => {
    const q = requests.get(id);
    if (q) q.cached = true;
  });
  cdp.on('Network.responseReceivedExtraInfo', ({requestId:id,statusCode}) => {
    const q = requests.get(id);
    if (q) q.status = statusCode; // 304는 responseReceived에서 200으로 보인다
  });
  cdp.on('Network.responseReceived', ({requestId:id,response:r}) => {
    const q = requests.get(id);
    if (!q) return;
    q.status ??= r.status;
    q.cached ||= r.fromDiskCache || r.fromPrefetchCache || false;
    q.size = Number(r.headers['Content-Length'] ?? r.headers['content-length']);
    if (q.path === 'index.html') {
      q.encoding = r.headers['Content-Encoding'] ?? r.headers['content-encoding'];
      q.policy = r.headers['Cache-Control'] ?? r.headers['cache-control'];
    }
  });
  cdp.on('Network.loadingFinished', ({requestId:id,timestamp,encodedDataLength}) => {
    const q = requests.get(id);
    if (!q) return;
    q.end = time(timestamp);
    q.wire = encodedDataLength;
    if (q.status === 304 || q.cached || !q.wire) return;
    q.body = q.size;
  });
  cdp.on('Network.loadingFailed', ({requestId:id,timestamp,errorText}) => {
    const q = requests.get(id);
    if (q) Object.assign(q,{end:time(timestamp),error:errorText});
  });
  // NavigationStart와 요청 시각은 같은 CDP 단조 시계다. 두 시점의 차이를 보정한다.
  return (navigationStart = zero) => {
    const adjust = ms => ms == null ? ms : Math.round((ms + 1000*(zero-navigationStart))*10)/10;
    return [...requests.values()].map(q => ({...q,start:adjust(q.start),end:adjust(q.end),
      body:q.status===304 || q.cached ? 0 : q.body}));
  };
}

export function totals(requests, at) {
  const rows = requests.filter(r => r.start <= at);
  const late = rows.filter(r => r.end == null || r.end > at);
  const sum = (list,k) => list.reduce((n,r) => n+r[k],0);
  return {
    n:rows.length, body:sum(rows,'body'), wire:sum(rows,'wire'),
    late:late.length, lateBody:sum(late,'body'),
    cached:rows.filter(r => r.status === 304 || r.cached).length,
    retries:rows.length - new Set(rows.map(r => r.path)).size,
    errors:rows.filter(r => r.error || r.status>=400 || r.end == null).length
  };
}

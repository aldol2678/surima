// node tools/preview-modes.js <출력 파일> — 본편과 같은 디렉터리에 두면 music/도 함께 쓴다.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const source = path.resolve(__dirname, '../index.html');
function buildPreview(html = fs.readFileSync(source, 'utf8')) {
  function section(name, content) {
    const start = '    <!-- ' + name + ' -->', end = '    <!-- /' + name + ' -->';
    const a = html.indexOf(start), b = html.indexOf(end);
    if (a < 0 || b <= a || html.lastIndexOf(start) !== a || html.lastIndexOf(end) !== b)
      throw Error('본편의 구간 확인 필요: ' + name);
    html = html.slice(0,a) + content + html.slice(b + end.length);
  }
  // 숲이 포함된 본편에서 만들어도 별도 시험판은 기존 지역과 지도 범위를 쓴다.
  html = html.replace('<meta name="surima-region" content="forest-f06">', '');
  section('guide-button', '    <button type="button" id="sr-pick" aria-haspopup="dialog" aria-controls="sr-dialog" aria-label="모드 선택"></button>');
  section('field-guide', fs.readFileSync(path.join(__dirname,'modes.html'),'utf8').trimEnd());
  html = html.replace('<head>', '<head>\n    <meta name="robots" content="noindex,nofollow">\n    <meta name="surima-preview" content="modes">')
             .replace('<title>수리마 Surima</title>', '<title>수리마 · 모드 프리뷰</title>');
  // 같은 주소 아래에서 시험해도 설정, 지도, 제작, 불러오기 백업을 본편과 공유하지 않는다.
  const separate = s => s.replaceAll('wizard-sandbox:', 'surima-modes:');
  return separate(html).replace(/(src="data:application\/javascript;base64,)([A-Za-z0-9+/=]+)"/g, (tag, prefix, code) => {
    const script = Buffer.from(code, 'base64').toString('utf8');
    return script.includes('wizard-sandbox:') ? prefix + Buffer.from(separate(script)).toString('base64') + '"' : tag;
  });
}
module.exports = buildPreview;
if (require.main === module) {
  if (!process.argv[2]) throw Error('모드 프리뷰를 저장할 새 HTML 파일을 지정해 주세요.');
  fs.writeFileSync(process.argv[2], buildPreview(), {flag:'wx'});
}

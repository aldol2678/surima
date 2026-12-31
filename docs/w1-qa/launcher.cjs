// 기존 Playwright 시험과 새 HTTP 시험은 같은 Chromium과 렌더러로 실행할 수 있다.
module.exports = function optionsForBrowser(options = {}) {
  const mesa = process.env.QA_GL === 'mesa';
  const args = (options.args || []).filter(a => !mesa || !/^--use-(angle|gl)=/.test(a));
  const gl = mesa
    ? ['--use-gl=angle','--use-angle=gl','--ozone-platform=x11','--ignore-gpu-blocklist']
    : ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  return {
    ...options, executablePath:process.env.QA_CHROMIUM || options.executablePath,
    headless:mesa ? false : options.headless,
    args:[...new Set([...args,...gl,'--disable-gpu-compositing','--enable-precise-memory-info'])]
  };
};

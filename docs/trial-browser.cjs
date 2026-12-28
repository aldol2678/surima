// Keep WebGL available and composite the UI in software on headless Linux.
module.exports=()=>require('playwright').chromium.launch({
  executablePath:process.env.QA_CHROMIUM,
  args:['--no-sandbox','--disable-gpu-compositing','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});

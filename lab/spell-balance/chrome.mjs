// --import for the repository's existing e2e suites with an installed Chrome.
import B from '../../docs/invasion.bot.js'
const launch = B.launch, open = B.open
if (process.env.CHROME_PATH) B.launch = () => launch(process.env.CHROME_PATH)
if (process.env.BALANCE_VP) {
  const [width,height] = process.env.BALANCE_VP.split('x').map(Number)
  B.open = (browser,url,o) => open(browser,url,{...o,vp:{width,height}})
}

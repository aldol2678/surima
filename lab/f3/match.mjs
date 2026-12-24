import { withPage } from './page.mjs'
import { presets } from './base.mjs'
import { installMeter } from './meter.mjs'
import { installPolicy } from './policy.mjs'
import { fight } from './fight.mjs'

export const match = (browser, url, job, options = {}) => withPage(browser, url, async page => {
  if (!options.reference) await page.evaluate(installMeter)
  if (!options.replay) await page.evaluate(installPolicy)
  return page.evaluate(fight, { job, changes: presets[job.preset], ...options })
})

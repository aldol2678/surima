// 일부 기존 시험은 executablePath를 받지 않는다. 시험 본문과 페이지에는 손대지 않는다.
const {chromium} = require('playwright');
const launch = chromium.launch.bind(chromium);
const optionsForBrowser = require('./launcher.cjs');
chromium.launch = (options) => launch(optionsForBrowser(options));

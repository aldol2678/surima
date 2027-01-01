"""브라우저에서 설계 계산기를 검사한다. 실제 게임과 저장 파일은 열지 않는다."""
import argparse
import math
from pathlib import Path

from playwright.sync_api import sync_playwright

PAGE = Path(__file__).with_name("SURIMA-Flight-Design.html").resolve().as_uri()
CASES = [
    (63.8, "도착 가능"),
    (137, "이 경로는 마력 부족"),
    (65, "도착 가능"),
    (137, "도착 가능 · 예비 마력 부족"),
    (107, "이 경로는 마력 부족"),
    (97.36, "도착 가능 · 예비 마력 부족"),
]


def require(condition, detail):
    if not condition:
        raise AssertionError(detail)


def check(page):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(PAGE)
    buttons = page.locator("#presets button")
    require(buttons.count() == len(CASES), "대표 경로 개수")
    for width in [320, 360, 390, 740, 1280]:
        page.set_viewport_size({"width": width, "height": 840})
        for i, (cost, outcome) in enumerate(CASES):
            buttons.nth(i).click()
            actual = float(page.locator("#need").inner_text())
            label = page.locator("#result").inner_text()
            require(math.isclose(actual, cost) and label == outcome, (width, i, actual, label))
            require(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, i))

    page.locator("#reserve").uncheck()
    require(page.locator("#result").inner_text() == "도착 가능", "비상 마력은 권고")
    require(page.locator("#need").inner_text() == "97.36", "경고선 때문에 비용 변경")
    buttons.nth(4).click()
    page.select_option("#tune", index=1)
    require(page.locator("#need").inner_text() == "94.96", "제어 60 + 절약")

    # 계산기 자체를 호출한다. 별도 계산식으로 결과를 대체하지 않는다.
    comparison = page.evaluate("""() => [0, 9].map(spell =>
        [0, 1].map(tune => Number(calc(1,spell,tune,100,40,0,0,12).sum.toFixed(2))))""")
    require(comparison == [[137, 108.19], [124.5, 97.36]], comparison)

    report = page.evaluate("""() => {
      let cases = 0;
      const mine = [];
      const count = id => document.getElementById(id).options.length;
      if (count('route') !== 3 || count('build') !== 10 ||
          count('tune') !== 3 || count('storm') !== 3) throw Error('선택지 변경');
      for (let island = 0; island < 3; island++)
      for (let spell = 0; spell < 10; spell++)
      for (let tune = 0; tune < 3; tune++)
      for (let weather = 0; weather < 3; weather++)
      for (let discount = 0; discount <= 30; discount += 3) {
        let previous = Infinity;
        for (let control = 40; control <= 100; control += 10) {
          const run = mana => calc(island, spell, tune, mana, control, discount, weather, 12);
          const a = run(100);
          const numbers = [a.u,a.z,a.sum,a.time];
          if (!numbers.every(x => Number.isFinite(x) && x > 0) ||
              !a.fees.every(x => Number.isFinite(x) && x >= 0) ||
              a.sum > previous + 1e-8 || Math.abs(a.sum + a.remaining - 100) > 1e-8 ||
              run(0).ok || a.ok !== (a.sum <= 100 + 1e-8) ||
              a.safe !== (a.sum <= 88 + 1e-8) || (a.ok && !run(148).ok))
            throw Error(JSON.stringify({island,spell,tune,weather,discount,control,a}));
          if (island === 1 && weather === 0 && !discount && control === 40 && a.ok)
            mine.push([a.name, tune, Number(a.remaining.toFixed(2))]);
          previous = a.sum;
          cases++;
        }
      }
      return {cases, mine};
    }""")
    require(report["cases"] == 20790, report)
    require(report["mine"] == [["연잎 배", 1, 2.64]], report)
    require(not errors, errors)
    print("화면 5종 × 대표 경로 6종 통과", report)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="기존 Chromium 실행 파일 경로")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        try:
            check(browser.new_page())
        finally:
            browser.close()

/* 장비 도감 39종. 마탑에 한 번 넣고 그림은 각 품목의 id로 참조한다. */
export default `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute;overflow:hidden">
  <defs>
    <linearGradient id="eq-gold" x1="0" y1="0" x2=".85" y2=".85">
      <stop stop-color="#fff5bf"/><stop offset=".2" stop-color="#ffda7b"/><stop offset=".45" stop-color="#d67a2b"/>
      <stop offset=".54" stop-color="#fff3ab"/><stop offset=".76" stop-color="#efb852"/><stop offset="1" stop-color="#9e4d28"/>
    </linearGradient>
    <linearGradient id="eq-silver" x1="0" y1="0" x2=".87" y2=".92">
      <stop stop-color="#d8f4ff"/><stop offset=".28" stop-color="#9ab8d6"/><stop offset=".52" stop-color="#f0fffc"/>
      <stop offset=".67" stop-color="#97afcd"/><stop offset="1" stop-color="#445472"/>
    </linearGradient>
    <linearGradient id="eq-copper" x2="0" y2="1">
      <stop stop-color="#ffbd78"/><stop offset=".35" stop-color="#e47c3d"/><stop offset=".71" stop-color="#983d31"/><stop offset="1" stop-color="#551f2d"/>
    </linearGradient>
    <linearGradient id="eq-leather" x2=".45" y2="1">
      <stop stop-color="#ffcf82"/><stop offset=".32" stop-color="#be7346"/><stop offset=".68" stop-color="#773933"/><stop offset="1" stop-color="#412234"/>
    </linearGradient>
    <linearGradient id="eq-blue" x2=".72" y2=".98">
      <stop stop-color="#9bf5ff"/><stop offset=".28" stop-color="#42bcef"/><stop offset=".64" stop-color="#3271ca"/><stop offset="1" stop-color="#282f80"/>
    </linearGradient>
    <linearGradient id="eq-jade" x2=".6" y2=".98">
      <stop stop-color="#c5fff4"/><stop offset=".22" stop-color="#55f5d7"/><stop offset=".64" stop-color="#13949e"/><stop offset="1" stop-color="#124858"/>
    </linearGradient>
    <linearGradient id="eq-moss" x2=".33" y2="1">
      <stop stop-color="#f2f689"/><stop offset=".38" stop-color="#92c346"/><stop offset=".71" stop-color="#447d44"/><stop offset="1" stop-color="#1c4838"/>
    </linearGradient>
    <linearGradient id="eq-flame" x2=".16" y2="1">
      <stop stop-color="#fff1ac"/><stop offset=".2" stop-color="#ffad37"/><stop offset=".55" stop-color="#ff5631"/><stop offset="1" stop-color="#b3234c"/>
    </linearGradient>
    <linearGradient id="eq-rose" x2=".5" y2="1">
      <stop stop-color="#ffb7ad"/><stop offset=".3" stop-color="#ff6d6d"/><stop offset=".64" stop-color="#c43257"/><stop offset="1" stop-color="#622248"/>
    </linearGradient>
    <linearGradient id="eq-violet" x2=".44" y2="1">
      <stop stop-color="#fec0ff"/><stop offset=".25" stop-color="#ba88fa"/><stop offset=".63" stop-color="#7745cf"/><stop offset="1" stop-color="#3e2a6f"/>
    </linearGradient>
    <linearGradient id="eq-slate" x2=".33" y2="1">
      <stop stop-color="#b3bada"/><stop offset=".41" stop-color="#69779f"/><stop offset=".76" stop-color="#444561"/><stop offset="1" stop-color="#24253d"/>
    </linearGradient>
    <linearGradient id="eq-shade" x2="1" y2=".05">
      <stop stop-color="#100f2b" stop-opacity="0"/><stop offset=".58" stop-color="#130c2c" stop-opacity=".25"/><stop offset="1" stop-color="#0f1026" stop-opacity=".7"/>
    </linearGradient>
    <path id="eq-glint" fill="#fff9c5" d="M0-6 1.4-1.5 5 0 1.4 1.3 0 6-1.4 1.3-5 0-1.4-1.5Z"/>
    <g id="eq-gem" stroke="none" stroke-linejoin="round">
      <path d="M-9-1-5-7H5L9-1 0 10Z" stroke="#101327" stroke-width="2.2"/>
      <path d="M-9-1H9L0 10Z" fill="#2c194f" opacity=".34"/>
      <path d="M-5-7-3-1H-9ZM-3-1 0-7 3-1Z" fill="#fff9d1" opacity=".75"/>
      <path d="M-3-1H3L0 10Z" fill="#efffff" opacity=".5"/>
    </g>
    <g id="eq-droplet">
      <path d="M0-12C-3-5-10 0-10 5A10 10 0 0 0 10 5C10 0 3-5 0-12Z" stroke="#101327" stroke-width="2.4"/>
      <path d="M-1-5-4 2Q-7 6-7 3Q-7 1-1-5" fill="#fff"/>
      <path d="M6 2Q7 11-3 12Q4 9 6 2" fill="#b5ffff"/>
    </g>
    <g id="eq-wheel" stroke="#211c33" stroke-width="1.4" stroke-linejoin="round">
      <circle r="13" fill="#17475c"/>
      <path d="M-2-18H3V-12H-2ZM-2 12H3V18H-2ZM12-3H18V2H12ZM-18-3H-12V2H-18Z" fill="url(#eq-copper)"/>
      <path d="M-14-10-10-14-6-10-10-6ZM10-14 14-10 10-6 6-10ZM-14 10-10 14-6 10-10 6ZM10 14 14 10 10 6 6 10Z" fill="url(#eq-copper)"/>
      <circle r="12.2" stroke="url(#eq-gold)" stroke-width="3.6" fill="none"/>
      <path d="M-12 0H12M0-12V12M-8-8 8 8M-8 8 8-8" fill="none" stroke="#eaac60" stroke-width="2"/>
      <circle r="5.6" fill="url(#eq-gold)"/><circle r="3.2" fill="#51eae4"/>
    </g>
    <g id="eq-shaft" stroke-linejoin="round" stroke-linecap="round">
      <path d="M4 60 5 55 39 17 46 24 9 58Z" fill="url(#eq-leather)" stroke="#111529" stroke-width="3"/>
      <path d="M7 56 40 20" fill="none" stroke="#ffd491" stroke-width="1.6"/>
      <path d="M3 61 4 54 9 51 13 55 9 60Z M12 46 18 39 24 44 16 51Z M24 31 29 25 38 35 33 39Z" fill="url(#eq-gold)" stroke="#161526" stroke-width="2"/>
      <path d="M16 43 21 47M27 30 32 35M5 56 9 53" stroke="#fff4b7" stroke-width="1.5"/>
    </g>
    <g id="eq-collar" stroke-linejoin="round">
      <path d="M22 13Q26 29 44 33L52 39Q37 42 27 33T22 13Z" fill="url(#eq-gold)" stroke="#171628" stroke-width="2.4"/>
      <path d="M25 22Q31 35 46 36" fill="none" stroke="#fff2b9" stroke-width="1.75"/>
      <path d="M26 22 39 35 29 35 24 30Z" fill="url(#eq-gold)" stroke="#251d31" stroke-width="1.7"/>
    </g>
  </defs>

  <!-- 지팡이 -->
  <symbol id="eq-bolt-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M32 35C19 27 24 14 34 9Q33 18 38 18C47 11 44 4 43 2Q57 8 55 21L60 17Q62 40 32 35Z" fill="url(#eq-flame)" stroke="#171328" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M37 33C30 30 31 24 33 21Q37 25 40 23Q48 21 49 12Q58 29 43 33Z" fill="#ffce43"/>
    <path d="M39 33Q35 29 42 26L47 21Q48 34 39 33" fill="#fff5bf"/>
    <use href="#eq-collar"/>
    <use href="#eq-glint" x="22" y="8"/>
    <use href="#eq-gem" transform="translate(29 32) scale(.47)" fill="url(#eq-rose)"/>
  </symbol>
  <symbol id="eq-blade-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <g stroke="#101829" stroke-width="2.4" stroke-linejoin="round">
      <path d="M29 31Q14 16 28 5Q33 12 34 20Q35 7 59 3Q56 24 36 28Q46 20 60 28Q53 40 29 31Z" fill="url(#eq-moss)"/>
      <path d="M28 17Q33 38 52 32L45 39Q20 39 28 17Z" fill="url(#eq-gold)"/>
    </g>
    <path d="M33 27 53 9M37 30 54 28M28 11 29 18" fill="none" stroke="#fbffaf" stroke-width="2"/>
    <path d="M34 25 53 10 46 23Z" fill="#1e613b"/>
    <use href="#eq-gem" transform="translate(31 29) scale(.61)" fill="url(#eq-jade)"/><use href="#eq-glint" x="39" y="7"/>
  </symbol>
  <symbol id="eq-whirl-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M46 38C22 40 12 17 32 7C46 0 57 10 53 22Q61 19 61 12Q66 30 45 30Q28 30 33 18Q26 29 46 38Z" fill="url(#eq-jade)" stroke="#0b172c" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M19 2Q20 17 39 13C48 11 48 19 41 21C29 26 17 20 19 2Z" fill="url(#eq-blue)" stroke="#0d1729" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M23 12Q27 18 41 16M37 25Q49 33 58 22" stroke="#cafff2" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M21 21Q28 32 42 34L35 39Q20 36 21 21Z" fill="url(#eq-gold)" stroke="#131528" stroke-width="2.2"/>
    <use href="#eq-glint" x="54" y="9"/>
  </symbol>
  <symbol id="eq-erupt-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M22 21 30 7 45 3 59 13 56 26 43 34 27 30Z" fill="url(#eq-leather)" stroke="#151325" stroke-width="2.8"/>
    <path d="M23 21 31 8 45 4 58 13 46 15 34 21Z" fill="#e69e63"/>
    <path d="M33 22 46 15 43 33 36 30Z" fill="#ffd68f" opacity=".45"/>
    <path d="M36 7 39 13 31 20 34 27M52 17 49 23 52 25" fill="none" stroke="#623630" stroke-width="2.4"/>
    <path d="M29 10 36 8 30 14Z" fill="#fff2bd"/>
    <path d="M20 13Q24 31 39 31L57 29 51 36 37 40 24 33 18 21Z" fill="url(#eq-gold)" stroke="#1c1627" stroke-width="2.4"/>
    <use href="#eq-gem" transform="translate(31 32) scale(.55)" fill="url(#eq-flame)"/>
  </symbol>
  <symbol id="eq-wall-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M21 5 39 9 46 3 53 11 61 13 57 30 47 39 33 38 23 29Z" fill="url(#eq-gold)" stroke="#0b1529" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M27 12 41 14 46 10 50 15 55 17 52 27 45 34 35 33 28 27Z" fill="url(#eq-slate)" stroke="#38263b" stroke-width="1.5"/>
    <path d="M31 25V17H35V21H39V17H43V21H47V17H51V25H49V31H33V25Z" fill="url(#eq-silver)" stroke="#171529" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M39 32V27Q41 22 43 27V32Z" fill="#222641"/>
    <use href="#eq-glint" x="26" y="9"/>
  </symbol>
  <symbol id="eq-shower-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M20 15C20 8 29 9 30 10C33-1 49 0 52 10C63 10 65 24 54 25H26Q14 25 20 15Z" fill="url(#eq-blue)" stroke="#12152b" stroke-width="2.4"/>
    <path d="M23 16Q25 10 31 13Q40 0 49 10Q40 8 38 16Z" fill="#d5fbff"/>
    <path d="M24 24 44 23 37 30 30 31Z" fill="url(#eq-gold)" stroke="#12132a" stroke-width="2"/>
    <use href="#eq-droplet" transform="translate(46 34) scale(.53)" fill="url(#eq-jade)"/>
    <use href="#eq-droplet" transform="translate(58 30) scale(.38)" fill="url(#eq-blue)"/>
    <use href="#eq-droplet" transform="translate(54 44) scale(.34)" fill="url(#eq-blue)"/>
    <use href="#eq-glint" x="23" y="10"/>
  </symbol>
  <symbol id="eq-needle-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M21 14 25 7 53 11 49 19 45 32 49 37 44 42 22 31 26 26 28 16Z" stroke="#161226" stroke-width="2.6" fill="url(#eq-gold)" stroke-linejoin="round"/>
    <path d="M26 14 49 18 45 35 22 28Z" fill="url(#eq-rose)" stroke="#241932" stroke-width="2"/>
    <path d="M25 25 47 19M30 29 45 26M32 15 24 20" stroke="#ffd1cc" stroke-width="2"/>
    <path d="M34 26Q56-2 60 4T34 26Z" fill="url(#eq-silver)" stroke="#1a1629" stroke-width="1.8"/>
    <path d="M56 8 51 12" stroke="#471736" stroke-width="2" stroke-linecap="round"/>
    <path d="M53 10C39 8 60 25 53 33Q48 39 55 44" fill="none" stroke="#ff9aa0" stroke-width="2.1" stroke-linecap="round"/>
    <use href="#eq-glint" x="18" y="15"/>
  </symbol>
  <symbol id="eq-giant-staff" viewBox="0 0 64 64">
    <use href="#eq-shaft"/>
    <path d="M19 35C23 39 30 29 19 19L17 8 29 15 35 5 41 16 57 22 61 17Q62 35 46 40L30 39 23 42 17 40Z" stroke="#18162a" stroke-width="2.4" fill="url(#eq-moss)" stroke-linejoin="round"/>
    <path d="M21 37 16 45 11 46 17 39Z" fill="url(#eq-moss)" stroke="#1b2428" stroke-width="1.5"/>
    <path d="M19 16Q17 30 30 39L42 40 50 32Q25 36 19 16Z" stroke="#151728" stroke-width="2" fill="url(#eq-gold)"/>
    <path d="M30 19 35 9 45 11 53 6 59 13 56 23 45 33 33 29Z" fill="url(#eq-slate)" stroke="#17172d" stroke-width="2.4"/>
    <path d="M43 12 40 18 46 21 42 25 45 31M51 12 49 17" fill="none" stroke="#9afaad" stroke-width="2.2"/>
    <path d="M27 14 29 6 36 3 44 7 53 2 60 9 55 14 52 10 46 15 35 10 33 20Z" fill="url(#eq-moss)" stroke="#192b25" stroke-width="1.7"/>
    <path d="M27 29 36 30 34 40 26 38 23 33Z" fill="url(#eq-gold)" stroke="#261725" stroke-width="1.8"/>
    <use href="#eq-gem" transform="translate(30 34) scale(.56)" fill="url(#eq-jade)"/>
    <use href="#eq-glint" x="27" y="7"/><use href="#eq-glint" x="54" y="38"/>
  </symbol>

  <!-- 보조 손 -->
  <defs>
    <g id="eq-tome" stroke-linejoin="round">
      <path d="M8 47V13Q8 9 13 8L53 3 56 50 15 60Q8 59 8 47Z" fill="#483147" stroke="#151326" stroke-width="3"/>
      <path d="M13 46 52 39 52 49 14 56Q6 54 13 46Z" fill="#ffdc9e"/>
      <path d="M14 50 52 43M23 52 39 49" stroke="#b97949" stroke-width="1.4"/>
      <path d="M8 50Q9 46 14 45L55 38 53 4 12 8Q7 9 8 15Z" stroke="#0c162b" stroke-width="2.6"/>
      <path d="M10 14Q10 10 14 10L16 44 10 45Z" fill="#130f36" opacity=".4"/>
      <path d="M16 9 18 45M10 17 17 16M10 37 17 36M21 13 47 10 50 34 23 38Z" fill="none" stroke="#ffd986" stroke-width="1.6"/>
      <path d="M40 5 54 4 55 16ZM56 28V39L44 41Z" fill="url(#eq-gold)" stroke="#211932" stroke-width="1.6"/>
    </g>
    <g id="eq-hood" stroke="#13142b" stroke-width="2.6" stroke-linejoin="round">
      <path d="M18 12 25 6 38 6 46 12 57 18 62 38 51 43 46 27 52 55Q34 65 12 55L18 27 13 43 2 38 7 18Z"/>
      <path d="M44 19 56 19 60 38 52 40 46 26 48 50 41 39 44 57 35 59 32 31 38 30Z" fill="url(#eq-shade)" stroke="none"/>
      <path d="M7 18 17 15 7 26 5 35ZM19 38 25 34 20 53 14 54Z" fill="white" opacity=".25" stroke="none"/>
      <path d="M16 16 21 6Q32-1 43 6L48 16 32 30Z"/>
      <path d="M23 14Q31 2 41 14L32 25Z" fill="#19162f" stroke-width="1.6"/>
      <path d="M16 15 32 28 48 15M9 20 16 17M55 20 48 17M32 32V57" fill="none" stroke="#ffda8a" stroke-width="2"/>
      <path d="M18 30Q32 35 46 30L47 35Q32 40 17 35ZM2 38 3 33 15 38 13 43ZM51 43 49 38 61 33 62 38Z" fill="url(#eq-gold)" stroke-width="1.6"/>
      <path d="M14 51Q29 59 50 51" stroke="#ffda89" fill="none" stroke-width="2"/>
      <path d="M23 37 26 40 21 55 26 50 30 38M42 37 40 54 44 52Z" fill="#1c142c" opacity=".42" stroke="none"/>
    </g>
  </defs>
  <symbol id="eq-ledger" viewBox="0 0 64 64">
    <use href="#eq-tome" fill="url(#eq-blue)"/>
    <use href="#eq-droplet" transform="translate(35 23) scale(.82)" fill="url(#eq-jade)"/>
    <path d="M31 51 31 62 35 58 40 60 39 49Z" fill="url(#eq-rose)" stroke="#291d31" stroke-width="1.6"/>
    <use href="#eq-glint" x="45" y="15"/>
  </symbol>
  <symbol id="eq-mill-book" viewBox="0 0 64 64">
    <use href="#eq-tome" fill="url(#eq-jade)"/>
    <use href="#eq-wheel" transform="translate(35 24) scale(.98)"/>
    <path d="M11 55Q19 53 22 40Q26 48 36 44Q46 42 50 31Q61 38 58 52Q51 38 41 52Q31 68 11 55Z" fill="url(#eq-blue)" stroke="#152036" stroke-width="2.2"/>
    <path d="M21 56Q30 58 35 51M41 47Q48 40 52 40" fill="none" stroke="#aefff9" stroke-width="2.6" stroke-linecap="round"/>
    <use href="#eq-glint" x="17" y="11"/>
  </symbol>
  <symbol id="eq-folding-book" viewBox="0 0 64 64">
    <path d="M3 16 16 11 30 20 47 9 61 15V53L47 49 30 59 16 50 3 56Z" fill="url(#eq-violet)" stroke="#14162c" stroke-width="3" stroke-linejoin="round"/>
    <path d="M6 13 16 7 30 16 47 5 58 10V46L47 42 30 53 16 44 6 50Z" fill="#ffe7bb" stroke="#41233c" stroke-width="1.8"/>
    <path d="M16 8 30 17V52L16 43ZM47 5 58 11V45L47 41Z" fill="#b77976"/>
    <path d="M9 20 14 17M9 26 14 23M36 23 43 18M36 29 43 24M19 36 26 40M51 32 55 34" stroke="#79414e" stroke-width="2.4"/>
    <path d="M20 4 37 8 28 15 30 28Z" fill="url(#eq-rose)" stroke="#492036" stroke-width="1.7"/>
    <use href="#eq-gem" transform="translate(30 34) scale(.85)" fill="url(#eq-violet)"/>
  </symbol>
  <symbol id="eq-hand-mirror" viewBox="0 0 64 64">
    <g transform="rotate(34 32 32)" stroke-linejoin="round">
      <path d="M28 34H36L35 57 39 63 32 68 25 63 29 57Z" fill="url(#eq-gold)" stroke="#19152e" stroke-width="2.6"/>
      <ellipse cx="32" cy="19" rx="18" ry="22" fill="url(#eq-gold)" stroke="#131629" stroke-width="2.5"/>
      <ellipse cx="32" cy="19" rx="13.5" ry="17" fill="url(#eq-blue)" stroke="#422d50" stroke-width="2"/>
      <path d="M20 20 35 4 40 7 21 25ZM26 32 44 13 44 19 29 34Z" fill="#d6faff" opacity=".85"/>
      <path d="M20 35 32 41 44 35 38 46 26 46Z" fill="url(#eq-gold)" stroke="#231830" stroke-width="1.9"/>
      <use href="#eq-gem" transform="translate(32 42) scale(.64)" fill="url(#eq-rose)"/>
    </g>
    <use href="#eq-glint" x="53" y="13"/>
  </symbol>
  <symbol id="eq-plumb" viewBox="0 0 64 64">
    <path d="M32 22Q42 4 29 4C13 4 17 20 25 21" fill="none" stroke="#0d1427" stroke-width="7"/>
    <path d="M32 22Q42 4 29 4C13 4 17 20 25 21" fill="none" stroke="#ffc96e" stroke-width="3"/>
    <path d="M25 14H39V21L53 32 32 61 11 32 25 21Z" fill="url(#eq-gold)" stroke="#151426" stroke-width="2.7" stroke-linejoin="round"/>
    <path d="M14 32 33 23 26 33 32 58ZM51 33 39 33 32 58Z" fill="#7d392d"/>
    <path d="M14 32 32 35 50 32M25 21H39" fill="none" stroke="#fff0a8" stroke-width="2"/>
    <use href="#eq-gem" transform="translate(32 32) scale(.95)" fill="url(#eq-jade)"/>
    <use href="#eq-glint" x="16" y="28"/>
  </symbol>

  <symbol id="eq-marsh-orb" viewBox="0 0 64 64">
    <g stroke="#151627" stroke-width="2.4" stroke-linejoin="round">
      <circle cx="32" cy="26" r="21" fill="url(#eq-jade)"/>
      <path d="M12 27Q21 12 32 22T52 20Q50 47 32 47T12 27Z" fill="url(#eq-moss)" opacity=".75" stroke="none"/>
      <path d="M7 43Q18 47 5 22L24 36 32 29 40 36 59 22Q46 47 57 43L39 51 32 62 25 51Z" fill="url(#eq-gold)"/>
      <path d="M17 43Q32 49 47 43L32 56Z" fill="url(#eq-jade)"/>
      <path d="M29 12Q20 13 17 23" fill="none" stroke="#ebfff9" stroke-width="4" stroke-linecap="round"/>
    </g>
    <use href="#eq-gem" x="32" y="43" fill="url(#eq-violet)"/>
    <use href="#eq-glint" x="47" y="13"/>
    <circle cx="39" cy="20" r="2" fill="#ebffac"/>
  </symbol>

  <!-- 로브 -->
  <symbol id="eq-dust-robe" viewBox="0 0 64 64">
    <use href="#eq-hood" fill="url(#eq-leather)"/>
    <path d="M15 12Q24 24 42 17L51 12Q49 22 36 24Q22 33 9 28L17 26 8 23 20 22Z" fill="url(#eq-gold)" stroke="#392235" stroke-width="1.8" stroke-linejoin="round"/>
    <use href="#eq-gem" transform="translate(32 34) scale(.58)" fill="url(#eq-jade)"/>
  </symbol>
  <symbol id="eq-stone-robe" viewBox="0 0 64 64">
    <use href="#eq-hood" fill="url(#eq-slate)"/>
    <path d="M16 11 6 15 2 27 15 24 23 17ZM48 11 58 15 62 27 49 24 41 17Z" stroke="#1c1b32" stroke-width="2" fill="url(#eq-silver)"/>
    <path d="M14 19 19 18 13 23 6 24ZM50 19 45 18 51 23 58 24Z" fill="#48567b"/>
    <path d="M23 22 32 26 41 22 40 31 32 38 24 31Z" fill="url(#eq-gold)" stroke="#16172c" stroke-width="2"/>
    <path d="M27 27 32 29 37 27 32 34Z" fill="#525271"/>
  </symbol>
  <symbol id="eq-wet-robe" viewBox="0 0 64 64">
    <use href="#eq-hood" fill="url(#eq-blue)"/>
    <path d="M12 55 18 46Q19 53 24 50Q32 49 34 38Q40 53 50 45L53 55Q42 65 12 55Z" fill="url(#eq-jade)" stroke="#182746" stroke-width="2"/>
    <path d="M15 55Q33 60 34 46Q37 53 46 51" stroke="#e7fffe" fill="none" stroke-width="2.1"/>
    <use href="#eq-droplet" transform="translate(32 29) scale(.63)" fill="url(#eq-jade)"/>
  </symbol>
  <symbol id="eq-lamp-robe" viewBox="0 0 64 64">
    <use href="#eq-hood" fill="url(#eq-rose)"/>
    <path d="M16 16 9 12 12 21 23 26ZM48 16 55 12 52 21 41 26Z" fill="url(#eq-gold)" stroke="#422138" stroke-width="1.8"/>
    <path d="M24 28 32 21 40 28 38 43 32 48 26 43Z" fill="url(#eq-gold)" stroke="#35182c" stroke-width="2"/>
    <path d="M27 30H37L35 41H29Z" fill="#ff921f" stroke="#61332b" stroke-width="1.4"/>
    <use href="#eq-glint" x="32" y="35"/>
  </symbol>
  <symbol id="eq-giant-robe" viewBox="0 0 64 64">
    <use href="#eq-hood" fill="url(#eq-moss)"/>
    <path d="M2 28 4 15 14 10 18 14 26 11 33 21 40 13 49 9 59 15 62 29 48 25 42 31 32 38 18 27Z" fill="url(#eq-slate)" stroke="#12162c" stroke-width="2.5"/>
    <path d="M3 20 6 12 16 9 26 14 17 18 13 15 10 24 6 19ZM40 15 48 8 59 13 63 22 56 19 54 26 48 16Z" fill="url(#eq-moss)" stroke="#213122" stroke-width="1.8"/>
    <path d="M21 17 16 21 23 22 21 28M43 18 48 21 42 23 43 29" stroke="#ddf98a" stroke-width="1.8" fill="none"/>
    <path d="M21 25 32 16 43 25 32 42Z" fill="url(#eq-gold)" stroke="#231733" stroke-width="1.8"/>
    <use href="#eq-gem" x="32" y="27" fill="url(#eq-jade)"/>
    <use href="#eq-glint" x="37" y="24"/>
  </symbol>

  <!-- 장갑 -->
  <defs>
    <g id="eq-gauntlet" stroke-linejoin="round">
      <path d="M17 45 9 32 4 22Q4 17 9 17L17 25 14 10Q15 5 21 7L25 21 25 5Q29 0 33 5L33 20 37 6Q42 3 45 8L41 23 48 13Q53 12 55 17L48 31 45 45 39 53 23 53Z" stroke="#12152a" stroke-width="2.8"/>
      <path d="M19 29 46 24 44 43 40 51 22 47Z" fill="url(#eq-shade)"/>
      <path d="M15 43 30 47 46 43 49 58 32 62 13 57Z" fill="url(#eq-leather)" stroke="#12152a" stroke-width="2.6"/>
      <path d="M14 53 31 57 48 54 49 58 32 62 13 57Z" fill="url(#eq-gold)" stroke="#301833" stroke-width="1.5"/>
      <path d="M17 15 22 14M26 12 32 12M36 14 42 16M46 20 51 23M10 27 14 23" fill="none" stroke="#331c30" stroke-width="1.8"/>
      <path d="M17 10 18 12M28 6V9M39 9 38 12M50 16 48 18M8 21 10 23" fill="none" stroke="#ffffc6" stroke-width="1.7" stroke-linecap="round"/>
    </g>
  </defs>
  <symbol id="eq-quarry-gloves" viewBox="0 0 64 64">
    <use href="#eq-gauntlet" fill="url(#eq-silver)"/>
    <g stroke="#171529" stroke-width="2.1" stroke-linejoin="round">
      <path d="M13 24 43 19 51 26 46 46 30 52 15 43Z" fill="url(#eq-slate)"/>
      <path d="M16 26 27 22 30 29 20 32ZM29 22 41 20 47 26 33 28Z" fill="url(#eq-gold)"/>
      <path d="M22 35 44 30 40 42 30 47Z" fill="url(#eq-silver)"/>
    </g>
    <path d="M28 36 37 34 33 42Z" fill="#425070"/>
  </symbol>
  <symbol id="eq-scribe-gloves" viewBox="0 0 64 64">
    <use href="#eq-gauntlet" fill="url(#eq-jade)"/>
    <path d="M19 51 37 23Q45 12 61 11L54 26 48 27 51 30Q44 42 30 41Z" fill="url(#eq-silver)" stroke="#181731" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M20 52 55 18 31 47Z" fill="url(#eq-gold)" stroke="#502943" stroke-width="1.5"/>
    <use href="#eq-gem" transform="translate(29 49) scale(.75)" fill="url(#eq-blue)"/>
    <use href="#eq-glint" x="56" y="13"/>
  </symbol>
  <symbol id="eq-whetstone-gloves" viewBox="0 0 64 64">
    <use href="#eq-gauntlet" fill="url(#eq-rose)"/>
    <g stroke="#1b1326" stroke-width="2" stroke-linejoin="round">
      <path d="M17 28 30 21 46 24 51 38 43 48 28 51 19 43Z" fill="url(#eq-slate)"/>
      <path d="M20 28 29 35 48 26 42 42 30 48Z" fill="url(#eq-gold)"/>
      <path d="M29 41 52 13 48 32Z" fill="url(#eq-silver)"/>
    </g>
    <use href="#eq-gem" transform="translate(29 35) scale(.76)" fill="url(#eq-flame)"/>
  </symbol>
  <symbol id="eq-mill-gloves" viewBox="0 0 64 64">
    <use href="#eq-gauntlet" fill="url(#eq-blue)"/>
    <path d="M10 35 16 29 47 27 52 33 46 46 32 54 18 47Z" fill="url(#eq-gold)" stroke="#241532" stroke-width="2"/>
    <use href="#eq-wheel" transform="translate(32 35) rotate(12)"/>
    <use href="#eq-glint" x="42" y="24"/>
  </symbol>
  <symbol id="eq-marsh-gloves" viewBox="0 0 64 64">
    <use href="#eq-gauntlet" fill="url(#eq-moss)"/>
    <path d="M13 24 32 19 51 27 47 45 31 54 18 45Z" fill="url(#eq-gold)" stroke="#17132e" stroke-width="2.4"/>
    <path d="M19 28 32 24 46 29 43 42 31 48 22 42Z" fill="url(#eq-jade)" stroke="#351c2f" stroke-width="1.8"/>
    <path d="M26 35 32 30 39 36M28 42 32 38 36 41" fill="none" stroke="#e2ffb7" stroke-width="2.6"/>
    <use href="#eq-glint" x="47" y="27"/>
  </symbol>

  <!-- 장화 -->
  <defs>
    <g id="eq-boot" stroke-linejoin="round">
      <path d="M23 8 56 9 49 27 47 37 51 45 50 56 35 58 34 53 24 58 7 58 4 52Q4 44 14 42L24 38 29 29Z" stroke="#15142b" stroke-width="2.7"/>
      <path d="M37 12 54 12 47 36 50 48 41 50 36 33Z" fill="url(#eq-shade)"/>
      <path d="M4 50Q20 54 32 47L51 45 51 58 35 59 34 55 24 60H7Q2 56 4 50Z" fill="url(#eq-leather)" stroke="#141324" stroke-width="2.4"/>
      <path d="M5 51Q22 55 32 49L49 47" fill="none" stroke="#ffdb8f" stroke-width="2.3"/>
      <path d="M20 6 59 5 56 15 45 15 34 21 23 16Z" fill="url(#eq-gold)" stroke="#20132b" stroke-width="2.4"/>
      <path d="M26 10 51 9 34 16Z" fill="#673239"/>
      <path d="M10 47 18 44 21 46" fill="none" stroke="#fff9c8" stroke-width="2" stroke-linecap="round"/>
      <path d="M23 36 32 40 48 34 49 40 31 45 19 39Z" fill="url(#eq-gold)" stroke="#26132a" stroke-width="1.6"/>
    </g>
  </defs>
  <symbol id="eq-bank-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-jade)"/>
    <path d="M27 23Q31 30 38 24T51 20M28 30Q32 36 40 30T49 27" fill="none" stroke="#a6fcff" stroke-width="2.5"/>
    <use href="#eq-droplet" transform="translate(32 35) scale(.65)" fill="url(#eq-blue)"/>
  </symbol>
  <symbol id="eq-rock-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-slate)"/>
    <g stroke="#141527" stroke-width="2" fill="url(#eq-silver)" stroke-linejoin="round">
      <path d="M21 17 37 10 52 16 47 32 32 42 24 32Z"/>
      <path d="M4 50 8 41 18 39 25 49 16 52Z"/>
    </g>
    <path d="M37 11 32 39 47 31 51 17Z" fill="url(#eq-slate)"/>
    <path d="M25 21 33 26 46 20 33 31Z" fill="url(#eq-gold)" stroke="#392033" stroke-width="1.5"/>
  </symbol>
  <symbol id="eq-reed-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-moss)"/>
    <g stroke="#151825" stroke-width="2.1" stroke-linejoin="round">
      <path d="M31 38Q4 35 5 12Q28 17 31 38Z" fill="url(#eq-moss)"/>
      <path d="M32 40Q16 26 18 2Q36 12 32 40Z" fill="url(#eq-jade)"/>
    </g>
    <path d="M12 20 29 36 23 13" fill="none" stroke="#f6f8a9" stroke-width="2"/>
    <use href="#eq-gem" transform="translate(32 37) scale(.7)" fill="url(#eq-moss)"/>
  </symbol>
  <symbol id="eq-copper-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-copper)"/>
    <path d="M9 42 18 39 22 49 13 52 4 50ZM24 16 33 19 55 13 47 31 32 36Z" fill="url(#eq-copper)" stroke="#24132b" stroke-width="2.2"/>
    <path d="M37 13 52 12 38 26 46 25 27 42 32 30 24 31Z" fill="url(#eq-gold)" stroke="#311630" stroke-width="1.9" stroke-linejoin="round"/>
    <use href="#eq-glint" x="50" y="12"/>
  </symbol>
  <symbol id="eq-ash-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-slate)"/>
    <path d="M28 45Q17 36 23 26L30 32Q26 20 37 11Q35 22 42 25L49 19Q53 41 28 45Z" fill="url(#eq-flame)" stroke="#171325" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M31 41Q28 37 35 27L37 34 42 30Q40 38 31 41Z" fill="#ffed92"/>
    <path d="M21 13 32 20 40 13 55 15 34 23Z" fill="url(#eq-silver)" stroke="#25162d" stroke-width="1.7"/>
  </symbol>
  <symbol id="eq-frost-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-blue)"/>
    <path d="M19 7 28 3 37 6 48 2 60 5 55 20 50 13 42 15 33 25 30 15 22 19Z" fill="url(#eq-silver)" stroke="#17182f" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M35 20V43M25 26 45 38M25 38 45 26M31 23 35 27 39 23M31 40 35 36 39 40" fill="none" stroke="#e0ffff" stroke-width="2.5" stroke-linecap="round"/>
    <use href="#eq-glint" x="52" y="10"/>
  </symbol>
  <symbol id="eq-spring-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-violet)"/>
    <path d="M47 15Q62 19 35 26T41 21Q64 25 35 34T38 29Q60 32 30 41" fill="none" stroke="#201734" stroke-width="6.5" stroke-linecap="round"/>
    <path d="M47 15Q62 19 35 26T41 21Q64 25 35 34T38 29Q60 32 30 41" fill="none" stroke="url(#eq-silver)" stroke-width="3.5" stroke-linecap="round"/>
    <use href="#eq-glint" x="52" y="24"/>
  </symbol>
  <symbol id="eq-mill-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-blue)"/>
    <path d="M33 38Q10 39 6 20L21 24 16 12 37 22Z" fill="url(#eq-jade)" stroke="#14142a" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M13 26 31 33 22 21" fill="none" stroke="#c5fcff" stroke-width="1.9"/>
    <use href="#eq-wheel" transform="translate(37 30) scale(.88)"/>
    <use href="#eq-glint" x="47" y="22"/>
  </symbol>
  <symbol id="eq-marsh-boots" viewBox="0 0 64 64">
    <use href="#eq-boot" fill="url(#eq-jade)"/>
    <path d="M34 42Q35 29 56 18L53 32 61 36 49 40 49 47ZM4 52 2 42 11 43 16 35 24 42 32 41 30 51Q16 57 4 52Z" fill="url(#eq-moss)" stroke="#131625" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M9 46 16 51 17 42M41 40 51 29M44 41 53 36" fill="none" stroke="#d5f593" stroke-width="1.9"/>
    <use href="#eq-gem" transform="translate(34 38) scale(.72)" fill="url(#eq-violet)"/>
  </symbol>

  <!-- 부적 -->
  <defs>
    <g id="eq-chain">
      <path d="M8 4Q11 15 32 25Q53 15 56 4" stroke="#15132b" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M8 4Q11 15 32 25Q53 15 56 4" stroke="url(#eq-gold)" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <path d="M8 4Q11 15 32 25Q53 15 56 4" stroke="#fff5bd" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="1 5"/>
      <circle cx="32" cy="19" r="7" stroke="#15132b" stroke-width="7" fill="none"/>
      <circle cx="32" cy="19" r="7" stroke="url(#eq-gold)" stroke-width="4" fill="none"/>
    </g>
  </defs>
  <symbol id="eq-brace-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <g stroke="#141628" stroke-width="2.5" stroke-linejoin="round">
      <path d="M9 22 22 23 32 16 42 23 55 22Q57 49 32 62Q7 49 9 22Z" fill="url(#eq-gold)"/>
      <path d="M15 28 24 28 32 22 40 28 49 28Q49 44 32 55Q15 45 15 28Z" fill="url(#eq-rose)"/>
    </g>
    <path d="M32 24 32 53Q48 43 48 30L40 30Z" fill="#611844" opacity=".63"/>
    <path d="M21 37 32 28 43 37 36 37 32 47 28 37Z" fill="url(#eq-gold)" stroke="#3a1637" stroke-width="1.5"/>
    <use href="#eq-glint" x="12" y="24"/>
  </symbol>
  <symbol id="eq-spare-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <path d="M8 43Q8 33 20 26L25 21H39L44 26Q56 33 56 43Q56 57 32 62Q8 57 8 43Z" fill="url(#eq-gold)" stroke="#141529" stroke-width="2.4"/>
    <path d="M13 42Q13 32 32 22Q51 32 51 42Q51 55 32 56Q13 55 13 42Z" fill="#1f285b" stroke="#26162d" stroke-width="2.2"/>
    <use href="#eq-droplet" transform="translate(32 36) scale(1.25)" fill="url(#eq-blue)"/>
    <path d="M8 42Q8 27 20 26M56 42Q56 27 44 26" fill="none" stroke="#ffdb84" stroke-width="2"/>
    <use href="#eq-glint" x="46" y="29"/>
  </symbol>
  <symbol id="eq-clear-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <g stroke="#12142c" stroke-width="2.3" stroke-linejoin="round">
      <path d="M6 25 21 30 32 20 43 30 58 25 50 43 55 50 39 55 32 62 25 55 9 50 14 43Z" fill="url(#eq-gold)"/>
      <circle cx="32" cy="40" r="18" fill="url(#eq-jade)"/>
      <path d="M25 49 18 39 20 36 25 39 24 30 28 29 30 35 31 26 35 26 35 35 39 29 42 31 40 39 44 36 46 39 39 50 33 53Z" fill="#c0fce2" stroke-width="1.65"/>
    </g>
    <path d="M31 39 36 39 33 46Z" fill="#148d8d"/>
    <use href="#eq-glint" x="48" y="32"/>
  </symbol>
  <symbol id="eq-fall-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <g stroke="#15122a" stroke-width="2.3" stroke-linejoin="round">
      <path d="M8 24 32 18 56 24 50 34 54 33 32 62 10 33 14 34Z" fill="url(#eq-gold)"/>
      <path d="M15 26 32 22 49 26 32 55Z" fill="url(#eq-violet)"/>
      <path d="M18 29 32 34 46 29 32 45Z" fill="url(#eq-silver)" stroke-width="1.5"/>
    </g>
    <path d="M32 24 27 30 32 32 37 30Z" fill="#fff3ff"/>
    <use href="#eq-glint" x="14" y="26"/>
  </symbol>
  <symbol id="eq-top-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <g transform="rotate(-15 32 37)" stroke="#161427" stroke-width="2.3" stroke-linejoin="round">
      <path d="M28 16H36L39 49 32 62 25 49Z" fill="url(#eq-gold)"/>
      <path d="M8 36Q9 45 32 54Q55 45 56 36L38 23H26Z" fill="url(#eq-jade)"/>
      <path d="M7 35Q10 22 32 22Q54 22 57 35Q32 29 7 35Z" fill="url(#eq-copper)"/>
      <path d="M6 32Q32 25 58 32V40Q31 33 6 40Z" fill="url(#eq-gold)"/>
      <use href="#eq-gem" transform="translate(32 33) scale(.85)" fill="url(#eq-flame)"/>
      <path d="M20 41 32 46 44 41" fill="none" stroke="#d0fff0"/>
    </g>
    <use href="#eq-glint" x="10" y="38"/>
  </symbol>
  <symbol id="eq-giant-charm" viewBox="0 0 64 64">
    <use href="#eq-chain"/>
    <g stroke="#151529" stroke-width="2.4" stroke-linejoin="round">
      <path d="M4 32 12 19 24 18 32 25 41 17 54 20 60 32 54 45 33 62 11 45Z" fill="url(#eq-gold)"/>
      <path d="M10 32 15 24 24 23 32 30 42 23 51 24 54 32 50 41 33 56 15 41Z" fill="url(#eq-slate)"/>
      <path d="M5 34 6 23 13 17 25 17 28 24 19 23 16 34 12 30 8 40ZM40 20 51 17 59 23 60 35 55 30 53 38 47 25Z" fill="url(#eq-moss)"/>
      <path d="M32 27 25 38 35 40 31 47 33 57 36 47 44 36 34 35 37 28Z" fill="#afff91" stroke-width="1.5"/>
    </g>
    <path d="M16 38 27 37 23 42M42 37 47 31" fill="none" stroke="#bfff99" stroke-width="1.6"/>
    <use href="#eq-glint" x="39" y="36"/>
  </symbol>
</svg>`;

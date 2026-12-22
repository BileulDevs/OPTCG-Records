// The contents of products are stored in French, in a few set phrases: [French, English, Japanese].
// A phrase missing here stays in French.
const PHRASES: [RegExp, string, string][] = [
  [
    /(\d+) boosters tirés au hasard parmi ([\w-]+) à ([\w-]+)/g,
    '$1 boosters drawn at random from $2 to $3',
    '$2～$3からランダムで$1パック',
  ],
  [/(\d+) booster(s?) ([A-Z][\w-]+)/g, '$1 $3 booster$2', '$3 $1パック'],
  [/(\d+) carte(s?) promo/g, '$1 promo card$2', 'プロモカード$1枚'],
  [/(\d+) carte(s?) DON!!/g, '$1 DON!! card$2', 'DON!!カード$1枚'],
  [/(\d+) mini case/g, '$1 mini case', 'ミニケース$1個'],
  [
    / \((\d+) versions : (.+?) ou (.+?)\)/g,
    ' ($1 versions: $2 or $3)',
    '（全$1種：$2／$3）',
  ],
  [/ \((\d+) versions\)/g, ' ($1 versions)', '（全$1種）'],
  [/Exclusivité Amérique du Nord/g, 'North America only', '北米限定'],
  [
    /prévente au ONE PIECE DAY de Dallas/g,
    'presale at ONE PIECE DAY in Dallas',
    'ダラスのONE PIECE DAYで先行販売',
  ],
  [/, /g, ', ', '、'],
  [/\.(?: |$)/g, '$&', '。'],
]

export function productContents(french: string, locale: string): string {
  if (locale === 'fr') return french
  return PHRASES.reduce(
    (text, [phrase, english, japanese]) =>
      text.replace(phrase, locale === 'ja' ? japanese : english),
    french,
  )
}

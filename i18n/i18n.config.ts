export default defineI18nConfig(() => ({
  fallbackLocale: 'en',
  pluralRules: {
    // French uses the singular for 0 and 1 ("0 carte", "1 carte", "2 cartes").
    fr: (choice: number, choicesLength: number) =>
      choicesLength === 2 ? (choice > 1 ? 1 : 0) : Math.min(choice, 2),
  },
}))

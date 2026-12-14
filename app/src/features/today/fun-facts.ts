import { formatVolume, type Units } from '@shared/index.ts'
import { lang, t } from '@/lib/lang'
import { locale } from './format'

const ML_PER_DROP = 0.05
const GLASS_ML = 250
const GLASS_HEIGHT_M = 0.12
const BATHTUB_ML = 150_000
/** A rabbit of about two kilos drinks roughly this much a day. */
const RABBIT_DAY_ML = 200
/** A big watering can. */
const CAN_ML = 10_000

const count = (n: number) => Math.round(n).toLocaleString(locale)
const decimal = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 })

/** The fact on the Plus bonus trail, a topic of its own so it never repeats a sign of the week path. */
export function bonusFact(weekMl: number, name: string) {
  const cans = weekMl / CAN_ML
  return t(
    `Mit dieser Woche könnte ${name} ${decimal(cans)} Gießkannen für das Karottenbeet füllen.`,
    `This week alone could fill ${decimal(cans)} watering cans for ${name}'s carrot patch.`,
  )
}

/**
 * The fun fact at sign `index` along the path, about everything drunk so far (`totalMl`, all time) or this week.
 * Each sign keeps its topic, so the path reads the same every week while the numbers grow.
 */
export function funFact(index: number, totalMl: number, weekMl: number, name: string, units: Units): string {
  switch (index % 4) {
    case 0: {
      const glasses = totalMl / GLASS_ML
      return t(
        `Schon ${count(glasses)} Gläser! Aufeinandergestapelt wäre der Turm ${decimal(glasses * GLASS_HEIGHT_M)} m hoch.`,
        `${count(glasses)} glasses so far! Stacked up, the tower would be ${decimal(glasses * GLASS_HEIGHT_M)} m tall.`,
      )
    }
    case 1:
      return t(
        `Diese Woche ${formatVolume(weekMl, units, lang)}, das sind ungefähr ${count(weekMl / ML_PER_DROP)} Tropfen.`,
        `${formatVolume(weekMl, units, lang)} this week, that is about ${count(weekMl / ML_PER_DROP)} drops.`,
      )
    case 2:
      return t(
        `Ein Hase trinkt etwa 200 ml am Tag. Mit deiner Menge käme ${name} ${count(totalMl / RABBIT_DAY_ML)} Tage aus.`,
        `A bunny drinks about 200 ml a day. Your total would last ${name} ${count(totalMl / RABBIT_DAY_ML)} days.`,
      )
    default: {
      const tubs = totalMl / BATHTUB_ML
      return tubs < 1
        ? t(`Damit ist schon ${count(tubs * 100)} % einer Badewanne gefüllt.`, `That already fills ${count(tubs * 100)} % of a bathtub.`)
        : t(`Damit könntest du ${decimal(tubs)} Badewannen füllen.`, `That could fill ${decimal(tubs)} bathtubs.`)
    }
  }
}

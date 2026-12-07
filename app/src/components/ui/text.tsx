import { cva, type VariantProps } from 'class-variance-authority'
import { Text as RNText, type TextProps } from 'react-native'
import { cn } from '@/lib/utils'

/**
 * Type ramp. Fredoka (rounded display) for big numbers and titles, Nunito for everything else.
 * Sizes follow the iOS text styles; they scale with the system font size, so layouts must wrap.
 */
export const textVariants = cva('text-foreground', {
  variants: {
    variant: {
      display: 'font-display-bold text-[40px] leading-[46px]',
      title: 'font-display text-[28px] leading-[34px]',
      headline: 'font-sans-bold text-[17px] leading-[22px]',
      body: 'font-sans text-[17px] leading-[24px]',
      label: 'font-sans-bold text-[16px] leading-[20px]',
      caption: 'font-sans-semibold text-[13px] leading-[18px] text-muted-foreground',
      number: 'font-display text-[34px] leading-[40px]',
    },
  },
  defaultVariants: { variant: 'body' },
})

export type TextVariant = NonNullable<VariantProps<typeof textVariants>['variant']>

type Props = TextProps & VariantProps<typeof textVariants> & { className?: string }

/**
 * Text with a type variant: display, title, headline, body (default), label, caption, number.
 * `number` uses tabular figures so counting values do not jiggle. Display and title are headings.
 */
export function Text({ variant, className, style, accessibilityRole, ...props }: Props) {
  const isHeading = variant === 'display' || variant === 'title'
  const isNumber = variant === 'number' || variant === 'display'
  return (
    <RNText
      accessibilityRole={accessibilityRole ?? (isHeading ? 'header' : undefined)}
      className={cn(textVariants({ variant }), className)}
      style={[isNumber && { fontVariant: ['tabular-nums'] }, style]}
      {...props}
    />
  )
}

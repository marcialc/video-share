import * as React from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva('inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium transition-[scale,background-color,color] duration-[140ms] ease-[var(--ease-out)] active:scale-[.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4', {
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground hover:bg-primary/85',
      outline: 'bg-fill text-foreground hover:bg-fill-hover',
      ghost: 'text-muted-foreground hover:bg-fill hover:text-foreground',
      destructive: 'bg-[#d70015] text-white hover:bg-[#b80012]',
      'destructive-ghost': 'text-destructive hover:bg-destructive/10',
    },
    size: { default: 'h-9 px-3.5 pointer-coarse:h-11', sm: 'h-8 gap-1.5 px-3 text-[.8125rem] pointer-coarse:h-11', lg: 'h-11 px-5', icon: 'size-9 p-0 pointer-coarse:size-11' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
function Button({ className, variant, size, asChild = false, ...props }: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
export { Button, buttonVariants }

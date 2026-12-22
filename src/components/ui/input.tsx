import * as React from 'react'
import { cn } from '@/lib/utils'
export function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return <input type={type} data-slot="input" className={cn('flex h-10 w-full min-w-0 rounded-[10px] bg-fill px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-foreground aria-invalid:outline-2 aria-invalid:outline-destructive disabled:opacity-50 max-[700px]:h-11 max-[700px]:text-base', className)} {...props} />
}

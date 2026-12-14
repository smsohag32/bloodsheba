import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Placeholder shimmer block used during initial loading states. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

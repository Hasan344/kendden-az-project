import { clsx } from 'clsx';

function Pulse({ className }) {
  return (
    <div className={clsx('animate-pulse bg-earth-100 rounded-lg', className)} />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Pulse className="aspect-square w-full rounded-none" />
      <div className="p-3 space-y-2">
        <Pulse className="h-3 w-2/3" />
        <Pulse className="h-4 w-full" />
        <Pulse className="h-3 w-1/2" />
        <div className="flex justify-between items-center pt-1">
          <Pulse className="h-5 w-16" />
          <Pulse className="h-8 w-8 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 10 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function OrderCardSkeleton() {
  return (
    <div className="card p-5 space-y-3">
      <div className="flex justify-between">
        <Pulse className="h-5 w-32" />
        <Pulse className="h-5 w-20" />
      </div>
      <Pulse className="h-3 w-24" />
      <div className="space-y-2 pt-2">
        <Pulse className="h-4 w-full" />
        <Pulse className="h-4 w-3/4" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <div className="card p-6 flex items-center gap-4">
        <Pulse className="w-16 h-16 rounded-2xl flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <Pulse className="h-5 w-40" />
          <Pulse className="h-3 w-56" />
        </div>
      </div>
      <div className="card p-6 space-y-3">
        {[1,2,3].map(i => (
          <div key={i} className="space-y-1.5">
            <Pulse className="h-3 w-20" />
            <Pulse className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableRowSkeleton({ cols = 4 }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="py-3 px-4">
          <Pulse className="h-4 w-full" />
        </td>
      ))}
    </tr>
  );
}

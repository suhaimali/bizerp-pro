import React from 'react';
import { Loader2 } from 'lucide-react';

interface PageLoaderProps {
  label?: string;
  variant?: 'table' | 'dashboard' | 'form';
}

export default function PageLoader({ label = 'data', variant = 'table' }: PageLoaderProps) {
  return (
    <div className="p-3.5 sm:p-5 space-y-4 w-full" role="status" aria-live="polite">
      {/* Subtle Top Loading Indicator */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs text-xs font-semibold text-slate-600">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
          <span>Loading {label}...</span>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <div className="h-8 w-20 bg-slate-200/70 rounded-xl animate-pulse" />
          <div className="h-8 w-28 bg-indigo-100/80 rounded-xl animate-pulse" />
        </div>
      </div>

      {variant === 'form' ? (
        <div className="space-y-4">
          <div className="h-20 bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3 animate-pulse">
            <div className="w-10 h-10 rounded-xl bg-slate-200/70 shrink-0" />
            <div className="space-y-2 flex-1 max-w-md">
              <div className="h-3.5 w-48 bg-slate-200/80 rounded-md" />
              <div className="h-2.5 w-72 bg-slate-100 rounded-md" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="space-y-2">
                  <div className="h-3 w-24 bg-slate-200/70 rounded" />
                  <div className="h-9 w-full bg-slate-100 rounded-xl" />
                </div>
              ))}
            </div>
            <div className="h-20 w-full bg-slate-100 rounded-xl" />
          </div>
        </div>
      ) : variant === 'dashboard' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 animate-pulse">
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="h-3 w-24 bg-slate-200/70 rounded" />
                    <div className="h-7 w-32 bg-slate-200/90 rounded-lg" />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-slate-100" />
                </div>
                <div className="h-3 w-40 bg-slate-100 rounded pt-2" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8 h-72 bg-white rounded-2xl border border-slate-200/80 p-5 animate-pulse flex flex-col justify-between">
              <div className="flex justify-between">
                <div className="h-4 w-40 bg-slate-200/80 rounded" />
                <div className="flex gap-2">
                  <div className="h-8 w-20 bg-slate-100 rounded-xl" />
                  <div className="h-8 w-20 bg-slate-100 rounded-xl" />
                </div>
              </div>
              <div className="h-44 w-full bg-slate-100/80 rounded-xl" />
            </div>
            <div className="xl:col-span-4 h-72 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 animate-pulse">
              <div className="h-4 w-36 bg-slate-200/80 rounded" />
              <div className="h-2.5 w-full bg-slate-100 rounded-full" />
              <div className="space-y-2.5">
                <div className="h-3.5 w-full bg-slate-100 rounded" />
                <div className="h-3.5 w-5/6 bg-slate-100 rounded" />
                <div className="h-3.5 w-4/6 bg-slate-100 rounded" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3">
                <div className="h-16 bg-slate-100 rounded-xl" />
                <div className="h-16 bg-slate-100 rounded-xl" />
                <div className="h-16 bg-slate-100 rounded-xl" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 animate-pulse">
                <div className="h-4 w-44 bg-slate-200/80 rounded" />
                {[1, 2, 3, 4].map((r) => (
                  <div key={r} className="h-9 w-full bg-slate-100/80 rounded-lg" />
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          {/* KPI Cards Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-24 bg-slate-200/70 rounded" />
                  <div className="w-8 h-8 rounded-xl bg-slate-100" />
                </div>
                <div className="h-6 w-28 bg-slate-200/90 rounded-lg" />
                <div className="h-2.5 w-36 bg-slate-100 rounded" />
              </div>
            ))}
          </div>

          {/* Filter Toolbar Skeleton */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 animate-pulse flex flex-wrap items-center justify-between gap-2.5">
            <div className="h-9 flex-1 min-w-[200px] max-w-sm bg-slate-100 rounded-xl" />
            <div className="flex items-center gap-2">
              <div className="h-8 w-24 bg-slate-100 rounded-lg" />
              <div className="h-8 w-24 bg-slate-100 rounded-lg" />
              <div className="h-8 w-28 bg-indigo-100/70 rounded-xl" />
            </div>
          </div>

          {/* Table Rows Skeleton */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse">
            <div className="h-10 bg-slate-50 border-b border-slate-100 px-4 flex items-center gap-6">
              <div className="h-3 w-24 bg-slate-200/80 rounded" />
              <div className="h-3 w-32 bg-slate-200/70 rounded" />
              <div className="h-3 w-20 bg-slate-200/70 rounded hidden sm:block" />
              <div className="h-3 w-20 bg-slate-200/70 rounded ml-auto" />
            </div>
            <div className="divide-y divide-slate-100">
              {[1, 2, 3, 4, 5, 6].map((row) => (
                <div key={row} className="px-4 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 shrink-0" />
                    <div className="space-y-1.5 flex-1 max-w-xs">
                      <div className="h-3.5 w-36 bg-slate-200/80 rounded" />
                      <div className="h-2.5 w-24 bg-slate-100 rounded" />
                    </div>
                  </div>
                  <div className="h-3 w-24 bg-slate-100 rounded hidden md:block" />
                  <div className="h-3 w-20 bg-slate-100 rounded hidden sm:block" />
                  <div className="h-6 w-16 bg-slate-100 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

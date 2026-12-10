import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { saveMode } from './FamilyProvider';
import { PageSkeleton } from '../../ui/primitives';
import { useFamilyPage, type FamilyPageCtx } from './useFamilyPage';

/** Renders the page with its family, or goes home when I'm not (or no longer) in it. */
export function FamilyGate({ children }: { children: (ctx: FamilyPageCtx) => ReactNode }) {
  const { ctx, gone } = useFamilyPage();
  if (gone) { saveMode('couple'); return <Navigate to="/" replace />; }
  if (!ctx) return <PageSkeleton />;
  return <>{children(ctx)}</>;
}

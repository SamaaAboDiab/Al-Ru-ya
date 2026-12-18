'use client';

import { ErrorPanel } from '@/components/ErrorPanel';

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return <ErrorPanel retry={retry} digest={digest} />;
}

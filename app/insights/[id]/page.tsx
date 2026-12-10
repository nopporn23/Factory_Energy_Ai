import { notFound } from 'next/navigation';
import { UTILITIES } from '@/lib/utilities';
import InsightReport from '@/components/InsightReport';

export function generateStaticParams() { return UTILITIES.map((u) => ({ id: u.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UTILITIES.some((u) => u.id === id)) notFound();
  return <InsightReport id={id} />;
}

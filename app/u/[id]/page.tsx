import { notFound } from 'next/navigation';
import { UTILITIES } from '@/lib/utilities';
import UtilityDetail from '@/components/UtilityDetail';

export function generateStaticParams() { return UTILITIES.map((u) => ({ id: u.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UTILITIES.some((u) => u.id === id)) notFound();
  return <UtilityDetail id={id} />;
}

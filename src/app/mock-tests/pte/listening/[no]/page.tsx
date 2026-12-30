import { notFound } from 'next/navigation';
import { SkillTest } from '@/components/pte/skill-test';
import { SKILL_TESTS } from '@/lib/skill-test';

export default async function Page({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  if (!SKILL_TESTS.includes(no)) notFound();
  return <SkillTest key={no} kind="listening" no={no} />;
}

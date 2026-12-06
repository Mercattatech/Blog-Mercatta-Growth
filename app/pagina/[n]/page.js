import { notFound } from 'next/navigation';
import { HomePage } from '@/components/HomePage';
import { getCurrentTenant, getRequestBaseUrl } from '@/lib/currentTenant';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const { n } = await params;
  const { tenant } = await getCurrentTenant();
  const base = await getRequestBaseUrl(tenant);
  return { title: `Artigos — página ${n}`, alternates: { canonical: `${base}/pagina/${n}/` } };
}

export default async function Page({ params }) {
  const { n } = await params;
  const page = Number(n);
  if (!Number.isInteger(page) || page < 2) notFound();
  return <HomePage page={page} />;
}

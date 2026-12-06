import './admin.css';
import { optionalUser } from '@/lib/guard.js';
import { getCurrentTenant } from '@/lib/currentTenant.js';

export async function generateMetadata() {
  let tenant = null;
  try {
    const user = await optionalUser();
    tenant = user?.tenant || null;
  } catch {}

  if (!tenant) {
    try {
      const res = await getCurrentTenant();
      tenant = res?.tenant || null;
    } catch {}
  }

  const name = tenant?.name || 'do Blog';
  const icon = tenant?.favicon_url || tenant?.logo_url || '/img/logo.png';

  return {
    title: { default: `Painel ${name}`, template: `%s | Painel ${name}` },
    icons: { icon, shortcut: icon, apple: icon },
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function AdminRoot({ children }) {
  return children;
}

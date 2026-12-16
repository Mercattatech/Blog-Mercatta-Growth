import { requireUser } from '@/lib/guard.js';
import { query } from '@/lib/db.js';
import { getTraining } from '@/lib/settings.js';
import { aiConfigured } from '@/lib/ai.js';
import TrainingForm from '@/components/admin/TrainingForm.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Treinar a IA' };

export default async function TrainingPage() {
  const user = await requireUser({ admin: true });
  const tenantId = user.tenant_id || 1;
  const training = await getTraining(tenantId);
  const refs = training.reference_post_ids.length
    ? await query(
        'SELECT id, title FROM posts WHERE id = ANY($1::int[]) AND deleted_at IS NULL AND tenant_id = $2',
        [training.reference_post_ids, tenantId]
      )
    : [];
  return (
    <TrainingForm
      key={tenantId}
      initial={training}
      refs={refs}
      aiOn={aiConfigured()}
      model={process.env.GEMINI_MODEL || 'gemini-flash-latest'}
    />
  );
}

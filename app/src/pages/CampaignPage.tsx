import { useMemo } from 'preact/hooks';
import type { AppData } from '../data';
import { useT } from '../i18n';
import { standaloneView, useViews } from '../listings';
import { decodeCampaign } from '../share';
import { getShared } from '../sharedLedger';
import { getDonations } from '../store';
import { PetDetail } from './PetPage';

export function CampaignPage({ data, encoded }: { data: AppData; encoded: string }) {
  const { t } = useT();
  const views = useViews(data);
  const campaign = useMemo(() => decodeCampaign(encoded), [encoded]);
  if (!campaign)
    return (
      <div class="empty" role="alert" data-testid="campaign-invalid">
        <h1>{t('campaign.invalid')}</h1>
        <a class="btn" href="#/">
          {t('pet.back')}
        </a>
      </div>
    );
  const local = views.byId.get(campaign.id);
  const v = local ?? standaloneView(data, campaign, getDonations(), getShared());
  return <PetDetail v={v} data={data} sharedNote={!local} allVisitors={views.shared !== null} />;
}

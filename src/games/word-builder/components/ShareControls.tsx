import { useShareMenu } from '../hooks/useShareMenu';
import type { ShareContent } from '../types/share';
import { ShareDialog } from './ShareDialog';
import { useI18n } from '../hooks/useI18n';
import { Button } from '../../../components/Button';

type Props = { content: ShareContent };

/** The Share button of the results, with its menu. */
export const ShareControls = ({ content }: Props) => {
  const { t } = useI18n();
  const share = useShareMenu(content);
  return (
    <>
      <Button size="lg" variant="secondary" onClick={share.onShare}>
        {t('share.button')}
      </Button>
      {share.sheetFirst && (
        <Button variant="link" size="lg" onClick={share.openMenu}>
          {t('share.other')}
        </Button>
      )}
      <output className="w-full min-h-6 text-slate-300">{share.nativeStatus === 'copied' && t('share.copied')}{share.nativeStatus === 'failed' && t('share.failed')}</output>
      {share.open && (
        <ShareDialog
          links={share.links}
          copyStatus={share.copyStatus}
          linkStatus={share.linkStatus}
          imageStatus={share.imageStatus}
          saveStatus={share.saveStatus}
          phone={share.sheetFirst}
          onFollow={share.followLink}
          onCopy={share.copy}
          onShareImage={share.shareImage}
          onSaveImage={share.saveImage}
          onClose={share.closeMenu}
        />
      )}
    </>
  );
};

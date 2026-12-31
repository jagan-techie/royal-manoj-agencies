import { MessageCircle, Users, Sparkles, BellRing, ArrowUpRight } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { buildWhatsAppUrl } from '../../lib/format';

export function WhatsAppCommunityCard() {
  const { settings } = useSiteConfig();
  const { t } = useLanguage();

  const communityUrl = settings.whatsappCommunityUrl?.trim() || '';
  const hasDirectInvite = Boolean(communityUrl);
  const requestInviteUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.ownerName || 'B. Manoj Kumar'}, please add me to the ${settings.businessName || 'Royal Manoj Agencies'} WhatsApp Community group for stock updates and spare parts support.`
  );

  const joinHref = hasDirectInvite ? communityUrl : requestInviteUrl;

  if (!joinHref) return null;

  const perks = [
    {
      icon: BellRing,
      label: t('community.perk1Title'),
      desc: t('community.perk1Desc'),
    },
    {
      icon: Users,
      label: t('community.perk2Title'),
      desc: t('community.perk2Desc'),
    },
    {
      icon: Sparkles,
      label: t('community.perk3Title'),
      desc: t('community.perk3Desc'),
    },
  ];

  return (
    <section
      id="whatsapp-community"
      className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10"
    >
      <div className="preserve-dark relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-[radial-gradient(ellipse_at_12%_20%,rgba(16,185,129,0.16),transparent_48%),radial-gradient(ellipse_at_88%_85%,rgba(244,155,90,0.11),transparent_50%),linear-gradient(135deg,#0D1E2E_0%,#0B1629_55%,#060B16_100%)] p-6 shadow-[0_24px_60px_-20px_rgba(2,6,18,0.85),inset_0_1px_0_rgba(167,243,208,0.14)] sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              <MessageCircle className="h-3.5 w-3.5" />
              {t('community.badge')}
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold leading-[1.2] tracking-[0.01em] text-[#F7F5EF] sm:text-4xl">
              {t('community.title')}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#CCD5E3]">
              {t('community.desc')}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={joinHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#04140E] shadow-[0_8px_22px_-6px_rgba(16,185,129,0.5)] touch-manipulation transition-all hover:bg-emerald-400"
              >
                <MessageCircle className="h-4 w-4" />
                {hasDirectInvite ? t('community.joinBtn') : t('community.requestBtn')}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <span className="text-xs text-[#96A5BD]">
                {hasDirectInvite ? t('community.hintDirect') : t('community.hintRequest')}
              </span>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
            {perks.map((p) => (
              <div
                key={p.label}
                className="flex items-start gap-3.5 rounded-2xl border border-white/[0.08] bg-[#060B16]/55 p-4 backdrop-blur-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/12 text-emerald-300">
                  <p.icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#F7F5EF]">{p.label}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[#96A5BD]">{p.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

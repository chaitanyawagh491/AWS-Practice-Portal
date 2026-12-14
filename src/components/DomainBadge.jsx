import React from 'react';
import { Layers, ShieldCheck, Server, CreditCard } from 'lucide-react';

const DOMAIN_STYLES = {
  'Cloud Concepts': {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
    Icon: Layers,
    weight: '24%',
  },
  'Security and Compliance': {
    bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-600',
    Icon: ShieldCheck,
    weight: '30%',
  },
  'Cloud Technology and Services': {
    bg: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-600',
    Icon: Server,
    weight: '34%',
  },
  'Billing, Pricing and Support': {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    Icon: CreditCard,
    weight: '12%',
  },
};

export default function DomainBadge({ domain, showWeight = false, needsReview = false, size = 'sm' }) {
  const cfg = DOMAIN_STYLES[domain] || DOMAIN_STYLES['Cloud Technology and Services'];
  const Icon = cfg.Icon;
  const padding = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${cfg.bg} ${padding}`}
      title={
        needsReview
          ? 'Topic assignment flagged for review because question spans multiple AWS domains.'
          : `${domain} (CLF-C02 weight: ${cfg.weight})`
      }
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{domain}</span>
      {showWeight && <span className="opacity-70">({cfg.weight})</span>}
      {needsReview && (
        <span className="ml-0.5 rounded bg-amber-200/80 px-1 text-[10px] font-semibold text-amber-900">
          Review
        </span>
      )}
    </span>
  );
}

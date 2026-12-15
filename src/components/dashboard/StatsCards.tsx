import React from 'react';
import { Briefcase, GraduationCap, Clock, Mail } from 'lucide-react';
import { DashboardStats } from '../../types';

interface StatsCardsProps {
  stats: DashboardStats;
}

export const StatsCards: React.FC<StatsCardsProps> = ({ stats }) => {
  const cards = [
    {
      title: 'Project Requests',
      value: stats.total.partnerships,
      today: stats.today.partnerships,
      icon: Briefcase,
      iconColor: 'blue',
    },
    {
      title: 'Applications',
      value: stats.total.applications,
      today: stats.today.applications,
      icon: GraduationCap,
      iconColor: 'teal',
    },
    {
      title: 'Messages & Product Interest',
      value: stats.total.leads,
      today: stats.today.leads,
      icon: Mail,
      iconColor: 'purple',
    },
    {
      title: 'Waiting for a Reply',
      value: stats.pending,
      subtitle: 'Everything still marked pending',
      icon: Clock,
      iconColor: 'amber',
    },
  ];

  const getIconBg = (color: string) => {
    switch (color) {
      case 'blue': return 'bg-blue-500/10';
      case 'teal': return 'bg-teal-500/10';
      case 'amber': return 'bg-amber-500/10';
      case 'purple': return 'bg-purple-500/10';
      default: return 'bg-slate-500/10';
    }
  };

  const getIconColor = (color: string) => {
    switch (color) {
      case 'blue': return 'text-blue-500';
      case 'teal': return 'text-teal-500';
      case 'amber': return 'text-amber-500';
      case 'purple': return 'text-purple-500';
      default: return 'text-body';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {cards.map((card, index) => (
        <div key={index} className="bg-page rounded-xl p-6 shadow-sm border border-line">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-body">{card.title}</p>
              <p className="text-3xl font-bold text-ink">{card.value}</p>
            </div>
            <div className={`p-3 ${getIconBg(card.iconColor)} rounded-xl`}>
              <card.icon className={`w-6 h-6 ${getIconColor(card.iconColor)}`} />
            </div>
          </div>
          <div className="mt-2 text-xs text-body">
            {card.today !== undefined && (
              <span className="text-emerald-700">+{card.today} today</span>
            )}
            {card.subtitle && <span>{card.subtitle}</span>}
          </div>
        </div>
      ))}
    </div>
  );
};

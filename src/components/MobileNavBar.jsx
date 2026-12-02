import React from 'react';
import { LayoutGrid } from 'lucide-react';
import { ChatsTabIcon, CommunitiesIcon, CallsTabIcon } from './WhatsAppIcons';
import { useLanguage } from '../contexts/LanguageContext';

export default function MobileNavBar({ activeTab, setActiveTab, unreadTotal = 0 }) {
  const { t } = useLanguage();

  const tabs = [
    { id: 'chats', label: t('chats'), icon: ChatsTabIcon, badge: unreadTotal },
    { id: 'communities', label: t('communities'), icon: CommunitiesIcon },
    { id: 'calls', label: t('calls'), icon: CallsTabIcon },
    { id: 'hub', label: 'Hub', icon: LayoutGrid },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[74px] bg-white/95 dark:bg-[#111b21]/95 backdrop-blur-md border-t border-black/[0.06] dark:border-white/[0.06] flex items-center justify-around z-30 select-none px-2 pb-[env(safe-area-inset-bottom)] transition-colors">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className="flex-1 flex flex-col items-center justify-center py-1 cursor-pointer min-w-0"
          >
            <div
              className={`relative px-5 py-1.5 rounded-full flex items-center justify-center transition-all duration-150 ${
                isActive
                  ? 'bg-[#d9fdd3] text-[#008069] dark:bg-[#005c4b] dark:text-[#25d366]'
                  : 'text-[#54656f] dark:text-[#8696a0]'
              }`}
            >
              <Icon className="w-6 h-6" active={isActive} />

              {tab.badge && tab.badge > 0 ? (
                <span className="font-numeric absolute -top-0.5 right-2 px-1.5 min-w-[18px] h-[18px] text-[10.5px] font-bold rounded-full bg-[#1DAA61] text-white flex items-center justify-center shadow-xs">
                  {tab.badge}
                </span>
              ) : null}
            </div>

            <span
              className={`text-[13px] leading-tight mt-1 truncate max-w-full px-1 ${
                isActive
                  ? 'text-[#111b21] dark:text-white font-bold'
                  : 'text-[#54656f] dark:text-[#8696a0] font-semibold'
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

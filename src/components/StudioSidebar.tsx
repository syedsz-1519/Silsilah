import type { User } from 'firebase/auth';
import {
  Box,
  Cloud,
  Film,
  GitBranch,
  Grid,
  Home,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useReelStore } from '../store/useReelStore';

export type AppNavTab =
  | 'home'
  | 'templates'
  | 'editor'
  | 'lineage'
  | 'medialab'
  | 'worlds'
  | 'livechat'
  | 'advanced';

interface StudioSidebarProps {
  activeNav: AppNavTab;
  collapsed: boolean;
  mobileOpen: boolean;
  uiTheme: 'light' | 'dark';
  firebaseUser: User | null;
  onSelectNav: (tab: AppNavTab) => void;
  onNewReel: () => void;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onOpenCloudReels: () => void;
  onOpenAudioStudio: () => void;
  onOpenQA: () => void;
}

const NAV_ITEMS: {
  id: AppNavTab;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'templates', label: 'Templates', icon: Grid },
  { id: 'editor', label: 'Reel Studio', icon: PenTool },
  { id: 'lineage', label: 'Lineage', icon: GitBranch },
  { id: 'medialab', label: 'AI Media Lab', icon: Film },
  { id: 'worlds', label: '3D & Genie 4', icon: Box },
  { id: 'livechat', label: 'Live & Chat', icon: MessageSquare },
  { id: 'advanced', label: 'Pro IDE', icon: SlidersHorizontal },
];

function getAccountInitial(user: User | null): string {
  if (!user) return 'S';
  const source = user.displayName || user.email || 'S';
  return source.trim().charAt(0).toUpperCase() || 'S';
}

export function StudioSidebar({
  activeNav,
  collapsed,
  mobileOpen,
  uiTheme,
  firebaseUser,
  onSelectNav,
  onNewReel,
  onToggleCollapse,
  onOpenMobile,
  onCloseMobile,
  onToggleTheme,
  onOpenCloudReels,
  onOpenAudioStudio,
  onOpenQA,
}: StudioSidebarProps) {
  const projectHistory = useReelStore((s) => s.projectHistory);
  const loadHistoryEntry = useReelStore((s) => s.loadHistoryEntry);
  const removeHistoryEntry = useReelStore((s) => s.removeHistoryEntry);
  const addToast = useReelStore((s) => s.addToast);

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isRailCollapsed = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#F3F1EC] text-[#18181B] dark:bg-[#1B1B19] dark:text-[#F4F3EE]">
        {/* Brand + Collapse Toggle */}
        <div
          className={`flex h-14 shrink-0 items-center px-3 ${
            isRailCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isRailCollapsed && (
            <button
              type="button"
              onClick={() => {
                onSelectNav('home');
                if (isMobileDrawer) onCloseMobile();
              }}
              className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition hover:bg-[#EAE7DF]/70 focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:hover:bg-[#252522]"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="truncate font-headline text-[15px] font-semibold tracking-tight whitespace-nowrap">
                Silsilah
              </span>
            </button>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#6B6A65] transition hover:bg-[#EAE7DF] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isRailCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isRailCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6B6A65] transition hover:bg-[#EAE7DF] hover:text-[#18181B] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE]"
            >
              {isRailCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Primary "+ New Reel" Action (Claude / Gemini style) */}
        <div className={`px-3 pb-3 ${isRailCollapsed ? 'flex justify-center' : ''}`}>
          <button
            type="button"
            onClick={() => {
              onNewReel();
              if (isMobileDrawer) onCloseMobile();
            }}
            title="New Reel"
            aria-label="New Reel"
            className={`flex h-9 cursor-pointer items-center rounded-lg border border-[#E5E3DC] bg-white text-[13px] font-medium text-[#18181B] shadow-2xs transition hover:border-[#D3D0C7] hover:bg-[#FAF9F5] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:border-[#343430] dark:bg-[#252522] dark:text-[#F4F3EE] dark:hover:bg-[#2D2D29] ${
              isRailCollapsed ? 'w-10 justify-center px-0' : 'w-full gap-2 px-3'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-[#34D399]" />
            {!isRailCollapsed && (
              <span className="truncate whitespace-nowrap">New Reel</span>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Studio workspace navigation"
          className="space-y-0.5 px-2.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isRailCollapsed ? item.label : undefined}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 cursor-pointer items-center rounded-lg text-[13px] transition focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none ${
                  isRailCollapsed ? 'mx-auto w-10 justify-center px-0' : 'w-full gap-2.5 px-2.5'
                } ${
                  active
                    ? 'border border-[#E5E3DC] bg-white font-semibold text-[#18181B] shadow-2xs dark:border-[#343430] dark:bg-[#262623] dark:text-[#F4F3EE]'
                    : 'border border-transparent font-medium text-[#52524E] hover:bg-[#EAE7DF]/75 hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-[#0F766E] dark:text-[#34D399]'
                      : 'text-[#6B6A65] dark:text-[#8E8D87]'
                  }`}
                />
                {!isRailCollapsed && (
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Recent Reels History (Visible when expanded) */}
        {!isRailCollapsed ? (
          <div className="mt-5 flex min-h-0 flex-1 flex-col border-t border-[#E5E3DC]/80 px-3 pt-3.5 dark:border-[#2F2F2C]">
            <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-medium text-[#6B6A65] dark:text-[#8E8D87]">
              <span>Recent Reels</span>
              {projectHistory.length > 0 && (
                <span className="font-code tabular-nums">
                  {projectHistory.length}
                </span>
              )}
            </div>

            <div className="flex-1 space-y-0.5 overflow-y-auto pr-0.5">
              {projectHistory.length === 0 ? (
                <p className="px-1 py-2 text-[11px] leading-relaxed text-[#8D8B84] dark:text-[#7C7B75]">
                  Generated reels appear here for instant reload.
                </p>
              ) : (
                projectHistory.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center gap-1 rounded-lg px-2 py-1.5 transition hover:bg-[#EAE7DF]/75 dark:hover:bg-[#252522]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        loadHistoryEntry(item);
                        onSelectNav('editor');
                        if (isMobileDrawer) onCloseMobile();
                        addToast({
                          kind: 'info',
                          title: 'Loaded Recent Reel',
                          message: item.headline || item.title,
                        });
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none"
                    >
                      <p className="truncate text-xs font-medium text-[#18181B] dark:text-[#F4F3EE]">
                        {item.headline || item.title}
                      </p>
                      <p className="truncate font-code text-[10px] text-[#6B6A65] tabular-nums dark:text-[#8E8D87]">
                        {item.durationSec}s · {item.resolution}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeHistoryEntry(item.id)}
                      aria-label={`Remove ${item.headline || item.title}`}
                      className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[#8D8B84] opacity-0 transition group-hover:opacity-100 hover:text-rose-600 focus-visible:opacity-100 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Footer: Quick Studio Utilities, Theme & Account */}
        <div className="shrink-0 border-t border-[#E5E3DC] p-2.5 dark:border-[#2F2F2C]">
          <div
            className={`mb-2 flex gap-1 ${
              isRailCollapsed ? 'flex-col items-center' : 'items-center justify-between'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onOpenAudioStudio();
                if (isMobileDrawer) onCloseMobile();
              }}
              title="Audio & Waveform Mixer"
              aria-label="Audio & Waveform Mixer"
              className={`flex h-8 cursor-pointer items-center rounded-lg text-xs font-medium text-[#52524E] transition hover:bg-[#EAE7DF] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE] ${
                isRailCollapsed ? 'w-10 justify-center' : 'gap-1.5 px-2'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
              {!isRailCollapsed && <span className="whitespace-nowrap">Audio</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenQA();
                if (isMobileDrawer) onCloseMobile();
              }}
              title="Quality Check"
              aria-label="Quality Check"
              className={`flex h-8 cursor-pointer items-center rounded-lg text-xs font-medium text-[#52524E] transition hover:bg-[#EAE7DF] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE] ${
                isRailCollapsed ? 'w-10 justify-center' : 'gap-1.5 px-2'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              {!isRailCollapsed && <span className="whitespace-nowrap">QA</span>}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={`Switch to ${uiTheme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label={`Switch to ${uiTheme === 'dark' ? 'light' : 'dark'} theme`}
              className={`flex h-8 cursor-pointer items-center rounded-lg text-xs font-medium text-[#52524E] transition hover:bg-[#EAE7DF] hover:text-[#18181B] dark:text-[#A1A09A] dark:hover:bg-[#252522] dark:hover:text-[#F4F3EE] ${
                isRailCollapsed ? 'w-10 justify-center' : 'gap-1.5 px-2'
              }`}
            >
              {uiTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
              )}
              {!isRailCollapsed && (
                <span className="whitespace-nowrap">
                  {uiTheme === 'dark' ? 'Light' : 'Dark'}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenCloudReels();
              if (isMobileDrawer) onCloseMobile();
            }}
            title={
              firebaseUser?.email
                ? `Account: ${firebaseUser.email}`
                : 'Cloud Reels & Account'
            }
            aria-label="Open Cloud Reels and Account"
            className={`flex h-10 cursor-pointer items-center rounded-lg transition hover:bg-[#EAE7DF]/80 focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:outline-none dark:hover:bg-[#252522] ${
              isRailCollapsed ? 'mx-auto w-10 justify-center px-0' : 'w-full gap-2.5 px-2'
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-xs font-semibold text-white dark:bg-[#F4F3EE] dark:text-[#141413]">
              {getAccountInitial(firebaseUser)}
            </span>
            {!isRailCollapsed && (
              <>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-medium text-[#18181B] dark:text-[#F4F3EE]">
                    {firebaseUser?.displayName ||
                      firebaseUser?.email ||
                      'Creator Account'}
                  </p>
                  <p className="truncate text-[10px] text-[#6B6A65] dark:text-[#8E8D87]">
                    {firebaseUser ? 'Cloud Synced' : 'Sign in · Cloud Reels'}
                  </p>
                </div>
                <Cloud className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-[#34D399]" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        aria-label="Primary Sidebar"
        className={`hidden h-full shrink-0 border-r border-[#E5E3DC] transition-[width] duration-200 ease-out lg:block dark:border-[#2F2F2C] ${
          collapsed ? 'w-[64px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slim Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-[#E5E3DC] bg-[#FAF9F5]/95 px-3.5 backdrop-blur-md lg:hidden dark:border-[#2F2F2C] dark:bg-[#141413]/95">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-label="Open navigation drawer"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#52524E] transition hover:bg-[#EAE7DF] dark:text-[#A1A09A] dark:hover:bg-[#252522]"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectNav('home')}
            className="flex cursor-pointer items-center gap-2"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0F766E] text-white dark:bg-[#10B981] dark:text-[#042F2E]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="font-headline text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
              Silsilah
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${uiTheme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#52524E] dark:border-[#2F2F2C] dark:bg-[#21211F] dark:text-[#A1A09A]"
          >
            {uiTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#0F766E]" />
            )}
          </button>
          <button
            type="button"
            onClick={onNewReel}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white whitespace-nowrap dark:bg-[#10B981] dark:text-[#042F2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Reel</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 h-full w-[264px] border-r border-[#E5E3DC] shadow-xl dark:border-[#2F2F2C]">
            {renderSidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}

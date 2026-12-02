import React, { useState } from 'react';
import { Code2, Trophy, Share2, BookmarkPlus, ExternalLink, Flame, Building2, FileSpreadsheet, Loader2, ArrowLeft } from 'lucide-react';
import { useGoogleAuth, exportTrackerToGoogleSheets, downloadSpreadsheetCsvFallback } from '../lib/googleApis';

const DAILY_CHALLENGE = {
  id: 'lc_daily',
  platform: 'LeetCode Daily',
  title: 'Subarray Sum Equals K',
  difficulty: 'Medium',
  companies: ['Google', 'Amazon', 'Microsoft'],
  pattern: 'Prefix Sum + Hash Map • O(N) Time / O(N) Space',
  url: 'https://leetcode.com/problems/subarray-sum-equals-k/',
  starterCode: `\`\`\`cpp
int subarraySum(vector<int>& nums, int k) {
  unordered_map<int, int> freq{{0, 1}};
  int sum = 0, count = 0;
  for (int x : nums) {
    sum += x;
    if (freq.count(sum - k)) count += freq[sum - k];
    freq[sum]++;
  }
  return count;
}
\`\`\``,
};

const UPCOMING_CONTESTS = [
  { platform: 'LeetCode', title: 'Weekly Contest 438', schedule: 'Sunday, 8:00 AM IST', url: 'https://leetcode.com/contest/' },
  { platform: 'GeeksforGeeks', title: 'GFG Job-A-Thon Hiring Challenge', schedule: 'Saturday, 8:00 PM IST', url: 'https://practice.geeksforgeeks.org/contests' },
  { platform: 'HackerRank', title: 'Campus SDE Mock OA Sprint', schedule: 'Friday, 7:00 PM IST', url: 'https://www.hackerrank.com/contests' },
];

const COMPANY_SHEETS = [
  {
    id: 'p1',
    title: 'Trapping Rain Water',
    platform: 'LeetCode',
    difficulty: 'Hard',
    companies: ['Google', 'Amazon', 'Adobe'],
    pattern: 'Two Pointers • O(N) Time / O(1) Space',
    url: 'https://leetcode.com/problems/trapping-rain-water/',
    starterCode: `\`\`\`cpp
int trap(vector<int>& h) {
  int l = 0, r = h.size() - 1, lmax = 0, rmax = 0, ans = 0;
  while (l < r) {
    if (h[l] < h[r]) { lmax = max(lmax, h[l]); ans += lmax - h[l++]; }
    else { rmax = max(rmax, h[r]); ans += rmax - h[r--]; }
  }
  return ans;
}
\`\`\``,
  },
  {
    id: 'p2',
    title: 'LRU Cache Design',
    platform: 'GeeksforGeeks',
    difficulty: 'Medium',
    companies: ['Amazon', 'Microsoft', 'Product'],
    pattern: 'Doubly Linked List + Hash Map • O(1)',
    url: 'https://www.geeksforgeeks.org/lru-cache-implementation/',
    starterCode: `\`\`\`python
from collections import OrderedDict
class LRUCache:
    def __init__(self, cap: int):
        self.cache = OrderedDict()
        self.cap = cap
    def get(self, key: int) -> int:
        if key not in self.cache: return -1
        self.cache.move_to_end(key)
        return self.cache[key]
\`\`\``,
  },
  {
    id: 'p3',
    title: 'Course Schedule (Cycle Detection)',
    platform: 'LeetCode',
    difficulty: 'Medium',
    companies: ['Google', 'Microsoft', 'Adobe'],
    pattern: 'Topological Sort (Kahn BFS) • O(V+E)',
    url: 'https://leetcode.com/problems/course-schedule/',
    starterCode: `\`\`\`cpp
// Kahn's BFS Indegree Check for DAG
bool canFinish(int n, vector<vector<int>>& pre) {
  vector<vector<int>> adj(n);
  vector<int> indeg(n, 0);
  for (auto& e : pre) { adj[e[1]].push_back(e[0]); indeg[e[0]]++; }
  queue<int> q;
  for (int i = 0; i < n; i++) if (indeg[i] == 0) q.push(i);
  int cnt = 0;
  while (!q.empty()) {
    int u = q.front(); q.pop(); cnt++;
    for (int v : adj[u]) if (--indeg[v] == 0) q.push(v);
  }
  return cnt == n;
}
\`\`\``,
  },
  {
    id: 'p4',
    title: 'SQL: Nth Highest Salary & Window Ranking',
    platform: 'HackerRank',
    difficulty: 'Easy',
    companies: ['Service', 'Product', 'Amazon'],
    pattern: 'SQL DENSE_RANK() • DBMS Interview Must',
    url: 'https://www.hackerrank.com/domains/sql',
    starterCode: `\`\`\`sql
SELECT DISTINCT salary
FROM (
  SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk
  FROM Employee
) t
WHERE rnk = 2;
\`\`\``,
  },
  {
    id: 'p5',
    title: 'System Design & GitHub Portfolio Blueprint',
    platform: 'GitHub',
    difficulty: 'Medium',
    companies: ['Google', 'Adobe', 'Product'],
    pattern: 'README Architecture + Live Benchmarks',
    url: 'https://github.com/explore',
    starterCode: `\`\`\`javascript
// Rate Limiter Token Bucket Middleware Sketch
export function allowRequest(bucket, capacity = 10) {
  const now = Date.now();
  bucket.tokens = Math.min(capacity, bucket.tokens + (now - bucket.last) * 0.01);
  bucket.last = now;
  if (bucket.tokens >= 1) { bucket.tokens -= 1; return true; }
  return false;
}
\`\`\``,
  },
];

const COMPANY_FILTERS = ['All', 'Google', 'Amazon', 'Microsoft', 'Adobe', 'Product', 'Service'];

function difficultyBadge(diff) {
  if (diff === 'Hard') return 'bg-rose-500/15 text-rose-600 dark:text-rose-400';
  if (diff === 'Medium') return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
  return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
}

export function LeetCodeBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M16.102 17.93l-2.697 2.607c-.466.467-1.111.662-1.823.662s-1.357-.195-1.824-.662l-4.332-4.363c-.467-.467-.702-1.15-.702-1.863s.235-1.357.702-1.824l4.319-4.38c.467-.467 1.125-.645 1.837-.645s1.357.195 1.823.662l2.697 2.606c.514.515 1.365.497 1.9-.038.535-.536.553-1.387.039-1.901l-2.609-2.636a5.055 5.055 0 0 0-2.445-1.337l2.467-2.503c.516-.514.498-1.366-.037-1.901-.535-.535-1.387-.552-1.902-.038l-10.1 10.101c-.981.982-1.494 2.337-1.494 3.835 0 1.498.513 2.895 1.494 3.875l4.347 4.361c.981.979 2.337 1.452 3.834 1.452s2.853-.512 3.835-1.494l2.609-2.637c.514-.514.496-1.365-.039-1.9s-1.386-.553-1.899-.039z"
        fill="#FFA116"
      />
      <path
        d="M20.811 13.01H10.666c-.702 0-1.27.604-1.27 1.346s.568 1.346 1.27 1.346h10.145c.701 0 1.27-.604 1.27-1.346s-.569-1.346-1.27-1.346z"
        fill="#B3B3B3"
      />
    </svg>
  );
}

export function GitHubBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export function GeeksforGeeksBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 32 20" className={className} fill="none" aria-hidden="true">
      <path
        d="M15.9 9.5H8.8c.4-2.7 2.5-4.5 5-4.5 1.7 0 3.2.8 4.1 2.1l2.4-1.8C18.9 3.3 16.6 2 13.8 2 9.1 2 5.4 5.7 5.4 10.3c0 4.6 3.7 8.2 8.4 8.2 4.3 0 7.7-2.9 8.2-7.1l-6.1-1.9z"
        fill="#2F8D46"
      />
      <path
        d="M16.1 9.5h7.1c-.4-2.7-2.5-4.5-5-4.5-1.7 0-3.2.8-4.1 2.1l-2.4-1.8C13.1 3.3 15.4 2 18.2 2c4.7 0 8.4 3.7 8.4 8.3 0 4.6-3.7 8.2-8.4 8.2-4.3 0-7.7-2.9-8.2-7.1l6.1-1.9z"
        fill="#2F8D46"
        opacity="0.88"
      />
    </svg>
  );
}

export function HackerRankBrandIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 1.5L21.5 7v10L12 22.5 2.5 17V7L12 1.5z"
        fill="#00EA64"
      />
      <path
        d="M8.4 7.5h1.8v3.6h3.6V7.5h1.8v9h-1.8v-3.7h-3.6v3.7H8.4v-9z"
        fill="#0B141A"
      />
    </svg>
  );
}

function getPlatformIcon(platform = '') {
  const p = String(platform).toLowerCase();
  if (p.includes('leetcode')) return LeetCodeBrandIcon;
  if (p.includes('github')) return GitHubBrandIcon;
  if (p.includes('geeksforgeeks') || p.includes('gfg')) return GeeksforGeeksBrandIcon;
  if (p.includes('hackerrank')) return HackerRankBrandIcon;
  return Code2;
}

const CODING_PLATFORMS = [
  {
    name: 'LeetCode',
    subtitle: 'DSA & Daily Challenge',
    url: 'https://leetcode.com/problemset/',
    Icon: LeetCodeBrandIcon,
    accentClass: 'hover:border-[#FFA116]/60 bg-amber-50/70 dark:bg-amber-500/10',
  },
  {
    name: 'GitHub',
    subtitle: 'Repos & Open Source',
    url: 'https://github.com',
    Icon: GitHubBrandIcon,
    accentClass: 'hover:border-slate-500/60 bg-slate-100/80 dark:bg-white/10 text-[#111b21] dark:text-white',
  },
  {
    name: 'GeeksforGeeks',
    subtitle: 'Practice & CS Notes',
    url: 'https://www.geeksforgeeks.org/explore',
    Icon: GeeksforGeeksBrandIcon,
    accentClass: 'hover:border-[#2F8D46]/60 bg-emerald-50/70 dark:bg-emerald-500/10',
  },
  {
    name: 'HackerRank',
    subtitle: 'Algorithms & SQL',
    url: 'https://www.hackerrank.com/domains/algorithms',
    Icon: HackerRankBrandIcon,
    accentClass: 'hover:border-[#00EA64]/60 bg-green-50/70 dark:bg-green-500/10',
  },
];

export default function EdTechPrepView({ chats = [], onSendMessageToChat, onSaveToVault, onShowToast, onBackToChats }) {
  const { token: googleToken, signIn: signInGoogle } = useGoogleAuth();
  const [companyFilter, setCompanyFilter] = useState('All');
  const [targetChatId, setTargetChatId] = useState(chats[0]?.id || 'chat_dsa_squad');
  const [exportingSheet, setExportingSheet] = useState(false);
  const [exportedSheetUrl, setExportedSheetUrl] = useState('');

  const handleExportToSheets = async () => {
    const allItems = [DAILY_CHALLENGE, ...filteredProblems];
    const rows = [
      ['Problem / Topic', 'Company Tags', 'Difficulty', 'Platform Link', 'Status', 'Notes'],
      ...allItems.map((p) => [
        `[${p.platform}] ${p.title}`,
        p.companies.join(', '),
        p.difficulty,
        p.url,
        'To Solve',
        p.pattern,
      ]),
    ];
    const sheetTitle =
      companyFilter === 'All'
        ? 'Nexo DSA & Placement Tracker — 2026'
        : `Nexo DSA & Placement Tracker — 2026 (${companyFilter})`;

    let activeToken = googleToken;
    if (!activeToken) {
      const res = await signInGoogle();
      if (!res?.ok || !res?.token) {
        const fileName = downloadSpreadsheetCsvFallback({ title: sheetTitle, rows });
        onShowToast?.(`Downloaded formatted CSV (${fileName}) — sign in with Google anytime to export directly to Google Sheets.`);
        return;
      }
      activeToken = res.token;
    }

    setExportingSheet(true);
    try {
      const { url } = await exportTrackerToGoogleSheets({
        accessToken: activeToken,
        title: sheetTitle,
        rows,
      });
      setExportedSheetUrl(url);
      window.open(url, '_blank', 'noopener,noreferrer');
      onShowToast?.('Exported styled & populated DSA tracker to Google Sheets!');
    } catch (err) {
      const fileName = downloadSpreadsheetCsvFallback({ title: sheetTitle, rows });
      onShowToast?.(`${err?.message || 'Google Sheets sync skipped'} — Downloaded CSV fallback (${fileName}).`);
    } finally {
      setExportingSheet(false);
    }
  };

  const filteredProblems = COMPANY_SHEETS.filter(
    (p) => companyFilter === 'All' || p.companies.includes(companyFilter)
  );

  const shareProblem = (prob) => {
    const formatted = `💻 **[${prob.platform}] ${prob.title}** (${prob.difficulty})\n🏢 Tags: ${prob.companies.join(', ')}\n⚡ Pattern: ${prob.pattern}\n🔗 ${prob.url}\n\n${prob.starterCode}`;
    onSendMessageToChat?.(targetChatId, { text: formatted });
    onShowToast?.(`Shared "${prob.title}" into chat!`);
  };

  const bookmarkProblem = (prob) => {
    const formatted = `💻 **[${prob.platform}] ${prob.title}** (${prob.difficulty})\n🏢 ${prob.companies.join(', ')} • ${prob.pattern}\n${prob.starterCode}`;
    onSaveToVault?.(formatted, '#DSA');
    onShowToast?.(`Saved "${prob.title}" to Study Vault (#DSA)!`);
  };

  return (
    <div className="flex-1 w-full max-w-full h-full flex flex-col bg-white dark:bg-[#0b141a] font-sans overflow-hidden overflow-x-hidden">
      {/* Header */}
      <div className="min-h-[64px] px-3 sm:px-6 py-2 bg-white dark:bg-[#111b21] border-b border-[#e9edef] dark:border-[#222e35] flex flex-wrap items-center justify-between flex-shrink-0 gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBackToChats && (
            <button
              type="button"
              onClick={onBackToChats}
              className="md:hidden p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] cursor-pointer flex-shrink-0"
              title="Back to Chats"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="p-2 rounded-xl bg-[#0055ff] text-white flex-shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-[#111b21] dark:text-white truncate">
              EdTech & Placement Prep Hub
            </h2>
            <p className="text-[11.5px] text-[#667781] dark:text-[#8696a0] truncate">
              LeetCode • GeeksforGeeks • HackerRank • GitHub
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportToSheets}
            disabled={exportingSheet}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs flex-shrink-0"
          >
            {exportingSheet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Export to Google Sheets</span>
            <span className="sm:hidden">Sheets</span>
          </button>

          <select
            value={targetChatId}
            onChange={(e) => setTargetChatId(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#111b21] text-[12px] font-semibold text-[#111b21] dark:text-white border border-black/10 dark:border-white/10 max-w-[170px]"
          >
            {chats.map((c) => (
              <option key={c.id} value={c.id}>
                Share to: {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {exportedSheetUrl && (
        <div className="px-4 sm:px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center justify-between text-[12px]">
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Live Google Sheet created with {1 + filteredProblems.length} tracked placement problems.
          </span>
          <a
            href={exportedSheetUrl}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-emerald-700 dark:text-emerald-300 underline inline-flex items-center gap-1"
          >
            <span>Open Google Sheet</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 md:pb-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Coding Platforms Quick-Launch Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#111b21] border border-black/5 dark:border-white/10 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-bold uppercase tracking-wider text-[#54656f] dark:text-[#aebac1]">
                Coding Platforms
              </h3>
              <span className="text-[11.5px] text-[#667781] dark:text-[#8696a0]">
                Click any platform to launch in a new tab
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CODING_PLATFORMS.map(({ name, subtitle, url, Icon, accentClass }) => (
                <a
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group p-3 rounded-xl border border-black/10 dark:border-white/10 transition-all flex items-center gap-3 ${accentClass}`}
                >
                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#202c33] shadow-xs flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-[13.5px] font-bold text-[#111b21] dark:text-white truncate">
                        {name}
                      </span>
                      <ExternalLink className="w-3 h-3 text-[#8696a0] group-hover:text-[#0055ff] flex-shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#667781] dark:text-[#8696a0] truncate">
                      {subtitle}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Top Grid: Daily DSA Challenge + Upcoming Contests */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Daily DSA Challenge */}
            <div className="lg:col-span-7 p-5 rounded-2xl bg-gradient-to-br from-[#0055ff]/10 via-white to-[#7b2cbf]/10 dark:from-[#0055ff]/20 dark:via-[#111b21] dark:to-[#7b2cbf]/20 border border-[#0055ff]/25 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <a
                  href={DAILY_CHALLENGE.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[11.5px] font-bold transition-colors"
                >
                  <LeetCodeBrandIcon className="w-4 h-4" />
                  <Flame className="w-3.5 h-3.5" />
                  <span>{DAILY_CHALLENGE.platform}</span>
                </a>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${difficultyBadge(DAILY_CHALLENGE.difficulty)}`}>
                  {DAILY_CHALLENGE.difficulty}
                </span>
              </div>

              <div>
                <h3 className="text-[18px] font-bold text-[#111b21] dark:text-white">
                  {DAILY_CHALLENGE.title}
                </h3>
                <p className="text-[12.5px] text-[#667781] dark:text-[#8696a0] mt-0.5">
                  {DAILY_CHALLENGE.pattern}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DAILY_CHALLENGE.companies.map((c) => (
                  <span key={c} className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-white/10 text-[11px] font-semibold text-[#111b21] dark:text-[#e9edef]">
                    {c}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => shareProblem(DAILY_CHALLENGE)}
                  className="px-3.5 py-2 rounded-xl bg-[#0055ff] hover:bg-[#0044cc] text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Problem in Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => bookmarkProblem(DAILY_CHALLENGE)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#202c33] text-[#111b21] dark:text-white text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer border border-black/10 dark:border-white/10"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[#00a884]" />
                  <span>Save to Study Vault</span>
                </button>
                <a
                  href={DAILY_CHALLENGE.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl text-[12.5px] font-semibold text-[#0055ff] dark:text-sky-400 hover:underline inline-flex items-center gap-1.5"
                >
                  <LeetCodeBrandIcon className="w-4 h-4" />
                  <span>Solve</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Upcoming Coding Contests */}
            <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#111b21] border border-black/5 dark:border-white/10 shadow-sm space-y-3">
              <h3 className="text-[15px] font-bold text-[#111b21] dark:text-white flex items-center gap-2">
                <Trophy className="w-4.5 h-4.5 text-amber-500" />
                <span>Upcoming Coding Contests</span>
              </h3>
              <div className="space-y-2.5">
                {UPCOMING_CONTESTS.map((ct, idx) => {
                  const ContestIcon = getPlatformIcon(ct.platform);
                  return (
                    <a
                      key={idx}
                      href={ct.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#0055ff] dark:text-sky-400">
                        <span className="inline-flex items-center gap-1.5">
                          <ContestIcon className="w-4 h-4" />
                          <span>{ct.platform}</span>
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </div>
                      <h4 className="text-[13.5px] font-bold text-[#111b21] dark:text-white mt-0.5">
                        {ct.title}
                      </h4>
                      <span className="text-[11.5px] text-[#667781] dark:text-[#8696a0]">
                        {ct.schedule}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Company-Tagged Interview Sheets */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-bold text-[#111b21] dark:text-white flex items-center gap-2">
                <Building2 className="w-4.5 h-4.5 text-[#00a884]" />
                <span>Company-Tagged Interview Sheets</span>
              </h3>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {COMPANY_FILTERS.map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => setCompanyFilter(comp)}
                    className={`px-3 py-1 rounded-full text-[12px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                      companyFilter === comp
                        ? 'bg-[#0055ff] text-white'
                        : 'bg-white dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1] hover:bg-black/5'
                    }`}
                  >
                    {comp}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredProblems.map((prob) => {
                const PlatformIcon = getPlatformIcon(prob.platform);
                return (
                  <div
                    key={prob.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#111b21] border border-black/5 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={prob.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${prob.title} on ${prob.platform}`}
                          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-[#e9edef] dark:hover:bg-[#2a3942] text-[12px] font-bold text-[#0055ff] dark:text-sky-400 transition-colors"
                        >
                          <PlatformIcon className="w-4 h-4 flex-shrink-0 text-[#111b21] dark:text-white" />
                          <span>{prob.platform}</span>
                          <ExternalLink className="w-3 h-3 opacity-75" />
                        </a>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${difficultyBadge(prob.difficulty)}`}>
                          {prob.difficulty}
                        </span>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <a
                          href={prob.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${prob.platform}`}
                          className="mt-0.5 p-1.5 rounded-lg bg-[#f8f9fa] dark:bg-[#202c33] border border-black/5 dark:border-white/10 hover:scale-105 transition-transform flex-shrink-0 text-[#111b21] dark:text-white"
                        >
                          <PlatformIcon className="w-4 h-4" />
                        </a>
                        <div className="min-w-0">
                          <h4 className="text-[15px] font-bold text-[#111b21] dark:text-white">
                            {prob.title}
                          </h4>
                          <p className="text-[12px] text-[#667781] dark:text-[#8696a0]">
                            {prob.pattern}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {prob.companies.map((c) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded-md bg-[#f0f2f5] dark:bg-[#202c33] text-[11px] font-semibold text-[#54656f] dark:text-[#aebac1]"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                      <button
                        type="button"
                        onClick={() => shareProblem(prob)}
                        className="px-3 py-1.5 rounded-xl bg-[#0055ff] hover:bg-[#0044cc] text-white text-[12px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Card</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => bookmarkProblem(prob)}
                        className="px-3 py-1.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-[#111b21] dark:text-white text-[12px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-[#00a884]" />
                        <span>Vault</span>
                      </button>
                      <a
                        href={prob.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto text-[12px] font-semibold text-[#0055ff] dark:text-sky-400 hover:underline inline-flex items-center gap-1.5"
                      >
                        <PlatformIcon className="w-3.5 h-3.5 text-[#111b21] dark:text-white" />
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

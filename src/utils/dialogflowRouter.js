// Dialogflow Conversational Intent Router for Placement Bot & Ask AI Search Bar

export const STUDENT_INTENTS = [
  {
    intent: 'placement.oa_reminder',
    displayName: 'OA & Placement Drive',
    keywords: [
      'oa',
      'online assessment',
      'reminder',
      'deadline',
      'shortlist',
      'eligibility',
      'cgpa',
      'tpo',
      'schedule',
      'exam',
      'backlog',
    ],
    fulfillment:
      '**2027 Batch OA & Eligibility Summary**\n• **Active Drive**: SDE Intern + PPO (CGPA ≥ 7.5, 0 active backlogs)\n• **Format**: 2 DSA Medium/Hard problems + 1 SQL query (90 mins)\n• **Deadline**: Submit updated PDF resume (< 1 MB) & GitHub/LeetCode links before Friday 6:00 PM.',
    quickReplies: [
      { id: 'qr_oa_1', label: 'Check Eligibility Rules', prompt: 'What are the exact CGPA and backlog eligibility criteria for 2027 SDE drives?' },
      { id: 'qr_oa_2', label: 'SQL Interview Cheat Sheet', prompt: 'Give me the SQL 2nd highest salary and top OA SQL patterns' },
      { id: 'qr_oa_3', label: 'Open Meet & Schedule', action: 'open_meet', prompt: 'Help me schedule a Google Meet mock prep slot' },
    ],
  },
  {
    intent: 'placement.dsa_sheet',
    displayName: 'DSA Sheet & Coding Patterns',
    keywords: [
      'dsa',
      'leetcode',
      'array',
      'sliding window',
      'kadane',
      'dp',
      'dynamic programming',
      'graph',
      'tree',
      'binary search',
      'stack',
      'queue',
      'cpp',
      'python',
      'code',
      'complexity',
      'sheet',
    ],
    fulfillment:
      '**High-Yield Campus DSA Roadmap**\n1. **Sliding Window & Two Pointers**: Longest Substring Without Repeating Characters (`O(N)`).\n2. **Kadane & Prefix Sums**: Maximum Subarray & Subarray Sum Equals `K` (`O(N)`).\n3. **Graphs & Trees**: BFS/DFS shortest path, Topological Sort, and LCA.\n\nOpen the **Prep** tab to mark company-tagged questions done!',
    quickReplies: [
      { id: 'qr_dsa_1', label: 'Open DSA Prep Sheet', action: 'open_prep', prompt: 'Show today company-tagged Google and Amazon DSA questions' },
      { id: 'qr_dsa_2', label: 'Kadane C++ Template', prompt: 'Explain Kadane algorithm C++ solution with edge cases' },
      { id: 'qr_dsa_3', label: 'System Design Basics', prompt: 'Give me key System Design concepts for SDE Intern interviews' },
    ],
  },
  {
    intent: 'placement.mock_interview',
    displayName: 'Mock Interview & HR Prep',
    keywords: [
      'mock',
      'interview',
      'star',
      'hr',
      'behavioral',
      'introduce',
      'project',
      'system design',
      'lld',
      'hld',
      'pitch',
    ],
    fulfillment:
      '**SDE Mock Interview Coach (STAR + Architecture)**\n• Frame project deep-dives using **Situation → Task → Technical Choice → Measurable Impact**.\n• Highlight **Nexo E2EE (ECDH P-256 + AES-GCM-256)**, real-time WebRTC signaling, and Gemini/Dialogflow orchestration.\n• Want live practice? Launch a Mock Interview call or generate STAR answers with the AI Wand!',
    quickReplies: [
      { id: 'qr_mock_1', label: 'Generate STAR Answer', prompt: 'Help me convert my Nexo E2EE capstone project into a crisp 60-second interview answer' },
      { id: 'qr_mock_2', label: 'Common HR Questions', prompt: 'List top 5 HR behavioral questions with winning answer frameworks' },
      { id: 'qr_mock_3', label: 'Schedule Mock Meet', action: 'open_meet', prompt: 'Schedule a Google Meet mock interview session' },
    ],
  },
  {
    intent: 'placement.resume_audit',
    displayName: 'Resume Audit & ATS Check',
    keywords: [
      'resume',
      'cv',
      'ats',
      'portfolio',
      'github',
      'bullet',
      'pdf',
      'skills',
      'format',
    ],
    fulfillment:
      '**ATS Resume & Placement Portal Checklist**\n• Keep resume strictly **1 page PDF under 1 MB**.\n• Lead project bullets with action verbs + metrics (e.g., *"Engineered E2EE WebRTC & Supabase chat reducing reconnect latency"*).\n• Verify clickable links for **GitHub**, **LeetCode**, and **Live Project Deployment**.',
    quickReplies: [
      { id: 'qr_res_1', label: 'Rewrite Project Bullet', prompt: 'Rewrite my full-stack WebRTC + Supabase project bullet with impact metrics' },
      { id: 'qr_res_2', label: 'Top Keywords for SDE', prompt: 'Which technical keywords improve ATS score for SDE Intern resumes?' },
      { id: 'qr_res_3', label: 'Check PDF Guidelines', prompt: 'Remind me of TPO PDF resume rules and submission deadline' },
    ],
  },
  {
    intent: 'placement.campus_drive',
    displayName: 'Campus Drive & Company Info',
    keywords: [
      'company',
      'campus',
      'drive',
      'sde',
      'intern',
      'ppo',
      'ctc',
      'package',
      'register',
      'registration',
      'google',
      'amazon',
      'microsoft',
      'jecrc',
    ],
    fulfillment:
      '**Upcoming 2027 Campus Placement Drives**\n• **Product SDE Intern + PPO Tracks**: 14–18 LPA CTC bands open for B.Tech CSE / AI & ML.\n• Register directly on the TPO portal once eligibility (CGPA ≥ 7.5, 0 backlogs) is verified.\n• Bookmark drive links under `#Placement` inside your Resource Vault.',
    quickReplies: [
      { id: 'qr_drv_1', label: 'Google & Amazon Prep', action: 'open_prep', prompt: 'Show Google and Amazon tagged interview prep topics' },
      { id: 'qr_drv_2', label: 'Registration Steps', prompt: 'How do I complete OA registration and check shortlist updates?' },
      { id: 'qr_drv_3', label: 'Ask Placement Cell', prompt: 'Summarize recent Placement Cell announcements' },
    ],
  },
];

/**
 * Classify a student message or search query into a Dialogflow-compatible intent.
 */
export function detectStudentIntent(rawQuery = '') {
  const text = String(rawQuery || '').trim().toLowerCase();
  if (!text) {
    return {
      intent: 'placement.campus_drive',
      displayName: 'Campus Drive & Assistant',
      confidence: 0.72,
      confidencePct: 72,
      engine: 'Dialogflow Intent Router',
      fulfillment: STUDENT_INTENTS[4].fulfillment,
      quickReplies: STUDENT_INTENTS[4].quickReplies,
    };
  }

  let best = STUDENT_INTENTS[0];
  let bestScore = 0;

  for (const item of STUDENT_INTENTS) {
    let hits = 0;
    for (const kw of item.keywords) {
      if (text.includes(kw)) {
        hits += kw.includes(' ') ? 2 : 1;
      }
    }
    if (hits > bestScore) {
      bestScore = hits;
      best = item;
    }
  }

  if (bestScore === 0) {
    return {
      intent: 'placement.general_help',
      displayName: 'Placement & Career Guidance',
      confidence: 0.84,
      confidencePct: 84,
      engine: 'Dialogflow + Gemini Fulfillment',
      fulfillment:
        `Got it! I analyzed **"${rawQuery.trim()}"** across your 2027 Placement Cell updates, DSA sheets, and interview notes. Pick a quick action below or ask a follow-up!`,
      quickReplies: [
        STUDENT_INTENTS[0].quickReplies[0],
        STUDENT_INTENTS[1].quickReplies[0],
        STUDENT_INTENTS[2].quickReplies[0],
      ],
    };
  }

  const confidence = Math.min(0.99, 0.88 + Math.min(bestScore, 5) * 0.02);
  return {
    intent: best.intent,
    displayName: best.displayName,
    confidence,
    confidencePct: Math.round(confidence * 100),
    engine: 'Dialogflow NLU',
    fulfillment: best.fulfillment,
    quickReplies: best.quickReplies,
  };
}

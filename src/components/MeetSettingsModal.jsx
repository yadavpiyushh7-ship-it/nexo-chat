import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Volume2,
  Video,
  VideoOff,
  History,
  Settings as SettingsIcon,
  FileText,
  Mic,
  Download,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { getFilteredMediaDevices, openPreferredMediaStream } from '../lib/mediaDevices';

const MEET_SETTINGS_KEY = 'nexo_meet_settings_v1';

export function readMeetSettings() {
  try {
    const raw = localStorage.getItem(MEET_SETTINGS_KEY);
    if (raw) {
      return {
        autoDeleteHistory: '18 Months',
        sendDiagnostics: true,
        desktopNotifications: true,
        leaveEmptyCalls: true,
        onlyContactsCanCall: false,
        phoneNumber: '',
        autoNoteTaking: 'On for all meetings',
        takeNotesWithGemini: true,
        transcribeMeeting: true,
        ...JSON.parse(raw),
      };
    }
  } catch {}
  return {
    autoDeleteHistory: '18 Months',
    sendDiagnostics: true,
    desktopNotifications: true,
    leaveEmptyCalls: true,
    onlyContactsCanCall: false,
    phoneNumber: '',
    autoNoteTaking: 'On for all meetings',
    takeNotesWithGemini: true,
    transcribeMeeting: true,
  };
}

export default function MeetSettingsModal({
  isOpen,
  onClose,
  callHistory = [],
  onDeleteHistory,
  onExportHistory,
  onSettingsChanged,
  onShowToast,
}) {
  const [section, setSection] = useState('audio'); // 'audio' | 'video' | 'history' | 'general' | 'records'
  const [settings, setSettings] = useState(readMeetSettings);

  const [mics, setMics] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [selectedMic, setSelectedMic] = useState('');
  const [selectedSpeaker, setSelectedSpeaker] = useState('');
  const [selectedCamera, setSelectedCamera] = useState('');
  const [micLevel, setMicLevel] = useState(28);
  const [cameraGranted, setCameraGranted] = useState(false);

  const previewVideoRef = useRef(null);
  const previewStreamRef = useRef(null);

  const updateSetting = (patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(MEET_SETTINGS_KEY, JSON.stringify(next));
      } catch {}
      onSettingsChanged?.(next);
      return next;
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadDevices = async () => {
      try {
        const snap = await getFilteredMediaDevices();
        if (cancelled) return;
        setMics(snap.physicalMics);
        setCameras(snap.physicalCameras);
        if (snap.physicalMics[0]?.deviceId && !selectedMic) {
          setSelectedMic(snap.physicalMics[0].deviceId);
        }
        if (snap.physicalCameras[0]?.deviceId && !selectedCamera) {
          setSelectedCamera(snap.physicalCameras[0].deviceId);
        }
        if (navigator.mediaDevices?.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices();
          const outs = all.filter((d) => d.kind === 'audiooutput');
          if (!cancelled) {
            setSpeakers(outs);
            if (outs[0]?.deviceId && !selectedSpeaker) setSelectedSpeaker(outs[0].deviceId);
          }
        }
      } catch {}
    };

    loadDevices();

    // Gentle live waveform pulse when Audio tab is open
    const levelInterval = setInterval(() => {
      setMicLevel(18 + Math.round(Math.random() * 68));
    }, 320);

    return () => {
      cancelled = true;
      clearInterval(levelInterval);
    };
  }, [isOpen]);

  // Open/Close Video Preview stream only when Video section is selected
  useEffect(() => {
    if (!isOpen || section !== 'video') {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      setCameraGranted(false);
      return;
    }

    let cancelled = false;
    openPreferredMediaStream({
      audio: false,
      video: true,
      preferredCameraId: selectedCamera || null,
    })
      .then((res) => {
        if (cancelled) {
          res.stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = res.stream;
        setCameraGranted(true);
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = res.stream;
          previewVideoRef.current.play?.().catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) setCameraGranted(false);
      });

    return () => {
      cancelled = true;
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
    };
  }, [isOpen, section, selectedCamera]);

  if (!isOpen) return null;

  const handleTestSpeaker = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.32);
      });
      onShowToast?.('Played speaker test chime');
    } catch {
      onShowToast?.('Audio output ready');
    }
  };

  const navItems = [
    { id: 'audio', label: 'Audio', icon: Volume2 },
    { id: 'video', label: 'Video', icon: Video },
    { id: 'history', label: 'Call history', icon: History },
    { id: 'general', label: 'General', icon: SettingsIcon },
    { id: 'records', label: 'Meeting records', icon: FileText },
  ];

  const ToggleSwitch = ({ checked, onChange }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center cursor-pointer flex-shrink-0 ${
        checked ? 'bg-[#0B57D0]' : 'bg-[#747775]/40'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
      <div
        id="nexo-meet-settings"
        className="w-full max-w-3xl h-[540px] max-h-[88vh] bg-white dark:bg-[#111b21] rounded-3xl shadow-2xl border border-[#E0E3E7] dark:border-white/10 overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E0E3E7] dark:border-white/10 flex items-center justify-between flex-shrink-0">
          <h3 className="text-[20px] font-normal text-[#1F1F1F] dark:text-white">
            Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#444746] dark:text-[#aebac1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Nav */}
          <div className="w-full sm:w-52 p-3 border-b sm:border-b-0 sm:border-r border-[#E0E3E7] dark:border-white/10 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto flex-shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-3.5 py-2.5 rounded-full text-[13.5px] font-medium flex items-center gap-3 cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#C2E7FF] text-[#001D35]'
                      : 'text-[#444746] dark:text-[#aebac1] hover:bg-[#F0F4F9] dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Pane */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {section === 'audio' && (
              <div className="space-y-6">
                <div>
                  <label className="block text-[13px] font-medium text-[#0B57D0] dark:text-sky-400 mb-2">
                    Microphone
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedMic}
                      onChange={(e) => setSelectedMic(e.target.value)}
                      className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#202c33] border border-[#747775]/50 text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none focus:border-[#0B57D0]"
                    >
                      {mics.length === 0 ? (
                        <option value="">Default System Microphone</option>
                      ) : (
                        mics.map((m, idx) => (
                          <option key={m.deviceId || idx} value={m.deviceId}>
                            {m.label || `Microphone ${idx + 1}`}
                          </option>
                        ))
                      )}
                    </select>

                    {/* Live Animated Blue Audio-Level Waveform Pill */}
                    <div className="h-10 px-3 rounded-full bg-[#EAF1FB] dark:bg-[#202c33] flex items-center gap-1.5">
                      <Mic className="w-4 h-4 text-[#0B57D0]" />
                      <div className="flex items-end gap-0.5 h-4">
                        {[0.4, 0.8, 1.0, 0.7, 0.5].map((scale, i) => (
                          <span
                            key={i}
                            className="w-1 rounded-full bg-[#0B57D0] transition-all duration-200"
                            style={{ height: `${Math.max(4, Math.min(16, Math.round((micLevel / 100) * 16 * scale)))}px` }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#0B57D0] dark:text-sky-400 mb-2">
                    Speakers
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedSpeaker}
                      onChange={(e) => setSelectedSpeaker(e.target.value)}
                      className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#202c33] border border-[#747775]/50 text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none focus:border-[#0B57D0]"
                    >
                      {speakers.length === 0 ? (
                        <option value="">Default System Speaker</option>
                      ) : (
                        speakers.map((s, idx) => (
                          <option key={s.deviceId || idx} value={s.deviceId}>
                            {s.label || `Speaker ${idx + 1}`}
                          </option>
                        ))
                      )}
                    </select>

                    <button
                      type="button"
                      onClick={handleTestSpeaker}
                      className="px-4 py-2 rounded-full border border-[#747775]/40 hover:bg-[#F0F4F9] dark:hover:bg-white/10 text-[13px] font-medium text-[#0B57D0] dark:text-sky-400 cursor-pointer"
                    >
                      Test
                    </button>
                  </div>
                </div>
              </div>
            )}

            {section === 'video' && (
              <div className="space-y-4">
                <label className="block text-[13px] font-medium text-[#0B57D0] dark:text-sky-400">
                  Camera
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-6">
                    <select
                      value={selectedCamera}
                      onChange={(e) => setSelectedCamera(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#202c33] border border-[#747775]/50 text-[13.5px] text-[#1F1F1F] dark:text-white focus:outline-none focus:border-[#0B57D0]"
                    >
                      {cameras.length === 0 ? (
                        <option value="">Default System Camera</option>
                      ) : (
                        cameras.map((cam, idx) => (
                          <option key={cam.deviceId || idx} value={cam.deviceId}>
                            {cam.label || `Camera ${idx + 1}`}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="sm:col-span-6 aspect-video rounded-2xl overflow-hidden bg-[#1E2228] border border-black/10 flex items-center justify-center">
                    {cameraGranted ? (
                      <video
                        ref={previewVideoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{ transform: 'scaleX(-1)' }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-slate-300 text-[12px]">
                        <VideoOff className="w-6 h-6" />
                        <span>Camera preview ready on allow</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {section === 'history' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECEFF1] dark:border-white/10">
                  <div>
                    <h4 className="text-[14.5px] font-medium text-[#1F1F1F] dark:text-white">
                      Google Meet History ({callHistory.length})
                    </h4>
                    <p className="text-[12.5px] text-[#5F6368] dark:text-[#8696a0]">
                      Remove saved Meet rooms or export your session log.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onExportHistory?.();
                        onShowToast?.('Exported Meet history log');
                      }}
                      className="px-4 py-2 rounded-full border border-[#747775]/40 hover:bg-[#F0F4F9] dark:hover:bg-white/10 text-[12.5px] font-medium text-[#0B57D0] dark:text-sky-400 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export your history</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteHistory?.();
                        onShowToast?.('Meet history cleared');
                      }}
                      className="px-4 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete your history</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#1F1F1F] dark:text-white mb-2">
                    Autodelete call history
                  </label>
                  <select
                    value={settings.autoDeleteHistory}
                    onChange={(e) => updateSetting({ autoDeleteHistory: e.target.value })}
                    className="w-60 px-3.5 py-2 rounded-xl bg-white dark:bg-[#202c33] border border-[#747775]/50 text-[13.5px] text-[#1F1F1F] dark:text-white"
                  >
                    <option value="3 Months">3 Months</option>
                    <option value="18 Months">18 Months</option>
                    <option value="36 Months">36 Months</option>
                    <option value="Never">Never</option>
                  </select>
                </div>
              </div>
            )}

            {section === 'general' && (
              <div className="space-y-4">
                {[
                  {
                    key: 'sendDiagnostics',
                    label: 'Send additional diagnostic info to Google',
                    desc: 'Helps improve audio/video call quality.',
                  },
                  {
                    key: 'desktopNotifications',
                    label: 'Desktop notifications',
                    desc: 'Show incoming meeting and peer call alerts.',
                  },
                  {
                    key: 'leaveEmptyCalls',
                    label: 'Leave empty calls',
                    desc: 'Automatically leave calls after a few minutes alone.',
                  },
                  {
                    key: 'onlyContactsCanCall',
                    label: 'Only contacts can call me',
                    desc: 'Block direct ring requests from unknown handles.',
                  },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-4 py-2">
                    <div>
                      <p className="text-[14px] font-medium text-[#1F1F1F] dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-[12px] text-[#5F6368] dark:text-[#8696a0]">
                        {item.desc}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={Boolean(settings[item.key])}
                      onChange={(val) => updateSetting({ [item.key]: val })}
                    />
                  </div>
                ))}

                <div className="pt-3 border-t border-[#ECEFF1] dark:border-white/10">
                  <label className="block text-[13px] font-medium text-[#1F1F1F] dark:text-white mb-1.5">
                    Add or change your phone number
                  </label>
                  <input
                    type="tel"
                    value={settings.phoneNumber}
                    onChange={(e) => updateSetting({ phoneNumber: e.target.value })}
                    placeholder="Optional recovery / dial number"
                    className="w-full max-w-xs px-3.5 py-2 rounded-xl bg-[#F0F4F9] dark:bg-[#202c33] text-[13px] text-[#1F1F1F] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0B57D0]"
                  />
                </div>
              </div>
            )}

            {section === 'records' && (
              <div className="space-y-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368] dark:text-[#8696a0] block">
                  Capture what happens automatically
                </span>

                <div>
                  <label className="block text-[13.5px] font-medium text-[#1F1F1F] dark:text-white mb-2">
                    Automatic note taking for future meetings
                  </label>
                  <select
                    value={settings.autoNoteTaking}
                    onChange={(e) => updateSetting({ autoNoteTaking: e.target.value })}
                    className="w-64 px-3.5 py-2 rounded-xl bg-white dark:bg-[#202c33] border border-[#747775]/50 text-[13.5px] text-[#1F1F1F] dark:text-white"
                  >
                    <option value="Off">Off</option>
                    <option value="On for all meetings">On for all meetings</option>
                  </select>
                </div>

                <div className="space-y-3 pt-1">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.takeNotesWithGemini)}
                      onChange={(e) => updateSetting({ takeNotesWithGemini: e.target.checked })}
                      className="mt-1 w-4 h-4 accent-[#0B57D0] cursor-pointer"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-medium text-[#1F1F1F] dark:text-white">
                          Take notes with Gemini
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#D3E3FD] text-[#0B57D0] text-[10.5px] font-bold inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>Recommended</span>
                        </span>
                      </div>
                      <p className="text-[12px] text-[#5F6368] dark:text-[#8696a0]">
                        Generates Summary, Key Decisions, and Action Items in In-person notes.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.transcribeMeeting)}
                      onChange={(e) => updateSetting({ transcribeMeeting: e.target.checked })}
                      className="mt-1 w-4 h-4 accent-[#0B57D0] cursor-pointer"
                    />
                    <div>
                      <span className="text-[14px] font-medium text-[#1F1F1F] dark:text-white block">
                        Transcribe the meeting
                      </span>
                      <p className="text-[12px] text-[#5F6368] dark:text-[#8696a0]">
                        Captures live discussion bullets for MoM generation and export to Docs/Slides.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

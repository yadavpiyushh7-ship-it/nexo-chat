import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  ShieldCheck,
  MonitorUp,
  SwitchCamera,
  Circle,
  Square,
  SlidersHorizontal,
  Camera,
  Check
} from 'lucide-react';
import { EndCallIcon } from './CallIcons';
import { supabase } from '../lib/supabase';
import { openPreferredMediaStream } from '../lib/mediaDevices';

const normalizeHandle = (h) => String(h || '').trim().replace(/^@+/, '').toLowerCase();
const isValidUUID = (str) =>
  typeof str === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

const ICE_SERVERS_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 4,
};

function getInitials(name = 'Peer') {
  const parts = String(name || 'Peer').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function CallModal({ call, currentUser, onEndCall, onSaveCallRecording, onSendCallSignal }) {
  const isVideoCall = call?.type === 'video' || call?.call_type === 'video' || call?.callType === 'video';
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(!isVideoCall);
  const [facingMode, setFacingMode] = useState('user');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [connectionState, setConnectionState] = useState('connecting');
  const [hasLocalVideo, setHasLocalVideo] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  // Smart Hardware Device Switching (Laptop Physical Webcam/Mic vs Mobile Front/Back)
  const [availableCameras, setAvailableCameras] = useState([]);
  const [availableMics, setAvailableMics] = useState([]);
  const [activeCameraId, setActiveCameraId] = useState('');
  const [activeMicId, setActiveMicId] = useState('');
  const [activeCameraLabel, setActiveCameraLabel] = useState('');
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [showDeviceMenu, setShowDeviceMenu] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const pcRef = useRef(null);
  const iceQueueRef = useRef([]);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const [localStreamState, setLocalStreamState] = useState(null);
  const [remoteStreamState, setRemoteStreamState] = useState(null);
  const screenStreamRef = useRef(null);
  const deviceMenuRef = useRef(null);
  const targetUuidRef = useRef(null);
  const activeCallIdRef = useRef(null);

  const attachLocalVideoRef = useCallback(
    (node) => {
      localVideoRef.current = node;
      const activeStream = screenStreamRef.current || localStreamState || localStreamRef.current;
      if (node && activeStream) {
        if (node.srcObject !== activeStream) {
          node.srcObject = activeStream;
        }
        node.play?.().catch(() => {});
      }
    },
    [localStreamState, isScreenSharing]
  );

  const attachRemoteVideoRef = useCallback(
    (node) => {
      remoteVideoRef.current = node;
      const stream = remoteStreamState || remoteStreamRef.current;
      if (node && stream) {
        if (node.srcObject !== stream) {
          node.srcObject = stream;
        }
        node.play?.().catch(() => {});
      }
    },
    [remoteStreamState]
  );

  const attachRemoteAudioRef = useCallback(
    (node) => {
      remoteAudioRef.current = node;
      const stream = remoteStreamState || remoteStreamRef.current;
      if (node && stream) {
        if (node.srcObject !== stream) {
          node.srcObject = stream;
        }
        node.play?.().catch(() => {});
      }
    },
    [remoteStreamState]
  );

  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recTimerRef = useRef(null);

  const otherParty = call?.isIncoming ? call?.caller : (call?.contact || call?.recipient);
  const otherPartyName = otherParty?.name || otherParty?.full_name || call?.caller_name || 'Nexo Peer';
  const otherPartyHandle = otherParty?.handle || otherParty?.username || call?.caller_username || '@peer';
  const normalizedOtherHandle = normalizeHandle(otherPartyHandle);
  const isBotOrLocalCall =
    normalizedOtherHandle === 'placement_bot' ||
    otherParty?.id === 'chat_placement_bot' ||
    otherParty?.id === 'self_vault' ||
    Boolean(otherParty?.isSelfChat);

  useEffect(() => {
    const handleOutside = (e) => {
      if (deviceMenuRef.current && !deviceMenuRef.current.contains(e.target)) {
        setShowDeviceMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (connectionState !== 'connected' && connectionState !== 'ringing') return;
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [connectionState]);

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    let isMounted = true;
    const callId = call?.call_id || call?.callId || call?.id || `call_${Date.now()}`;
    activeCallIdRef.current = callId;

    const emitCallSignal = (eventName, payload, persistToDb = false) => {
      const targetUuid = targetUuidRef.current || payload?.callee_id || otherParty?.recipientId || (isValidUUID(otherParty?.id) ? otherParty.id : null);
      if (onSendCallSignal) {
        onSendCallSignal(eventName, payload, { persistToDb, targetUuid });
      }
    };

    const flushIceQueue = async () => {
      if (!pcRef.current || !pcRef.current.remoteDescription) return;
      const queue = [...iceQueueRef.current];
      iceQueueRef.current = [];
      for (const cand of queue) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
        } catch {}
      }
    };

    const createAndWirePeerConnection = (stream) => {
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {}
      }
      const pc = new RTCPeerConnection(ICE_SERVERS_CONFIG);
      pcRef.current = pc;

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      pc.ontrack = (event) => {
        if (!remoteStreamRef.current) {
          remoteStreamRef.current = new MediaStream();
        }
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((t) => {
            if (!remoteStreamRef.current.getTracks().some((et) => et.id === t.id)) {
              remoteStreamRef.current.addTrack(t);
            }
          });
        } else if (event.track) {
          if (!remoteStreamRef.current.getTracks().some((et) => et.id === event.track.id)) {
            remoteStreamRef.current.addTrack(event.track);
          }
        }

        const incomingStream = (event.streams && event.streams[0]) || remoteStreamRef.current;
        if (!incomingStream) return;
        remoteStreamRef.current = incomingStream;
        setRemoteStreamState(incomingStream);

        const hasVidTrack =
          event.track?.kind === 'video' || incomingStream.getVideoTracks().length > 0;
        if (hasVidTrack) {
          setHasRemoteVideo(true);
        }
        if (event.track) {
          event.track.onunmute = () => {
            if (event.track.kind === 'video') setHasRemoteVideo(true);
          };
          event.track.onended = () => {
            if (incomingStream.getVideoTracks().every((t) => t.readyState === 'ended')) {
              setHasRemoteVideo(false);
            }
          };
        }

        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = incomingStream;
          remoteVideoRef.current.play().catch(() => {});
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = incomingStream;
          remoteAudioRef.current.play().catch(() => {});
        }
        setConnectionState('connected');
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setConnectionState('connected');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setConnectionState((prev) => (prev === 'connected' ? 'connecting' : prev));
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          const candObj = typeof event.candidate.toJSON === 'function' ? event.candidate.toJSON() : event.candidate;
          emitCallSignal(
            'ice-candidate',
            {
              signalType: 'ice-candidate',
              callId,
              call_id: callId,
              candidate: candObj,
              senderId: currentUser?.id,
              callee_id: targetUuidRef.current,
              callee_username: normalizedOtherHandle,
            },
            true
          );
        }
      };

      return pc;
    };

    const handleWindowSignal = async (e) => {
      const { kind, payload } = e?.detail || {};
      if (!payload) return;
      const msgCallId = payload.call_id || payload.callId;
      if (msgCallId !== callId) return;
      if (payload.senderId && currentUser?.id && payload.senderId === currentUser.id) return;

      const sigKind = kind || payload.signalType;

      // Step 2 -> Step 3 (Caller receives "call_accepted", creates PC + tracks + SDP Offer)
      if (sigKind === 'call_accepted' && !call?.isIncoming) {
        try {
          const pc = createAndWirePeerConnection(localStreamRef.current);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          emitCallSignal(
            'call_offer',
            {
              signalType: 'call_offer',
              callId,
              call_id: callId,
              caller_id: currentUser?.id,
              callee_id: targetUuidRef.current,
              callee_username: normalizedOtherHandle,
              callType: isVideoCall ? 'video' : 'audio',
              call_type: isVideoCall ? 'video' : 'voice',
              offer,
              offer_sdp: offer,
              senderId: currentUser?.id,
            },
            true
          );
          setConnectionState('connecting');
        } catch {}
      } else if ((sigKind === 'call_offer' || sigKind === 'call-offer') && (payload.offer || payload.offer_sdp) && call?.isIncoming) {
        // Callee receives Offer AFTER Accept -> create Answer + flush buffered ICE
        try {
          const pc = pcRef.current || createAndWirePeerConnection(localStreamRef.current);
          if (pc.signalingState !== 'have-remote-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.offer || payload.offer_sdp));
            await flushIceQueue();
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            emitCallSignal(
              'call-answer',
              {
                signalType: 'call-answer',
                callId,
                call_id: callId,
                answer,
                answer_sdp: answer,
                senderId: currentUser?.id,
                callee_id: targetUuidRef.current,
                callee_username: normalizedOtherHandle,
              },
              true
            );
            setConnectionState('connected');
          }
        } catch {}
      } else if (sigKind === 'call-answer' && (payload.answer || payload.answer_sdp) && pcRef.current) {
        try {
          if (pcRef.current.signalingState !== 'stable') {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.answer || payload.answer_sdp));
            await flushIceQueue();
            setConnectionState('connected');
          }
        } catch {}
      } else if (sigKind === 'ice-candidate' && payload.candidate) {
        if (!pcRef.current || !pcRef.current.remoteDescription) {
          iceQueueRef.current.push(payload.candidate);
        } else {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {}
        }
      } else if (sigKind === 'call-ended') {
        setConnectionState('ended');
        setTimeout(() => handleHangup(false), 250);
      }
    };

    window.addEventListener('nexo-call-signal', handleWindowSignal);

    const setupCall = async () => {
      // Resolve callee/caller UUID early for both Realtime + DB signaling
      let targetUuid = otherParty?.recipientId || (isValidUUID(otherParty?.id) ? otherParty.id : null);
      if (!targetUuid && normalizedOtherHandle) {
        try {
          const { data } = await supabase
            .from('profiles')
            .select('id')
            .ilike('username', `@${normalizedOtherHandle}`)
            .limit(1);
          if (data?.[0]?.id && isValidUUID(data[0].id)) targetUuid = data[0].id;
        } catch {}
      }
      targetUuidRef.current = targetUuid;

      try {
        const mediaInfo = await openPreferredMediaStream({
          audio: true,
          video: isVideoCall,
          facingMode: 'user',
        });

        if (!isMounted) {
          mediaInfo.stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = mediaInfo.stream;
        setLocalStreamState(mediaInfo.stream);
        setHasLocalVideo(mediaInfo.stream.getVideoTracks().length > 0 && isVideoCall);
        setAvailableCameras(mediaInfo.cameras);
        setAvailableMics(mediaInfo.mics);
        setActiveCameraId(mediaInfo.activeCameraId);
        setActiveMicId(mediaInfo.activeMicId);
        setActiveCameraLabel(mediaInfo.activeCameraLabel);
        setIsMobileDevice(mediaInfo.isMobile);

        if (localVideoRef.current && isVideoCall) {
          localVideoRef.current.srcObject = mediaInfo.stream;
          localVideoRef.current.play?.().catch(() => {});
        }
      } catch (mediaErr) {
        console.warn('Camera/Mic hardware unavailable fallback:', mediaErr);
        if (isMounted) setHasLocalVideo(false);
      }

      if (!isMounted) return;

      // For Bot / Mock Interview / Self Vault local preview
      if (isBotOrLocalCall) {
        setConnectionState('connected');
        return;
      }

      if (call?.isIncoming) {
        // Callee accepted call: initialize PeerConnection with local tracks first
        const pc = createAndWirePeerConnection(localStreamRef.current);
        const legacyOffer = call?.offer_sdp || call?.offer;

        if (legacyOffer) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(legacyOffer));
            await flushIceQueue();
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            emitCallSignal(
              'call-answer',
              {
                signalType: 'call-answer',
                callId,
                call_id: callId,
                answer,
                answer_sdp: answer,
                senderId: currentUser?.id,
                callee_id: targetUuid,
                callee_username: normalizedOtherHandle,
              },
              true
            );
            setConnectionState('connected');
          } catch {}
        } else {
          // Send "call_accepted" -> triggers Caller to create Offer with tracks + send "call_offer"
          setConnectionState('connecting');
          emitCallSignal(
            'call_accepted',
            {
              signalType: 'call_accepted',
              callId,
              call_id: callId,
              senderId: currentUser?.id,
              caller_id: otherParty?.id || null,
              callee_id: targetUuid || otherParty?.id || null,
              callee_username: normalizedOtherHandle,
              callType: isVideoCall ? 'video' : 'audio',
              call_type: isVideoCall ? 'video' : 'voice',
            },
            true
          );
        }
      } else {
        // Caller sends lightweight "call_invite" first, acquires localStream, and awaits "call_accepted"
        setConnectionState('ringing');
        const invitePayload = {
          signalType: 'call_invite',
          callId,
          call_id: callId,
          callType: isVideoCall ? 'video' : 'audio',
          call_type: isVideoCall ? 'video' : 'voice',
          type: isVideoCall ? 'video' : 'voice',
          from: currentUser,
          to: otherParty,
          caller: currentUser,
          caller_id: currentUser?.id,
          caller_name: currentUser?.name || 'Nexo Peer',
          caller_username: currentUser?.username || '@peer',
          caller_avatar: currentUser?.avatar || currentUser?.avatar_url || null,
          callee_id: targetUuid,
          recipientId: targetUuid,
          callee_username: normalizedOtherHandle,
          recipientHandle: otherPartyHandle,
        };
        emitCallSignal('call_invite', invitePayload, true);
      }
    };

    setupCall();

    return () => {
      isMounted = false;
      window.removeEventListener('nexo-call-signal', handleWindowSignal);
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (localStreamRef.current) localStreamRef.current.getTracks().forEach((t) => t.stop());
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach((t) => t.stop());
      if (pcRef.current) pcRef.current.close();
    };
  }, [call?.id, call?.call_id, isVideoCall]);

  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
    }
    setIsMuted((prev) => !prev);
  };

  const toggleVideo = async () => {
    if (!localStreamRef.current || localStreamRef.current.getVideoTracks().length === 0) {
      try {
        const next = await openPreferredMediaStream({ audio: false, video: true, facingMode });
        const vidTrack = next.stream.getVideoTracks()[0];
        if (vidTrack) {
          if (!localStreamRef.current) localStreamRef.current = new MediaStream();
          localStreamRef.current.addTrack(vidTrack);
          setLocalStreamState(localStreamRef.current);
          setHasLocalVideo(true);
          setIsVideoOff(false);
          if (pcRef.current) {
            const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
            if (sender) sender.replaceTrack(vidTrack);
            else pcRef.current.addTrack(vidTrack, localStreamRef.current);
          }
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            localVideoRef.current.play?.().catch(() => {});
          }
          return;
        }
      } catch {}
    }

    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      const anyEnabled = localStreamRef.current.getVideoTracks().some((t) => t.enabled);
      setHasLocalVideo(anyEnabled);
      setIsVideoOff(!anyEnabled);
    } else {
      setIsVideoOff((prev) => !prev);
    }
  };

  const handleSelectCamera = async (deviceId) => {
    setShowDeviceMenu(false);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;

      if (!localStreamRef.current) localStreamRef.current = new MediaStream();
      localStreamRef.current.getVideoTracks().forEach((t) => {
        localStreamRef.current.removeTrack(t);
        t.stop();
      });
      localStreamRef.current.addTrack(newTrack);
      setLocalStreamState(localStreamRef.current);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play?.().catch(() => {});
      }

      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(newTrack);

      setActiveCameraId(deviceId);
      setActiveCameraLabel(newTrack.label || '');
      setHasLocalVideo(true);
      setIsVideoOff(false);
    } catch (err) {
      console.warn('Camera switch error:', err);
    }
  };

  const handleSelectMic = async (deviceId) => {
    setShowDeviceMenu(false);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: deviceId } },
        video: false,
      });
      const newTrack = nextStream.getAudioTracks()[0];
      if (!newTrack) return;

      if (!localStreamRef.current) localStreamRef.current = new MediaStream();
      localStreamRef.current.getAudioTracks().forEach((t) => {
        localStreamRef.current.removeTrack(t);
        t.stop();
      });
      localStreamRef.current.addTrack(newTrack);

      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) sender.replaceTrack(newTrack);

      setActiveMicId(deviceId);
    } catch (err) {
      console.warn('Mic switch error:', err);
    }
  };

  const handleFlipCamera = async () => {
    if (!isMobileDevice && availableCameras.length > 1) {
      const idx = availableCameras.findIndex((c) => c.deviceId === activeCameraId);
      const nextCam = availableCameras[(idx + 1) % availableCameras.length];
      if (nextCam?.deviceId) {
        await handleSelectCamera(nextCam.deviceId);
        return;
      }
    }

    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    try {
      const mediaInfo = await openPreferredMediaStream({
        audio: false,
        video: true,
        facingMode: nextFacing,
      });
      const newVideoTrack = mediaInfo.stream.getVideoTracks()[0];
      if (newVideoTrack && localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          localStreamRef.current.removeTrack(t);
          t.stop();
        });
        localStreamRef.current.addTrack(newVideoTrack);
        setLocalStreamState(localStreamRef.current);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          localVideoRef.current.play?.().catch(() => {});
        }

        const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(newVideoTrack);
        setActiveCameraId(mediaInfo.activeCameraId);
        setActiveCameraLabel(mediaInfo.activeCameraLabel);
        setHasLocalVideo(true);
        setIsVideoOff(false);
      }
    } catch (err) {
      console.warn('Camera flip warning:', err);
    }
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      setIsScreenSharing(false);
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play?.().catch(() => {});
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) sender.replaceTrack(camTrack);
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenStreamRef.current = screenStream;
      setIsScreenSharing(true);

      const screenTrack = screenStream.getVideoTracks()[0];
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = screenStream;
        localVideoRef.current.play?.().catch(() => {});
      }
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && screenTrack) sender.replaceTrack(screenTrack);

      screenTrack.onended = () => {
        setIsScreenSharing(false);
        if (localVideoRef.current && localStreamRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
      };
    } catch (err) {
      console.warn('Screen share cancelled:', err);
    }
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      if (recTimerRef.current) {
        clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
      setIsRecording(false);
      return;
    }

    const activeStream = screenStreamRef.current || remoteStreamRef.current || localStreamRef.current;
    if (!activeStream) return;

    try {
      recordedChunksRef.current = [];
      let mimeType = 'video/webm';
      if (!MediaRecorder.isTypeSupported('video/webm')) {
        mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      }

      const recorder = mimeType ? new MediaRecorder(activeStream, { mimeType }) : new MediaRecorder(activeStream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
      };

      const startedSecs = Date.now();
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const fileName = `Nexo_Call_${otherPartyName.replace(/\s+/g, '_')}_${Date.now().toString().slice(-4)}.webm`;
        const durationSec = Math.max(1, Math.round((Date.now() - startedSecs) / 1000));
        const sizeStr = blob.size > 1024 * 1024
          ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(blob.size / 1024))} KB`;

        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();

        onSaveCallRecording?.({
          fileName,
          fileSize: sizeStr,
          blobUrl: url,
          durationSeconds: durationSec,
          contactName: otherPartyName,
        });
        setRecordingSeconds(0);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      recTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      console.warn('Call recording failed:', err);
    }
  };

  const handleHangup = (notifyRemote = true) => {
    if (isRecording) {
      try { mediaRecorderRef.current?.stop(); } catch {}
    }
    if (recTimerRef.current) clearInterval(recTimerRef.current);
    const activeCallId = activeCallIdRef.current || call?.call_id || call?.callId || call?.id;
    if (notifyRemote && activeCallId) {
      const endPayload = {
        signalType: 'call-ended',
        callId: activeCallId,
        call_id: activeCallId,
        senderId: currentUser?.id,
        callee_id: targetUuidRef.current,
        callee_username: normalizedOtherHandle,
      };
      try {
        onSendCallSignal?.('call-ended', endPayload, { persistToDb: true, targetUuid: targetUuidRef.current });
      } catch {}
    }
    if (localStreamRef.current) localStreamRef.current.getTracks().forEach((t) => t.stop());
    if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach((t) => t.stop());
    if (pcRef.current) pcRef.current.close();
    onEndCall({
      durationSeconds: callDuration,
      type: call?.call_type || call?.type || 'voice',
      contact: otherParty,
      chatId: otherParty?.id || otherParty?.recipientId || null,
    });
  };

  if (!call) return null;

  const showRemoteStageVideo =
    isBotOrLocalCall ? ((hasLocalVideo && !isVideoOff) || isScreenSharing) : (hasRemoteVideo && isVideoCall);
  const showSelfPipVideo = (hasLocalVideo && !isVideoOff) || isScreenSharing;
  const selfName = currentUser?.name || 'You';

  return (
    <div className="fixed inset-0 z-[9999] w-screen h-screen bg-[#111315] text-white flex flex-col justify-between overflow-hidden select-none font-sans animate-fadeIn">
      <audio ref={attachRemoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Full-Bleed Remote Video Stage */}
      <div className="absolute inset-0 w-full h-full flex items-center justify-center bg-[#111315]">
        {showRemoteStageVideo ? (
          isBotOrLocalCall ? (
            <video
              ref={attachLocalVideoRef}
              autoPlay
              playsInline
              muted
              style={{ transform: isScreenSharing ? 'none' : 'scaleX(-1)' }}
              className="w-full h-full object-cover"
            />
          ) : (
            <video
              ref={attachRemoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-6 space-y-4">
            <div
              className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#1E2228] border-2 border-white/15 flex items-center justify-center text-3xl sm:text-4xl font-bold text-white shadow-2xl ${
                connectionState === 'connected' ? 'ring-4 ring-emerald-500/35' : 'ring-4 ring-[#28A745]/40 animate-pulse'
              }`}
            >
              {getInitials(otherPartyName)}
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {otherPartyName}
              </h2>
              <p className="text-sm text-emerald-400 font-medium mt-0.5">{otherPartyHandle}</p>
              <p className="text-sm text-slate-300 mt-2">
                {connectionState === 'ringing'
                  ? 'Calling...'
                  : connectionState === 'connecting'
                  ? (isVideoCall ? 'Connecting video...' : 'Connecting audio...')
                  : isVideoCall
                  ? 'Camera Off'
                  : 'Connected • Audio Call'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Top Floating Bar */}
      <div className="relative z-30 w-full px-4 sm:px-6 pt-4 pb-6 bg-gradient-to-b from-black/75 via-black/35 to-transparent flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1E2228]/85 backdrop-blur-md border border-white/10 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                connectionState === 'connected' ? 'bg-[#28A745]' : 'bg-amber-400 animate-pulse'
              }`}
            />
            <span className="text-[13.5px] font-semibold text-white truncate max-w-[140px] sm:max-w-xs">
              {otherPartyName}
            </span>
            <span className="text-[12.5px] font-numeric text-slate-300 border-l border-white/15 pl-2">
              {formatTime(callDuration)}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1E2228]/85 backdrop-blur-md border border-white/10 text-[12px] font-medium text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
            <span>
              E2EE {isBotOrLocalCall ? 'Studio' : 'WebRTC'}
              {isScreenSharing ? ' • Screen' : activeCameraLabel ? ` • ${activeCameraLabel.split('(')[0].trim()}` : ''}
            </span>
          </div>

          {isRecording && (
            <span className="px-2.5 py-1 rounded-full bg-[#E5252B] text-white text-[11px] font-numeric font-bold flex items-center gap-1.5 animate-pulse shadow flex-shrink-0">
              <span className="w-2 h-2 rounded-full bg-white" />
              <span>REC {formatTime(recordingSeconds)}</span>
            </span>
          )}
        </div>

        {/* Camera / Mic Device Selector */}
        <div className="relative flex-shrink-0" ref={deviceMenuRef}>
          <button
            type="button"
            onClick={() => setShowDeviceMenu((v) => !v)}
            className="px-3 py-1.5 rounded-full bg-[#1E2228]/85 hover:bg-[#2a3038] backdrop-blur-md border border-white/10 text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Switch Camera & Microphone"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Devices</span>
          </button>

          {showDeviceMenu && (
            <div className="absolute right-0 top-11 z-50 w-72 bg-[#1E2228] rounded-2xl shadow-2xl border border-white/15 p-3 text-left space-y-3 animate-fadeIn">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Camera className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Physical Cameras ({availableCameras.length})</span>
                </span>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {availableCameras.length === 0 ? (
                    <p className="text-[11.5px] text-slate-400 px-2 py-1">Default system camera</p>
                  ) : (
                    availableCameras.map((cam, i) => (
                      <button
                        key={cam.deviceId || i}
                        type="button"
                        onClick={() => handleSelectCamera(cam.deviceId)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          activeCameraId === cam.deviceId
                            ? 'bg-[#28A745]/25 text-emerald-300 font-semibold'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{cam.label || `Webcam ${i + 1}`}</span>
                        {activeCameraId === cam.deviceId && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-white/10 pt-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Mic className="w-3.5 h-3.5 text-sky-400" />
                  <span>Microphones ({availableMics.length})</span>
                </span>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {availableMics.length === 0 ? (
                    <p className="text-[11.5px] text-slate-400 px-2 py-1">Default system microphone</p>
                  ) : (
                    availableMics.map((mic, i) => (
                      <button
                        key={mic.deviceId || i}
                        type="button"
                        onClick={() => handleSelectMic(mic.deviceId)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-[12px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          activeMicId === mic.deviceId
                            ? 'bg-sky-500/30 text-sky-300 font-semibold'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <span className="truncate">{mic.label || `Microphone ${i + 1}`}</span>
                        {activeMicId === mic.deviceId && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Dock + Floating Self-View PiP */}
      <div className="relative z-30 w-full px-4 sm:px-6 pb-6 pt-10 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col items-center">
        {/* Google Meet-Style Floating Self-View PiP */}
        {!isBotOrLocalCall && (
          <div className="fixed bottom-28 right-4 sm:bottom-8 sm:right-6 z-40 w-44 sm:w-56 aspect-video rounded-2xl overflow-hidden border-2 border-white/15 shadow-2xl bg-[#1E2228] flex items-center justify-center">
            {showSelfPipVideo ? (
              <video
                ref={attachLocalVideoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: isScreenSharing ? 'none' : 'scaleX(-1)' }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                <div className="w-11 h-11 rounded-full bg-[#2c323b] border border-white/15 flex items-center justify-center text-sm font-bold text-white">
                  {getInitials(selfName)}
                </div>
                <span className="text-[11px] text-slate-300 font-medium">Camera Off</span>
              </div>
            )}
            <span className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-black/55 text-[10px] font-medium text-white">
              You
            </span>
          </div>
        )}

        {/* Google Meet Floating Pill Control Bar */}
        <div className="bg-[#1E2228]/90 backdrop-blur-md px-5 sm:px-6 py-3 rounded-full border border-white/10 flex flex-wrap items-center justify-center gap-3 sm:gap-4 shadow-2xl">
          <button
            type="button"
            onClick={toggleMute}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              isMuted ? 'bg-[#E5252B] text-white' : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={toggleVideo}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              isVideoOff ? 'bg-[#E5252B] text-white' : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
          >
            {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={handleFlipCamera}
            className="w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer"
            title={isMobileDevice ? 'Flip Front/Back Camera' : 'Cycle Physical Webcam'}
          >
            <SwitchCamera className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleToggleScreenShare}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              isScreenSharing ? 'bg-[#0055ff] text-white' : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
          >
            <MonitorUp className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleToggleRecording}
            className={`px-3.5 h-12 rounded-full flex items-center justify-center gap-1.5 text-[12px] font-bold transition-all cursor-pointer ${
              isRecording
                ? 'bg-[#E5252B] text-white shadow-lg shadow-red-600/30 animate-pulse'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isRecording ? 'Stop & Save .webm to Study Vault' : 'Record Call (.webm)'}
          >
            {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Circle className="w-4 h-4 text-[#E5252B] fill-[#E5252B]" />}
            <span>{isRecording ? 'Stop REC' : 'REC'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleHangup(true)}
            className="w-16 h-16 rounded-full bg-[#E5252B] hover:bg-[#C81E24] text-white flex items-center justify-center shadow-lg shadow-red-600/30 transition-transform active:scale-95 cursor-pointer"
            title="End Call"
            aria-label="End Call"
          >
            <EndCallIcon />
          </button>
        </div>
      </div>
    </div>
  );
}

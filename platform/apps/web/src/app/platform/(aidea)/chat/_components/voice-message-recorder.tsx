// chat/_components/voice-message-recorder.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { VoiceMessage } from './types';

interface VoiceRecorderProps {
  onSend: (voice: VoiceMessage) => void;
  onCancel: () => void;
}

type RecorderState = 'idle' | 'recording' | 'paused' | 'preview';

export default function VoiceMessageRecorder({ onSend, onCancel }: VoiceRecorderProps) {
  const [state, setState] = useState<RecorderState>('recording');
  const [duration, setDuration] = useState(0);
  const [waveformData, setWaveformData] = useState<number[]>([]);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // شروع ضبط خودکار
  useEffect(() => {
    startRecording();
    return () => cleanup();
  }, []);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current) audioContextRef.current.close();
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Audio context برای waveform
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyserRef.current = analyser;
      analyser.fftSize = 64;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      // MediaRecorder
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setState('preview');
      };

      mediaRecorder.start(100);
      setState('recording');

      // Timer
      timerRef.current = setInterval(() => {
        setDuration(d => d + 1);
      }, 1000);

      // Waveform animation
      const updateWaveform = () => {
        if (!analyserRef.current) return;
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const amplitude = Math.max(...Array.from(data)) / 255;
        setWaveformData(prev => {
          const next = [...prev, amplitude];
          return next.slice(-40); // فقط ۴۰ بار آخر
        });
        animFrameRef.current = requestAnimationFrame(updateWaveform);
      };
      updateWaveform();

    } catch (err) {
      console.error('Microphone access denied:', err);
      onCancel();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && state === 'recording') {
      mediaRecorderRef.current.stop();
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    }
  };

  const togglePause = () => {
    if (!mediaRecorderRef.current) return;
    if (state === 'recording') {
      mediaRecorderRef.current.pause();
      if (timerRef.current) clearInterval(timerRef.current);
      setState('paused');
    } else if (state === 'paused') {
      mediaRecorderRef.current.resume();
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
      setState('recording');
    }
  };

  const handleSend = () => {
    if (!audioUrl) return;
    
    // Mock waveform normalized برای ذخیره
    const normalizedWaveform = waveformData.map(v => Math.round(v * 100));
    
    onSend({
      id: `voice_${Date.now()}`,
      url: audioUrl,
      duration,
      waveform: normalizedWaveform.length > 0 ? normalizedWaveform : 
        Array.from({ length: 20 }, () => Math.floor(Math.random() * 80) + 10),
    });
  };

  const togglePlayback = () => {
    if (!audioRef.current || !audioUrl) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      padding: '10px 16px',
      background: 'rgba(99, 102, 241, 0.1)',
      border: '1px solid rgba(99, 102, 241, 0.3)',
      borderRadius: '12px',
      flex: 1,
    }}>
      {/* Cancel */}
      <button
        onClick={onCancel}
        style={{
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '8px',
          padding: '6px',
          cursor: 'pointer',
          color: '#ef4444',
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        </svg>
      </button>

      {/* Waveform / Playback */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        overflow: 'hidden',
      }}>
        {/* Recording indicator or Play button */}
        {state === 'preview' ? (
          <button
            onClick={togglePlayback}
            style={{
              background: 'rgba(99, 102, 241, 0.2)',
              border: 'none',
              borderRadius: '50%',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#6366f1',
              flexShrink: 0,
            }}
          >
            {isPlaying ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16"/>
                <rect x="14" y="4" width="4" height="16"/>
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
            )}
          </button>
        ) : (
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: state === 'recording' ? '#ef4444' : '#f59e0b',
            flexShrink: 0,
            animation: state === 'recording' ? 'pulse 1s infinite' : 'none',
          }}/>
        )}

        {/* Waveform bars */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '2px',
          flex: 1,
          height: '32px',
          overflow: 'hidden',
        }}>
          {(waveformData.length > 0 ? waveformData : Array(20).fill(0.3)).map((amp, i) => (
            <div
              key={i}
              style={{
                width: '3px',
                height: `${Math.max(4, amp * 28)}px`,
                background: state === 'preview' && i < waveformData.length * (playbackPosition / duration)
                  ? '#6366f1'
                  : 'rgba(99, 102, 241, 0.5)',
                borderRadius: '2px',
                flexShrink: 0,
                transition: 'height 0.1s ease',
              }}
            />
          ))}
        </div>

        {/* Duration */}
        <span style={{
          fontSize: '13px',
          color: state === 'recording' ? '#ef4444' : 'rgba(255,255,255,0.7)',
          fontWeight: 600,
          fontFamily: 'monospace',
          flexShrink: 0,
        }}>
          {formatDuration(duration)}
        </span>
      </div>

      {/* Pause/Resume (during recording) */}
      {(state === 'recording' || state === 'paused') && (
        <button
          onClick={togglePause}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '8px',
            padding: '6px',
            cursor: 'pointer',
            color: 'rgba(255,255,255,0.7)',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          {state === 'recording' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16"/>
              <rect x="14" y="4" width="4" height="16"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z"/>
            </svg>
          )}
        </button>
      )}

      {/* Stop (during recording) or Send (preview) */}
      {state !== 'preview' ? (
        <button
          onClick={stopRecording}
          style={{
            background: 'rgba(99, 102, 241, 0.2)',
            border: '1px solid rgba(99, 102, 241, 0.4)',
            borderRadius: '8px',
            padding: '6px',
            cursor: 'pointer',
            color: '#6366f1',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="6" width="12" height="12" rx="2"/>
          </svg>
        </button>
      ) : (
        <button
          onClick={handleSend}
          style={{
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            border: 'none',
            borderRadius: '8px',
            padding: '7px 14px',
            cursor: 'pointer',
            color: 'white',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            flexShrink: 0,
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
            <path d="M22 2L11 13M22 2L15 22L11 13L2 9L22 2Z" 
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          ارسال
        </button>
      )}

      {/* Hidden audio player */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => {
            setPlaybackPosition((e.target as HTMLAudioElement).currentTime);
          }}
          style={{ display: 'none' }}
        />
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }
      `}</style>
    </div>
  );
}

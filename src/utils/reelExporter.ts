import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { getReelDimensions } from '../data/reelThemes';
import type { QuranAyah } from '../types/quran';
import {
  renderReelFrame,
  type ReelAyahSegment,
  type ReelRenderOptions,
} from './reelRenderer';

export interface PreparedReelAudio {
  segments: ReelAyahSegment[];
  totalDurationSec: number;
  combinedBuffer: AudioBuffer;
}

export interface ExportProgress {
  stage: 'fetching' | 'encoding' | 'finalizing';
  percent: number;
  message: string;
}

export interface ExportedReelResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
  durationSec: number;
  usedWebCodecs: boolean;
}

const INTER_AYAH_GAP_SEC = 0.35;
const OUTRO_TAIL_SEC = 0.6;
const TARGET_SAMPLE_RATE = 44100;

/**
 * Fetches all selected Ayah MP3s via our CORS-safe /api/audio-proxy endpoint,
 * decodes them, and builds a gapless timeline + concatenated stereo AudioBuffer.
 */
export async function prepareReelAudio(
  ayahs: QuranAyah[],
  reciterId: string,
  onProgress?: (loaded: number, total: number) => void,
  existingAudioCtx?: AudioContext
): Promise<PreparedReelAudio> {
  if (ayahs.length === 0) {
    throw new Error('Select at least one Ayah to prepare audio.');
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = existingAudioCtx ?? new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
  const ownsCtx = !existingAudioCtx;

  try {
    const decodedBuffers: AudioBuffer[] = [];

    for (let i = 0; i < ayahs.length; i++) {
      onProgress?.(i + 1, ayahs.length);
      const ayah = ayahs[i];
      const everyAyahMatch = ayah.audioUrl.match(
        /^https:\/\/everyayah\.com\/data\/[^/]+\/(\d{6})\.mp3$/
      );
      const codeParam = everyAyahMatch ? `&code=${everyAyahMatch[1]}` : '';
      const proxyUrl = `/api/audio-proxy?reciter=${encodeURIComponent(
        reciterId
      )}&ayah=${ayah.number}${codeParam}`;

      const res = await fetch(proxyUrl);
      if (!res.ok) {
        throw new Error(
          `Could not fetch recitation audio for Ayah ${ayah.numberInSurah} (HTTP ${res.status}).`
        );
      }

      const arrayBuf = await res.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
      decodedBuffers.push(decoded);
    }

    // Build exact segment timeline & combined stereo AudioBuffer
    const segments: ReelAyahSegment[] = [];
    let cursorSec = 0;

    for (let i = 0; i < decodedBuffers.length; i++) {
      const dur = decodedBuffers[i].duration;
      const gap = i < decodedBuffers.length - 1 ? INTER_AYAH_GAP_SEC : OUTRO_TAIL_SEC;
      segments.push({
        ayah: ayahs[i],
        startSec: cursorSec,
        endSec: cursorSec + dur + gap,
      });
      cursorSec += dur + gap;
    }

    const totalDurationSec = cursorSec;
    const totalSamples = Math.ceil(totalDurationSec * audioCtx.sampleRate);
    const combined = audioCtx.createBuffer(2, totalSamples, audioCtx.sampleRate);
    const leftOut = combined.getChannelData(0);
    const rightOut = combined.getChannelData(1);

    for (let i = 0; i < decodedBuffers.length; i++) {
      const buf = decodedBuffers[i];
      const offsetSample = Math.floor(segments[i].startSec * audioCtx.sampleRate);
      const srcL = buf.getChannelData(0);
      const srcR = buf.numberOfChannels > 1 ? buf.getChannelData(1) : srcL;
      const copyLen = Math.min(srcL.length, totalSamples - offsetSample);

      for (let s = 0; s < copyLen; s++) {
        leftOut[offsetSample + s] = srcL[s];
        rightOut[offsetSample + s] = srcR[s];
      }
    }

    return {
      segments,
      totalDurationSec,
      combinedBuffer: combined,
    };
  } finally {
    if (ownsCtx) {
      await audioCtx.close();
    }
  }
}

async function canUseWebCodecsMp4(width: number, height: number): Promise<boolean> {
  if (
    typeof VideoEncoder === 'undefined' ||
    typeof AudioEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return false;
  }

  try {
    const vSupport = await VideoEncoder.isConfigSupported({
      codec: 'avc1.42001f',
      width,
      height,
      bitrate: 2_800_000,
      framerate: 30,
    });
    const aSupport = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate: TARGET_SAMPLE_RATE,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    return Boolean(vSupport.supported && aSupport.supported);
  } catch {
    return false;
  }
}

/**
 * Primary fast path: Hardware-accelerated WebCodecs (H.264 + AAC) muxed via mp4-muxer
 * into a genuine .mp4 file faster than real-time.
 */
async function exportWithWebCodecsMp4(
  prepared: PreparedReelAudio,
  options: ReelRenderOptions,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<ExportedReelResult> {
  const { width, height } = getReelDimensions(options.aspectRatio);
  const fps = 30;
  const totalFrames = Math.max(1, Math.ceil(prepared.totalDurationSec * fps));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D canvas for video export.');

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    audio: {
      codec: 'aac',
      numberOfChannels: 2,
      sampleRate: prepared.combinedBuffer.sampleRate,
    },
    fastStart: 'in-memory',
  });

  let encodeError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: 'avc1.42001f',
    width,
    height,
    bitrate: 2_800_000,
    framerate: fps,
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  audioEncoder.configure({
    codec: 'mp4a.40.2',
    numberOfChannels: 2,
    sampleRate: prepared.combinedBuffer.sampleRate,
    bitrate: 128_000,
  });

  // 1. Encode all audio chunks (planar Float32 frames)
  onProgress?.({
    stage: 'encoding',
    percent: 12,
    message: 'Encoding reciter audio track (AAC)...',
  });

  const sampleRate = prepared.combinedBuffer.sampleRate;
  const left = prepared.combinedBuffer.getChannelData(0);
  const right = prepared.combinedBuffer.getChannelData(1);
  const chunkFrames = 4096;

  for (let offset = 0; offset < left.length; offset += chunkFrames) {
    if (signal?.aborted) throw new Error('Export cancelled.');
    if (encodeError) throw encodeError;

    const frameCount = Math.min(chunkFrames, left.length - offset);
    const planar = new Float32Array(frameCount * 2);
    planar.set(left.subarray(offset, offset + frameCount), 0);
    planar.set(right.subarray(offset, offset + frameCount), frameCount);

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frameCount,
      numberOfChannels: 2,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planar,
    });
    audioEncoder.encode(audioData);
    audioData.close();
  }

  // 2. Render & encode video frames faster than real-time
  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal?.aborted) throw new Error('Export cancelled.');
    if (encodeError) throw encodeError;

    // Backpressure: wait briefly if encoder queue builds up
    while (videoEncoder.encodeQueueSize > 16) {
      await new Promise((r) => setTimeout(r, 8));
    }

    const timeSec = frameIdx / fps;
    renderReelFrame(
      ctx,
      width,
      height,
      prepared.segments,
      prepared.totalDurationSec,
      timeSec,
      options
    );

    const frame = new VideoFrame(canvas, {
      timestamp: Math.round(timeSec * 1_000_000),
      duration: Math.round((1 / fps) * 1_000_000),
    });
    videoEncoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
    frame.close();

    if (frameIdx % 10 === 0 || frameIdx === totalFrames - 1) {
      const pct = 15 + Math.round(((frameIdx + 1) / totalFrames) * 80);
      onProgress?.({
        stage: 'encoding',
        percent: pct,
        message: `Rendering frame ${frameIdx + 1} / ${totalFrames} (${Math.round(
          ((frameIdx + 1) / totalFrames) * 100
        )}%)`,
      });
      // Yield briefly to keep UI responsive
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress?.({
    stage: 'finalizing',
    percent: 97,
    message: 'Finalizing MP4 video...',
  });

  await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
  videoEncoder.close();
  audioEncoder.close();
  muxer.finalize();

  if (encodeError) throw encodeError;

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  return {
    blob,
    extension: 'mp4',
    mimeType: 'video/mp4',
    durationSec: prepared.totalDurationSec,
    usedWebCodecs: true,
  };
}

/**
 * Fallback path for browsers without WebCodecs AAC/H.264 support:
 * Real-time Canvas captureStream + MediaRecorder.
 */
async function exportWithMediaRecorder(
  prepared: PreparedReelAudio,
  options: ReelRenderOptions,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
  existingAudioCtx?: AudioContext
): Promise<ExportedReelResult> {
  const { width, height } = getReelDimensions(options.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize canvas.');

  // Paint initial frame before captureStream so iOS Safari captures a valid frame immediately
  renderReelFrame(
    ctx,
    width,
    height,
    prepared.segments,
    prepared.totalDurationSec,
    0,
    options
  );

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx =
    existingAudioCtx ?? new AudioCtx({ sampleRate: prepared.combinedBuffer.sampleRate });
  const ownsCtx = !existingAudioCtx;
  if (audioCtx.state === 'suspended') {
    await Promise.race([
      audioCtx.resume().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 400)),
    ]);
  }
  const dest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  source.buffer = prepared.combinedBuffer;
  source.connect(dest);

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const preferredMime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: preferredMime,
    videoBitsPerSecond: 2_800_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: preferredMime }));
    recorder.onerror = () => reject(new Error('MediaRecorder failed while recording clip.'));
  });

  recorder.start(250);
  const startWall = performance.now();
  source.start();

  return await new Promise<ExportedReelResult>((resolve, reject) => {
    let rafId = 0;

    const finish = async (cancelled: boolean) => {
      cancelAnimationFrame(rafId);
      try {
        source.stop();
      } catch {
        // Ignore already stopped
      }
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      if (ownsCtx) {
        await audioCtx.close();
      }
      if (cancelled) {
        reject(new Error('Export cancelled.'));
        return;
      }
      try {
        const blob = await stopped;
        const isMp4 = preferredMime.startsWith('video/mp4');
        resolve({
          blob,
          extension: isMp4 ? 'mp4' : 'webm',
          mimeType: preferredMime,
          durationSec: prepared.totalDurationSec,
          usedWebCodecs: false,
        });
      } catch (err) {
        reject(err);
      }
    };

    const tick = () => {
      if (signal?.aborted) {
        void finish(true);
        return;
      }
      const elapsedSec = (performance.now() - startWall) / 1000;
      renderReelFrame(
        ctx,
        width,
        height,
        prepared.segments,
        prepared.totalDurationSec,
        Math.min(elapsedSec, prepared.totalDurationSec),
        options
      );

      const pct = Math.min(96, Math.round((elapsedSec / prepared.totalDurationSec) * 95));
      onProgress?.({
        stage: 'encoding',
        percent: pct,
        message: `Recording clip in real-time (${pct}%)...`,
      });

      if (elapsedSec >= prepared.totalDurationSec) {
        void finish(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

/**
 * Exports a synced Quran Social Media Video Clip (prefers fast WebCodecs MP4, falls back to MediaRecorder).
 */
export async function exportQuranReel(
  ayahs: QuranAyah[],
  reciterId: string,
  options: ReelRenderOptions,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<ExportedReelResult> {
  // Create and unlock AudioContext synchronously inside the user's tap gesture
  // so iOS Safari allows MediaRecorder fallback audio after async MP3 fetches.
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const sharedAudioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
  void sharedAudioCtx.resume().catch(() => undefined);

  try {
    onProgress?.({
      stage: 'fetching',
      percent: 2,
      message: `Loading audio for ${ayahs.length} ${ayahs.length === 1 ? 'ayah' : 'ayahs'}...`,
    });

    const prepared = await prepareReelAudio(
      ayahs,
      reciterId,
      (loaded, total) => {
        onProgress?.({
          stage: 'fetching',
          percent: Math.round((loaded / total) * 10),
          message: `Fetching reciter audio (${loaded}/${total})...`,
        });
      },
      sharedAudioCtx
    );

    if (signal?.aborted) throw new Error('Export cancelled.');

    const { width, height } = getReelDimensions(options.aspectRatio);
    const supportsWebCodecs = await canUseWebCodecsMp4(width, height);

    if (supportsWebCodecs) {
      try {
        return await exportWithWebCodecsMp4(prepared, options, onProgress, signal);
      } catch (err) {
        if (signal?.aborted) throw err;
        // Graceful fallback to MediaRecorder if hardware WebCodecs fails
        return await exportWithMediaRecorder(
          prepared,
          options,
          onProgress,
          signal,
          sharedAudioCtx
        );
      }
    }

    return await exportWithMediaRecorder(
      prepared,
      options,
      onProgress,
      signal,
      sharedAudioCtx
    );
  } finally {
    await sharedAudioCtx.close().catch(() => undefined);
  }
}

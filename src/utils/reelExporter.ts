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
const FETCH_TIMEOUT_MS = 18_000;

let mediabunnyAacRegistered = false;

function createNativeAudioContext(): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  // IMPORTANT for iOS Safari: NEVER force { sampleRate: 44100 } because iPhone hardware
  // runs at 48000 Hz and forcing a mismatched sampleRate causes silent/stalled WebKit audio.
  return new AudioCtx();
}

/**
 * Safari-safe decodeAudioData supporting both Promise and legacy callback forms,
 * with a safety timeout so a corrupt/stalled buffer can never hang the UI forever.
 */
function decodeAudioDataSafe(
  audioCtx: AudioContext,
  arrayBuf: ArrayBuffer
): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Audio decoding timed out on this device. Please try again.'));
      }
    }, 15_000);

    const finishResolve = (buf: AudioBuffer) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(buf);
    };

    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(err instanceof Error ? err : new Error('Could not decode recitation audio.'));
    };

    try {
      const maybePromise = audioCtx.decodeAudioData(
        arrayBuf.slice(0),
        finishResolve,
        finishReject
      );
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(finishResolve, finishReject);
      }
    } catch (err) {
      finishReject(err);
    }
  });
}

async function fetchWithTimeout(
  url: string,
  signal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Fetches all selected Ayah MP3s via our CORS-safe /api/audio-proxy endpoint,
 * decodes them using the device's native AudioContext sample rate, and builds
 * a gapless timeline + concatenated stereo AudioBuffer.
 */
export async function prepareReelAudio(
  ayahs: QuranAyah[],
  reciterId: string,
  onProgress?: (loaded: number, total: number) => void,
  existingAudioCtx?: AudioContext,
  signal?: AbortSignal
): Promise<PreparedReelAudio> {
  if (ayahs.length === 0) {
    throw new Error('Select at least one Ayah to prepare audio.');
  }

  const audioCtx = existingAudioCtx ?? createNativeAudioContext();
  const ownsCtx = !existingAudioCtx;

  try {
    // Full-Surah timestamped reciter (e.g. MP3Quran Okasha Kameny):
    // Fetch the Surah MP3 once and slice each selected ayah's [audioStartSec, audioEndSec] window.
    if (ayahs[0]?.audioStartSec !== undefined) {
      onProgress?.(1, ayahs.length);
      const surahMatch = ayahs[0].audioUrl.match(/\/(\d{3})\.mp3$/);
      const surahNum = surahMatch ? parseInt(surahMatch[1], 10) : 1;
      const proxyUrl = `/api/audio-proxy?reciter=${encodeURIComponent(
        reciterId
      )}&surah=${surahNum}`;

      const res = await fetchWithTimeout(proxyUrl, signal);
      if (!res.ok) {
        throw new Error(
          `Could not fetch Surah audio for this reciter (HTTP ${res.status}).`
        );
      }

      const arrayBuf = await res.arrayBuffer();
      if (signal?.aborted) throw new Error('Export cancelled.');
      onProgress?.(ayahs.length, ayahs.length);
      const fullBuf = await decodeAudioDataSafe(audioCtx, arrayBuf);

      const sampleRate = fullBuf.sampleRate;
      const fullL = fullBuf.getChannelData(0);
      const fullR = fullBuf.numberOfChannels > 1 ? fullBuf.getChannelData(1) : fullL;

      const slices: Array<{ startSample: number; lengthSamples: number; durSec: number }> = [];
      const segments: ReelAyahSegment[] = [];
      let cursorSec = 0;

      for (let i = 0; i < ayahs.length; i++) {
        const a = ayahs[i];
        const sSec = Math.max(0, a.audioStartSec ?? 0);
        const eSec = Math.min(fullBuf.duration, a.audioEndSec ?? fullBuf.duration);
        const startSample = Math.min(fullL.length, Math.floor(sSec * sampleRate));
        const endSample = Math.min(
          fullL.length,
          Math.max(startSample + 1, Math.floor(eSec * sampleRate))
        );
        const lengthSamples = endSample - startSample;
        const durSec = lengthSamples / sampleRate;
        const gap = i < ayahs.length - 1 ? INTER_AYAH_GAP_SEC : OUTRO_TAIL_SEC;

        slices.push({ startSample, lengthSamples, durSec });
        segments.push({
          ayah: a,
          startSec: cursorSec,
          endSec: cursorSec + durSec + gap,
        });
        cursorSec += durSec + gap;
      }

      const totalDurationSec = cursorSec;
      const totalSamples = Math.ceil(totalDurationSec * sampleRate);
      const combined = audioCtx.createBuffer(2, totalSamples, sampleRate);
      const leftOut = combined.getChannelData(0);
      const rightOut = combined.getChannelData(1);

      for (let i = 0; i < slices.length; i++) {
        const { startSample, lengthSamples } = slices[i];
        const offsetSample = Math.floor(segments[i].startSec * sampleRate);
        const copyLen = Math.min(lengthSamples, totalSamples - offsetSample);
        for (let s = 0; s < copyLen; s++) {
          leftOut[offsetSample + s] = fullL[startSample + s];
          rightOut[offsetSample + s] = fullR[startSample + s];
        }
      }

      return {
        segments,
        totalDurationSec,
        combinedBuffer: combined,
      };
    }

    const decodedBuffers: AudioBuffer[] = [];

    for (let i = 0; i < ayahs.length; i++) {
      if (signal?.aborted) throw new Error('Export cancelled.');
      onProgress?.(i + 1, ayahs.length);
      const ayah = ayahs[i];
      const everyAyahMatch = ayah.audioUrl.match(
        /^https:\/\/everyayah\.com\/data\/.+\/(\d{6})\.mp3$/
      );
      const codeParam = everyAyahMatch ? `&code=${everyAyahMatch[1]}` : '';
      const proxyUrl = `/api/audio-proxy?reciter=${encodeURIComponent(
        reciterId
      )}&ayah=${ayah.number}${codeParam}`;

      const res = await fetchWithTimeout(proxyUrl, signal);
      if (!res.ok) {
        throw new Error(
          `Could not fetch recitation audio for Ayah ${ayah.numberInSurah} (HTTP ${res.status}).`
        );
      }

      const arrayBuf = await res.arrayBuffer();
      if (signal?.aborted) throw new Error('Export cancelled.');
      const decoded = await decodeAudioDataSafe(audioCtx, arrayBuf);
      decodedBuffers.push(decoded);
    }

    // Build exact segment timeline & combined stereo AudioBuffer at native sampleRate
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
    const sampleRate = decodedBuffers[0]?.sampleRate || audioCtx.sampleRate;
    const totalSamples = Math.ceil(totalDurationSec * sampleRate);
    const combined = audioCtx.createBuffer(2, totalSamples, sampleRate);
    const leftOut = combined.getChannelData(0);
    const rightOut = combined.getChannelData(1);

    for (let i = 0; i < decodedBuffers.length; i++) {
      const buf = decodedBuffers[i];
      const offsetSample = Math.floor(segments[i].startSec * sampleRate);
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
      await audioCtx.close().catch(() => undefined);
    }
  }
}

async function canUseNativeWebCodecsVideo(width: number, height: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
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
    return Boolean(vSupport.supported);
  } catch {
    return false;
  }
}

async function canUseNativeWebCodecsAudio(sampleRate: number): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return false;
  }
  try {
    const aSupport = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    return Boolean(aSupport.supported);
  } catch {
    return false;
  }
}

/**
 * Primary fast path (Chrome / Edge / Android): Hardware WebCodecs (H.264 + AAC)
 * muxed via mp4-muxer into a genuine .mp4 file faster than real-time.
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

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal?.aborted) throw new Error('Export cancelled.');
    if (encodeError) throw encodeError;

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
 * iPhone / iOS Safari (16.4+) & Safari macOS fast path:
 * Uses native hardware H.264 VideoEncoder + lazy-loaded WASM AAC encoder (@mediabunny/aac-encoder)
 * so exported MP4s ALWAYS contain crisp, standards-compliant AAC audio (zero silent MediaRecorder bug!).
 */
async function exportWithMediabunnyAacMp4(
  prepared: PreparedReelAudio,
  options: ReelRenderOptions,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<ExportedReelResult> {
  onProgress?.({
    stage: 'encoding',
    percent: 11,
    message: 'Loading iOS AAC audio encoder...',
  });

  const [
    { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource },
    { registerAacEncoder },
  ] = await Promise.all([
    import('mediabunny'),
    import('@mediabunny/aac-encoder'),
  ]);

  if (signal?.aborted) throw new Error('Export cancelled.');

  if (!mediabunnyAacRegistered) {
    registerAacEncoder();
    mediabunnyAacRegistered = true;
  }

  const { width, height } = getReelDimensions(options.aspectRatio);
  const fps = 30;
  const totalFrames = Math.max(1, Math.ceil(prepared.totalDurationSec * fps));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D canvas for video export.');

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target,
  });

  const videoSource = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: 2_800_000,
  });
  const audioSource = new AudioBufferSource({
    codec: 'aac',
    bitrate: 128_000,
  });

  output.addVideoTrack(videoSource, { frameRate: fps });
  output.addAudioTrack(audioSource);

  await output.start();

  onProgress?.({
    stage: 'encoding',
    percent: 14,
    message: 'Encoding reciter audio track (AAC)...',
  });

  await audioSource.add(prepared.combinedBuffer);
  audioSource.close();

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (signal?.aborted) {
      await output.cancel().catch(() => undefined);
      throw new Error('Export cancelled.');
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

    await videoSource.add(timeSec, 1 / fps, {
      keyFrame: frameIdx % (fps * 2) === 0,
    });

    if (frameIdx % 10 === 0 || frameIdx === totalFrames - 1) {
      const pct = 18 + Math.round(((frameIdx + 1) / totalFrames) * 77);
      onProgress?.({
        stage: 'encoding',
        percent: pct,
        message: `Rendering frame ${frameIdx + 1} / ${totalFrames} (${Math.round(
          ((frameIdx + 1) / totalFrames) * 100
        )}%)`,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  videoSource.close();

  onProgress?.({
    stage: 'finalizing',
    percent: 97,
    message: 'Finalizing MP4 with AAC audio...',
  });

  await output.finalize();

  if (!target.buffer) {
    throw new Error('MP4 finalization returned an empty buffer.');
  }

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
 * Legacy fallback path for older browsers without WebCodecs VideoEncoder:
 * Real-time Canvas captureStream + MediaRecorder at native hardware AudioContext sampleRate.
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

  renderReelFrame(
    ctx,
    width,
    height,
    prepared.segments,
    prepared.totalDurationSec,
    0,
    options
  );

  const audioCtx = existingAudioCtx ?? createNativeAudioContext();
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

  // Keep WebKit's audio render thread active by routing a near-silent tap to destination
  const keepAliveGain = audioCtx.createGain();
  keepAliveGain.gain.value = 0.0001;
  source.connect(keepAliveGain);
  keepAliveGain.connect(audioCtx.destination);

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
        keepAliveGain.disconnect();
      } catch {
        // Ignore already stopped
      }
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      if (ownsCtx) {
        await audioCtx.close().catch(() => undefined);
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
 * Exports a synced Quran Social Media Video Clip with guaranteed AAC audio across Desktop, Android & iPhone:
 * 1) Hardware WebCodecs (VideoEncoder + AudioEncoder) -> fastest on Chrome/Edge/Android
 * 2) Hardware VideoEncoder + WASM AAC (@mediabunny/aac-encoder) -> guaranteed audio on iPhone/Safari 16.4+
 * 3) Hardened MediaRecorder fallback for older browsers
 */
export async function exportQuranReel(
  ayahs: QuranAyah[],
  reciterId: string,
  options: ReelRenderOptions,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal
): Promise<ExportedReelResult> {
  // Unlock native-rate AudioContext synchronously during the tap gesture for iOS Safari
  const sharedAudioCtx = createNativeAudioContext();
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
      sharedAudioCtx,
      signal
    );

    if (signal?.aborted) throw new Error('Export cancelled.');

    const { width, height } = getReelDimensions(options.aspectRatio);
    const hasNativeVideo = await canUseNativeWebCodecsVideo(width, height);
    const hasNativeAudio = await canUseNativeWebCodecsAudio(
      prepared.combinedBuffer.sampleRate
    );

    // Path 1: Full native WebCodecs (Desktop / Android Chrome)
    if (hasNativeVideo && hasNativeAudio) {
      try {
        return await exportWithWebCodecsMp4(prepared, options, onProgress, signal);
      } catch (err) {
        if (signal?.aborted) throw err;
        // Fall through to Mediabunny WASM AAC path
      }
    }

    // Path 2: Native VideoEncoder + WASM AAC (iPhone / iPad / Safari macOS!)
    if (hasNativeVideo) {
      try {
        return await exportWithMediabunnyAacMp4(prepared, options, onProgress, signal);
      } catch (err) {
        if (signal?.aborted) throw err;
        // Fall through to hardened MediaRecorder fallback
      }
    }

    // Path 3: Hardened MediaRecorder fallback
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

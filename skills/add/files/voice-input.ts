"use client";

import { loudness } from "./voice-model";

/** Something to record from. The recorder uses the microphone unless you hand it one of these. */
export interface VoiceInput {
  /** How loud it is right now, 0 to 1. Asked about 20 times a second. */
  level: () => number;
  pause: () => void;
  resume: () => void;
  /** Ends the recording, lets go of the device and resolves to the sound, if there is any. */
  stop: () => Promise<Blob | undefined>;
  /** Lets go of the device at once and keeps nothing. */
  close: () => void;
  /** Set by the recorder; call it if the device goes away in the middle. */
  onLost?: () => void;
}

/** The person's microphone, through the browser. Only call it after they pressed record: it asks for permission. */
export async function openMicrophone(): Promise<VoiceInput> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new DOMException("Recording is not available here", "NotSupportedError");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let audio: AudioContext | null = null;
  const release = () => {
    for (const t of stream.getTracks()) t.stop();
    if (audio && audio.state !== "closed") void audio.close();
    audio = null;
  };
  try {
    audio = new AudioContext();
    void audio.resume();
    const ear = audio.createAnalyser();
    ear.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(ear);
    const samples = new Float32Array(ear.fftSize);
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start(1000);
    const input: VoiceInput = {
      level: () => {
        ear.getFloatTimeDomainData(samples);
        return loudness(samples);
      },
      pause: () => recorder.state === "recording" && recorder.pause(),
      resume: () => recorder.state === "paused" && recorder.resume(),
      stop: () =>
        new Promise((done) => {
          const finish = () => {
            release();
            done(chunks.length ? new Blob(chunks, { type: recorder.mimeType }) : undefined);
          };
          if (recorder.state === "inactive") return finish();
          recorder.onstop = finish;
          recorder.stop();
        }),
      close: () => {
        recorder.ondataavailable = null;
        if (recorder.state !== "inactive") recorder.stop();
        release();
      },
    };
    // Unplugged, or permission taken back while recording.
    stream.getAudioTracks()[0]?.addEventListener("ended", () => input.onLost?.());
    return input;
  } catch (e) {
    release();
    throw e;
  }
}

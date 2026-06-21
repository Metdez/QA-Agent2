export interface TranscribeConfig {
  region: string;
  languageCode: string;
  mediaEncoding: string;
  mediaSampleRateHertz: number;
}

export function appLocaleToTranscribeLanguageCode(appLocale: string): string {
  const map: Record<string, string> = {
    en: "en-US",
    es: "es-US",
    fr: "fr-FR",
  };
  return map[appLocale] ?? "en-US";
}

export interface TranscribeCallbacks {
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  onError?: (error: Error) => void;
  onStart?: () => void;
  onStop?: (audioBlob?: Blob) => void;
}

export class TranscribeStream {
  private config: TranscribeConfig;
  private callbacks: TranscribeCallbacks;
  private isRecording = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private pollingInterval: NodeJS.Timeout | null = null;
  private recordedAudioBlob: Blob | null = null;
  private isPaused = false;

  constructor(config: TranscribeConfig, callbacks: TranscribeCallbacks) {
    this.config = config;
    this.callbacks = callbacks;
  }

  // Get the recorded audio blob for playback
  getRecordedAudio(): Blob | null {
    return this.recordedAudioBlob;
  }

  // Pause recording
  pauseRecording() {
    if (!this.isRecording || this.isPaused) return;

    // Always mark as paused for UI consistency
    this.isPaused = true;

    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state === "recording") {
          this.mediaRecorder.pause();
        }
      } catch (error) {
        console.error("Error pausing MediaRecorder", error);
        // Continue with UI pause even if MediaRecorder pause fails
      }
    }
  }

  // Resume recording
  resumeRecording() {
    if (!this.isRecording || !this.isPaused) return;

    // Always mark as not paused for UI consistency
    this.isPaused = false;

    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state === "paused") {
          this.mediaRecorder.resume();
        }
      } catch (error) {
        console.error("Error resuming MediaRecorder", error);
        // Continue with UI resume even if MediaRecorder resume fails
      }
    }
  }

  // Check if pause/resume is supported
  isPauseResumeSupported(): boolean {
    // Check if MediaRecorder is supported at the browser level
    return typeof window !== "undefined" && window.MediaRecorder !== undefined;
  }

  async startRecording() {
    if (this.isRecording) {
      throw new Error("Already recording");
    }

    try {
      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // Fallback for older browsers
        const getUserMedia =
          (
            navigator as Navigator & {
              getUserMedia?: (
                constraints: MediaStreamConstraints,
                success: (stream: MediaStream) => void,
                error: (error: Error) => void,
              ) => void;
            }
          ).getUserMedia ||
          (
            navigator as Navigator & {
              webkitGetUserMedia?: (
                constraints: MediaStreamConstraints,
                success: (stream: MediaStream) => void,
                error: (error: Error) => void,
              ) => void;
            }
          ).webkitGetUserMedia ||
          (
            navigator as Navigator & {
              mozGetUserMedia?: (
                constraints: MediaStreamConstraints,
                success: (stream: MediaStream) => void,
                error: (error: Error) => void,
              ) => void;
            }
          ).mozGetUserMedia ||
          (
            navigator as Navigator & {
              msGetUserMedia?: (
                constraints: MediaStreamConstraints,
                success: (stream: MediaStream) => void,
                error: (error: Error) => void,
              ) => void;
            }
          ).msGetUserMedia;

        if (!getUserMedia) {
          throw new Error(
            "Audio recording is not supported in this browser. Please use a modern browser with microphone support.",
          );
        }

        // Use legacy getUserMedia with Promise wrapper
        const stream = await new Promise<MediaStream>((resolve, reject) => {
          getUserMedia.call(navigator, { audio: true }, resolve, reject);
        });

        await this.setupMediaRecorder(stream);
      } else {
        // Modern getUserMedia API
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: this.config.mediaSampleRateHertz,
          },
        });

        await this.setupMediaRecorder(stream);
      }
    } catch (error) {
      this.isRecording = false;

      // Provide more specific error messages
      let errorMessage = "Failed to access microphone";

      if (error instanceof Error) {
        if (error.name === "NotAllowedError") {
          errorMessage =
            "Microphone access denied. Please allow microphone permissions and try again.";
        } else if (error.name === "NotFoundError") {
          errorMessage =
            "No microphone found. Please connect a microphone and try again.";
        } else if (error.name === "NotSupportedError") {
          errorMessage = "Audio recording is not supported on this device.";
        } else if (error.name === "NotReadableError") {
          errorMessage = "Microphone is already in use by another application.";
        } else {
          errorMessage = error.message;
        }
      }

      this.callbacks.onError?.(new Error(errorMessage));
    }
  }

  private async setupMediaRecorder(stream: MediaStream) {
    // Try different MIME types in order of preference
    const mimeTypes = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/wav",
      "audio/ogg;codecs=opus",
      "audio/ogg",
    ];

    let selectedMimeType = null;
    for (const mimeType of mimeTypes) {
      if (MediaRecorder.isTypeSupported(mimeType)) {
        selectedMimeType = mimeType;
        break;
      }
    }

    if (!selectedMimeType) {
      // Fallback: try without specifying MIME type
      try {
        this.mediaRecorder = new MediaRecorder(stream);
      } catch (error) {
        // Final fallback: use Web Audio API for basic recording
        await this.setupWebAudioRecording(stream);
        return;
      }
    } else {
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: selectedMimeType,
      });
    }

    this.audioChunks = [];

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    this.mediaRecorder.onstop = async () => {
      await this.processAudio();
    };

    this.mediaRecorder.onerror = (event) => {
      this.callbacks.onError?.(
        new Error(
          `MediaRecorder error: ${event instanceof ErrorEvent ? event.error : "Unknown error"}`,
        ),
      );
    };

    this.mediaRecorder.start(1000); // Collect data every second
    this.isRecording = true;
    this.callbacks.onStart?.();
  }

  private async setupWebAudioRecording(stream: MediaStream) {
    try {
      const audioContext = new (window.AudioContext ||
        (window as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext)();
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      const audioChunks: Float32Array[] = [];

      processor.onaudioprocess = (event) => {
        const inputBuffer = event.inputBuffer;
        const inputData = inputBuffer.getChannelData(0);
        audioChunks.push(new Float32Array(inputData));
      };

      // Use a timeout to stop recording instead of onended
      const recordingTimeout = setTimeout(async () => {
        // Convert audio chunks to WAV format
        const wavBlob = this.convertToWAV(audioChunks, audioContext.sampleRate);
        await this.processAudioBlob(wavBlob);

        // Cleanup
        source.disconnect();
        processor.disconnect();
        audioContext.close();
      }, 30000); // 30 second timeout

      source.connect(processor);
      processor.connect(audioContext.destination);

      this.isRecording = true;
      this.callbacks.onStart?.();

      // Store references for cleanup using a simple object
      (
        this as unknown as {
          webAudioRefs?: {
            audioContext: AudioContext;
            processor: ScriptProcessorNode;
            source: MediaStreamAudioSourceNode;
            timeout: NodeJS.Timeout;
          };
        }
      ).webAudioRefs = {
        audioContext,
        processor,
        source,
        timeout: recordingTimeout,
      };
    } catch (error) {
      throw new Error("Failed to initialize audio recording on this device");
    }
  }

  private convertToWAV(audioChunks: Float32Array[], sampleRate: number): Blob {
    // Simple WAV encoder
    const buffer = new ArrayBuffer(44 + audioChunks.length * 2);
    const view = new DataView(buffer);

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + audioChunks.length * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, audioChunks.length * 2, true);

    // Audio data
    let offset = 44;
    for (const chunk of audioChunks) {
      for (let i = 0; i < chunk.length; i++) {
        const sample = Math.max(-1, Math.min(1, chunk[i]));
        view.setInt16(
          offset,
          sample < 0 ? sample * 0x8000 : sample * 0x7fff,
          true,
        );
        offset += 2;
      }
    }

    return new Blob([buffer], { type: "audio/wav" });
  }

  private async processAudioBlob(audioBlob: Blob) {
    try {
      // Store the audio blob for playback
      this.recordedAudioBlob = audioBlob;

      // Send audio to our backend for transcription
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.wav");
      formData.append("languageCode", this.config.languageCode);

      const response = await fetch("/api/transcribe-audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to transcribe audio");
      }

      const result = await response.json();

      if (result.jobName) {
        // Start polling for results
        this.pollForResults(result.jobName);
      } else {
        throw new Error("No job name received from transcription API");
      }
    } catch (error) {
      this.callbacks.onError?.(error as Error);
    }
  }

  private async processAudio() {
    try {
      if (this.audioChunks.length === 0) {
        return;
      }

      const audioBlob = new Blob(this.audioChunks, {
        type: this.mediaRecorder?.mimeType || "audio/webm",
      });

      // Store the audio blob for playback
      this.recordedAudioBlob = audioBlob;

      // Send audio to our backend for transcription
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");
      formData.append("languageCode", this.config.languageCode);

      const response = await fetch("/api/transcribe-audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to transcribe audio");
      }

      const result = await response.json();

      if (result.jobName) {
        // Start polling for results
        this.pollForResults(result.jobName);
      } else {
        throw new Error("No job name received from transcription API");
      }
    } catch (error) {
      this.callbacks.onError?.(error as Error);
    }
  }

  private async pollForResults(jobName: string) {
    const maxAttempts = 30; // 5 minutes with 10-second intervals
    let attempts = 0;

    this.pollingInterval = setInterval(async () => {
      attempts++;

      try {
        const response = await fetch("/api/get-transcription-result", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobName }),
        });

        if (!response.ok) {
          throw new Error("Failed to get transcription result");
        }

        const result = await response.json();

        if (result.status === "COMPLETED") {
          if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
          }

          if (result.transcript) {
            this.callbacks.onTranscript?.(result.transcript, true);
          }
        } else if (result.status === "FAILED") {
          if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
          }

          this.callbacks.onError?.(
            new Error(result.error || "Transcription failed"),
          );
        } else if (attempts >= maxAttempts) {
          if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
          }

          this.callbacks.onError?.(new Error("Transcription timeout"));
        }
      } catch (error) {
        if (this.pollingInterval) {
          clearInterval(this.pollingInterval);
          this.pollingInterval = null;
        }

        this.callbacks.onError?.(error as Error);
      }
    }, 10000); // Poll every 10 seconds
  }

  stopRecording() {
    this.isRecording = false;

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop();
    }

    // Cleanup Web Audio API resources if they exist
    const webAudioRefs = (
      this as unknown as {
        webAudioRefs?: {
          audioContext: AudioContext;
          processor: ScriptProcessorNode;
          source: MediaStreamAudioSourceNode;
          timeout: NodeJS.Timeout;
        };
      }
    ).webAudioRefs;
    if (webAudioRefs) {
      clearTimeout(webAudioRefs.timeout);
      webAudioRefs.source.disconnect();
      webAudioRefs.processor.disconnect();
      webAudioRefs.audioContext.close();
      (this as unknown as { webAudioRefs?: unknown }).webAudioRefs = undefined;
    }

    // Call the onStop callback to notify the UI
    this.callbacks.onStop?.(this.recordedAudioBlob || undefined);
  }

  get isActive() {
    return this.isRecording;
  }
}

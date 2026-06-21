"use client";

import { createFieldEvent } from "@/app/api/orgs/[orgId]/projects/[projectId]/field-events/api";
import { ConfirmPopup } from "@/components/confirm-popup";
import { ImageSelector } from "@/components/ImageSelector/components/ImageSelector";
import { useImageSelector } from "@/components/ImageSelector/hooks/useImageSelector";
import { Button } from "@/components/ui/button";
import { buildFieldAppUrl } from "@/lib/navigation";
import {
  appLocaleToTranscribeLanguageCode,
  TranscribeCallbacks,
  TranscribeConfig,
  TranscribeStream,
} from "@/lib/transcribe";
import { AccInputs } from "@/modules/autodesk/fieldEvent/data";
import { useMutation } from "@tanstack/react-query";
import { Mic, Pause, Play, Square } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DropdownField,
  formatTime,
  FormContainer,
  FormHeader,
  FormLayout,
  FormSection,
  FormSections,
  FullScreenOverlay,
  LoadingSpinner,
  ProcessingOverlay,
  SubmitButton,
  TextAreaField,
  type RecordingState,
} from "../../layout";

export { NewEvent };

type Priority = "LOW" | "MEDIUM" | "HIGH";

const NewEvent = ({
  orgId,
  projectId,
  accInputs,
}: {
  orgId: string;
  projectId: string;
  accInputs?: AccInputs;
}) => {
  const locale = useLocale();
  const t = useTranslations("fieldEvents.new");
  const tRoot = useTranslations();
  const router = useRouter();

  const priorityOptions = useMemo(
    () => [
      { value: "HIGH" as const, label: t("priorityHigh") },
      { value: "MEDIUM" as const, label: t("priorityMedium") },
      { value: "LOW" as const, label: t("priorityLow") },
    ],
    [t],
  );

  // Core state
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [previousRecordingState, setPreviousRecordingState] =
    useState<RecordingState>("idle");
  const [transcript, setTranscript] = useState<string>("");
  const [recordingTime, setRecordingTime] = useState<number>(0);
  const [isTranscriptLoading, setIsTranscriptLoading] =
    useState<boolean>(false);
  const [canStop, setCanStop] = useState<boolean>(false);
  const [priority, setPriority] = useState<Priority>("MEDIUM");
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(
    null,
  );
  const [writtenDescription, setWrittenDescription] = useState<string>("");

  // Image selector state
  const {
    images,
    error: imageError,
    addImages,
    removeImage,
    getS3Urls,
  } = useImageSelector();

  // Refs
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const transcribeRef = useRef<TranscribeStream | null>(null);
  const isInRecordingSession = useRef(false);
  const skipDeleteDialogCancelRef = useRef(false);
  const useIssueCreate = useMutation({
    mutationFn: async () =>
      createFieldEvent(orgId, projectId, {
        userVoiceTranscript: transcript,
        userNotes: writtenDescription,
        pictureUrls: await getS3Urls(),
        priority,
        accInputs,
      }),
    onSuccess: (data) => {
      router.push(
        buildFieldAppUrl({
          orgId,
          projectId,
          path: `/events/${data.id}`,
        }),
      );
    },
    onError: (error) => {
      setError(
        t("uploadError", {
          details: error instanceof Error ? error.message : t("unknownError"),
        }),
      );
    },
  });

  const isProcessing = useIssueCreate.isPending;

  // Handle body scroll locking when overlays are active
  useEffect(() => {
    const hasActiveOverlay =
      isProcessing ||
      recordingState === "paused" ||
      recordingState === "playing" ||
      recordingState === "confirmDelete" ||
      recordingState === "camera" ||
      recordingState === "confirmDeletePhotos" ||
      recordingState === "imageModal";

    if (hasActiveOverlay) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isProcessing, recordingState]);

  // Initialize / refresh transcribe stream when locale changes (languageCode)
  useEffect(() => {
    const config: TranscribeConfig = {
      region: "us-east-1",
      languageCode: appLocaleToTranscribeLanguageCode(locale),
      mediaEncoding: "webm",
      mediaSampleRateHertz: 16000,
    };

    const callbacks: TranscribeCallbacks = {
      onTranscript: (text, isFinal) => {
        if (isFinal) {
          setTranscript((prev) => prev + " " + text);
          setIsTranscriptLoading(false);
        }
      },
      onError: (error) => {
        setError(error.message);
        setRecordingState("idle");
        setIsTranscriptLoading(false);
        isInRecordingSession.current = false;
      },
      onStart: () => {
        setRecordingState("recording");
        setError(null);
        isInRecordingSession.current = true;
      },
      onStop: (audioBlob) => {
        if (isInRecordingSession.current) {
          setRecordingState("completed");
          setIsTranscriptLoading(true);
          if (audioBlob) {
            setRecordedAudioBlob(audioBlob);
          }
          isInRecordingSession.current = false;
        }
      },
    };

    transcribeRef.current = new TranscribeStream(config, callbacks);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsInitialized(true);

    return () => {
      transcribeRef.current?.stopRecording();
      transcribeRef.current = null;
    };
  }, [locale]);

  // Device compatibility check
  const checkDeviceCompatibility = () => {
    if (!navigator.mediaDevices?.getUserMedia && !window.MediaRecorder) {
      return {
        supported: false,
        message: t("audioNotSupported"),
      };
    }
    return { supported: true, message: "" };
  };

  // Recording timer
  useEffect(() => {
    if (recordingState === "recording") {
      intervalRef.current = setInterval(() => {
        setRecordingTime((prev) => {
          const newTime = prev + 100;
          if (newTime >= 15000 && !canStop) {
            setCanStop(true);
          }
          return newTime;
        });
      }, 100);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [recordingState, canStop]);

  // Recording handlers
  const handleStartRecording = async () => {
    try {
      const compatibility = checkDeviceCompatibility();
      if (!compatibility.supported) {
        setError(compatibility.message);
        return;
      }

      if (transcribeRef.current) {
        setRecordingTime(0);
        setTranscript("");
        setCanStop(false);
        setError(null);
        setRecordedAudioBlob(null);
        if (audioElement) {
          audioElement.pause();
          setAudioElement(null);
        }
        await transcribeRef.current.startRecording();
      } else {
        setError(t("recorderNotInitialized"));
      }
    } catch (error) {
      setError((error as Error).message);
    }
  };

  const handleStopRecording = () => {
    if (!canStop) return;
    if (transcribeRef.current) {
      transcribeRef.current.stopRecording();
    }
  };

  const handlePauseRecording = () => {
    if (transcribeRef.current) {
      transcribeRef.current.pauseRecording();
      setRecordingState("paused");
    }
  };

  const handleResumeRecording = () => {
    if (transcribeRef.current) {
      transcribeRef.current.resumeRecording();
      setRecordingState("recording");
    }
  };

  const handlePlayRecording = () => {
    let audioBlob = recordedAudioBlob;
    if (!audioBlob && transcribeRef.current) {
      audioBlob = transcribeRef.current.getRecordedAudio();
    }

    if (!audioBlob) {
      setError(t("noRecordingToPlay"));
      return;
    }

    try {
      const audio = new Audio(URL.createObjectURL(audioBlob));

      audio.onended = () => {
        setRecordingState("completed");
        setAudioElement(null);
      };

      audio.onerror = () => {
        setError(t("playRecordingFailed"));
        setRecordingState("completed");
        setAudioElement(null);
      };

      audio
        .play()
        .then(() => {
          setRecordingState("playing");
          setAudioElement(audio);
        })
        .catch(() => {
          setError(t("playRecordingFailed"));
          setRecordingState("completed");
        });
    } catch (error) {
      setError(t("playRecordingFailed"));
      setRecordingState("completed");
    }
  };

  const handleStopPlayback = () => {
    if (audioElement) {
      audioElement.pause();
      // eslint-disable-next-line react-hooks/immutability
      audioElement.currentTime = 0;
      setAudioElement(null);
    }
    setRecordingState("completed");
  };

  const handleRecordAgain = () => {
    setPreviousRecordingState(recordingState);
    setRecordingState("confirmDelete");
  };

  const handleConfirmDelete = () => {
    skipDeleteDialogCancelRef.current = true;
    try {
      if (transcribeRef.current?.isActive) {
        transcribeRef.current.stopRecording();
      }

      setRecordingState("idle");
      setRecordingTime(0);
      setTranscript("");
      setIsTranscriptLoading(false);
      setError(null);
      setRecordedAudioBlob(null);
      setCanStop(false);

      if (audioElement) {
        audioElement.pause();
        setAudioElement(null);
      }
    } finally {
      setTimeout(() => {
        skipDeleteDialogCancelRef.current = false;
      }, 0);
    }
  };

  const handleCancelDelete = () => {
    setRecordingState(previousRecordingState);
  };

  // Check if form is valid for processing
  const isFormValid = () => {
    const hasPhotos = images.length > 0;
    const hasVoiceRecording =
      transcript.trim() !== "" || recordedAudioBlob !== null;
    const hasWrittenDescription = writtenDescription.trim() !== "";
    const hasDescription = hasVoiceRecording || hasWrittenDescription;

    return hasPhotos && hasDescription;
  };

  return (
    <FormLayout>
      {/* Processing overlay */}
      <ProcessingOverlay isProcessing={isProcessing} />

      {/* Global overlays that cover the entire form area */}
      {/* Pause overlay */}
      {recordingState === "paused" && (
        <FullScreenOverlay>
          <div className="text-center">
            <button
              onClick={handleResumeRecording}
              className="bg-white/90 backdrop-blur-sm rounded-full p-3 sm:p-4 cursor-pointer mb-3 sm:mb-4 hover:bg-white transition-colors shadow-lg"
            >
              <Play className="h-6 w-6 sm:h-8 sm:w-8 text-slate-700" />
            </button>
            <div className="text-slate-700 text-sm sm:text-base font-medium">
              {t("continueRecording")}
            </div>
          </div>

          {/* Delete recording button at bottom */}
          <div className="fixed bottom-4 sm:bottom-8 left-1/2 transform -translate-x-1/2 z-50">
            <Button
              onClick={handleRecordAgain}
              variant="outline"
              className="bg-slate-100 border-red-600 text-black px-4 sm:px-6 py-2 sm:py-2.5 rounded-[10px] text-sm sm:text-base"
            >
              <Square className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-2.5" />
              <span className="text-[14px] sm:text-[16px] font-medium leading-[20px] sm:leading-[24px]">
                {t("deleteRecording")}
              </span>
            </Button>
          </div>
        </FullScreenOverlay>
      )}

      {/* Playback overlay */}
      {recordingState === "playing" && (
        <FullScreenOverlay>
          <div className="text-center">
            <button
              onClick={handleStopPlayback}
              className="bg-white/90 backdrop-blur-sm rounded-full p-3 sm:p-4 cursor-pointer mb-3 sm:mb-4 hover:bg-white transition-colors shadow-lg"
            >
              <Square className="h-6 w-6 sm:h-8 sm:w-8 text-slate-700" />
            </button>
            <div className="text-slate-700 text-sm sm:text-base font-medium">
              {t("playingRecording")}
            </div>
          </div>
        </FullScreenOverlay>
      )}

      {/* Confirm delete overlay */}
      <ConfirmPopup
        open={recordingState === "confirmDelete"}
        onOpenChange={(open) => {
          if (!open) {
            if (skipDeleteDialogCancelRef.current) {
              return;
            }
            handleCancelDelete();
          }
        }}
        title={t("confirmDeleteTitle")}
        description={t("confirmDeleteDescription")}
        onConfirm={handleConfirmDelete}
        confirmLabel={tRoot("delete")}
        cancelLabel={tRoot("cancel")}
        confirmVariant="destructive"
      />

      <FormContainer>
        {/* Header */}
        <FormHeader
          title={t("headerTitle")}
          description={t("headerDescription")}
        />

        {/* Form Sections */}
        <FormSections>
          {/* Voice Recording Section */}
          <FormSection title={t("voiceRecording")}>
            <div className="flex items-center gap-2">
              {recordingState === "recording" && (
                <>
                  <span>{t("recording")}</span>
                  <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
                  <span className="text-sm sm:text-base font-normal text-slate-600">
                    {formatTime(recordingTime)}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
              {recordingState === "idle" && (
                <Button
                  onClick={handleStartRecording}
                  disabled={!isInitialized}
                  className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-[10px] w-full sm:w-auto text-sm sm:text-base ${
                    isInitialized
                      ? "bg-[#1e4c7b] hover:bg-[#1e4c7b]/90 text-slate-50"
                      : "bg-slate-400 text-slate-50 cursor-not-allowed opacity-60"
                  }`}
                >
                  <Mic className="h-5 w-5 sm:h-6 sm:w-6 mr-2 sm:mr-2.5" />
                  <span className="text-[16px] font-medium leading-[20px]">
                    {isInitialized ? t("startRecording") : t("initializing")}
                  </span>
                </Button>
              )}

              {recordingState === "idle" && isInitialized && (
                <div className="text-xs text-slate-500 mt-1 sm:mt-2">
                  {(() => {
                    const compatibility = checkDeviceCompatibility();
                    if (!compatibility.supported) {
                      return compatibility.message;
                    }
                    return "";
                  })()}
                </div>
              )}

              {recordingState === "recording" && (
                <>
                  <div className="relative">
                    <Button
                      onClick={handleStopRecording}
                      className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-[10px] w-full sm:w-auto text-sm sm:text-base ${
                        canStop
                          ? "bg-red-600 hover:bg-red-700 text-slate-50"
                          : "bg-slate-400 text-slate-50 cursor-not-allowed opacity-60"
                      }`}
                      disabled={!canStop}
                    >
                      <Square className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-2.5" />
                      <span className="text-[16px] font-medium leading-[20px]">
                        {t("endRecording")}
                      </span>
                    </Button>
                    {!canStop && (
                      <div
                        className="absolute inset-0 bg-slate-400 opacity-40 rounded-[10px] pointer-events-none transition-all duration-1000"
                        style={{
                          width: `${Math.max(0, 100 - (recordingTime / 15000) * 100)}%`,
                          right: "0",
                        }}
                      />
                    )}
                  </div>
                  <Button
                    onClick={handlePauseRecording}
                    variant="outline"
                    className="border-slate-300 text-black px-3 sm:px-4 py-2 rounded-[10px] w-full sm:w-auto text-sm sm:text-base"
                  >
                    <Pause className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-2.5" />
                    <span className="text-[16px] leading-[20px]">
                      {t("pause")}
                    </span>
                  </Button>
                </>
              )}

              {recordingState === "completed" && (
                <>
                  <Button
                    onClick={handlePlayRecording}
                    className="bg-[#1e4c7b] hover:bg-[#1e4c7b]/85 text-slate-50 px-4 sm:px-6 py-2 sm:py-2.5 rounded-[10px] w-full sm:w-auto text-sm sm:text-base"
                  >
                    <Play className="h-5 w-5 sm:h-6 sm:w-6 mr-2 sm:mr-2.5" />
                    <span className="text-[16px] font-medium leading-[20px]">
                      {t("playRecording")}
                    </span>
                  </Button>
                  <Button
                    onClick={handleRecordAgain}
                    variant="outline"
                    className="border-red-600 text-black hover:bg-slate-200/90 px-3 sm:px-4 py-2 rounded-[10px] w-full sm:w-auto text-sm sm:text-base"
                  >
                    <Mic className="h-4 w-4 sm:h-5 sm:w-5 mr-2 sm:mr-2.5" />
                    <span className="text-[16px] leading-[20px]">
                      {t("restart")}
                    </span>
                  </Button>
                </>
              )}
            </div>
          </FormSection>

          {/* Recording Transcript Section */}
          <FormSection title={t("recordingTranscript")}>
            <div className="bg-slate-200 rounded-[10px] border border-slate-400 h-[100px] sm:h-[120px] md:h-[150px]">
              {error ? (
                <div className="h-full flex items-center justify-center p-3 sm:p-4">
                  <div className="text-center">
                    <div className="text-red-600 text-sm sm:text-base font-medium mb-2">
                      {t("recordingError")}
                    </div>
                    <div className="text-red-500 text-xs">{error}</div>
                  </div>
                </div>
              ) : recordingState === "completed" ||
                recordingState === "playing" ? (
                isTranscriptLoading ? (
                  <LoadingSpinner />
                ) : (
                  <TextAreaField
                    value={transcript}
                    onChange={setTranscript}
                    placeholder={t("transcriptPlaceholder")}
                  />
                )
              ) : (
                <div className="h-full flex items-center justify-center">
                  <span className="text-slate-500 text-[14px] sm:text-[16px] px-3 sm:px-4 text-center">
                    {!isInitialized
                      ? t("initializingRecorder")
                      : recordingState === "recording"
                        ? ""
                        : t("noRecordingAvailable")}
                  </span>
                </div>
              )}
            </div>
          </FormSection>

          {/* Written Description Section */}
          <FormSection title={t("writtenDescription")}>
            <TextAreaField
              value={writtenDescription}
              onChange={setWrittenDescription}
              placeholder={t("writtenDescriptionPlaceholder")}
            />
          </FormSection>

          {/* Photos Section */}
          <FormSection title={t("photos")} required>
            <ImageSelector
              images={images}
              onImagesAdd={addImages}
              onImageRemove={removeImage}
              error={imageError}
            />
          </FormSection>

          {/* Priority Section */}
          <FormSection title={t("priority")} required>
            <DropdownField
              value={priority}
              onValueChange={(value) => setPriority(value as Priority)}
              placeholder={t("selectPriority")}
              options={priorityOptions}
            />
          </FormSection>
        </FormSections>

        {/* Submit Button */}
        <SubmitButton
          onClick={() => useIssueCreate.mutate()}
          disabled={!isFormValid()}
        >
          <span className="text-[16px] font-medium leading-[20px]">
            {t("process")}
          </span>
        </SubmitButton>
      </FormContainer>
    </FormLayout>
  );
};

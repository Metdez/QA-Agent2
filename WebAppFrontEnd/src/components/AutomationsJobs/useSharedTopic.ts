"use client";

import { useCallback, useRef, useState } from "react";

export { topicSlug, useSharedTopic };

type ExpandedMap = Record<string, boolean>;

const topicSlug = (topic: string) =>
  topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const readSharedSlug = () =>
  typeof window === "undefined"
    ? null
    : decodeURIComponent(window.location.hash.slice(1)) || null;

const useSharedTopic = (
  topics: { topic: string }[] | null,
): {
  expandedTopics: ExpandedMap;
  toggleTopic: (topic: string) => void;
  sectionRef: (el: HTMLElement | null) => void;
} => {
  const [sharedSlug] = useState(readSharedSlug);

  const sharedTopic =
    sharedSlug != null
      ? (topics?.find((t) => topicSlug(t.topic) === sharedSlug)?.topic ?? null)
      : null;

  const [prevTopics, setPrevTopics] = useState(topics);
  const [expandedTopics, setExpandedTopics] = useState<ExpandedMap>(
    sharedTopic ? { [sharedTopic]: true } : {},
  );
  if (prevTopics !== topics) {
    setPrevTopics(topics);
    setExpandedTopics(sharedTopic ? { [sharedTopic]: true } : {});
  }

  const toggleTopic = (topic: string) =>
    setExpandedTopics((prev) => ({ ...prev, [topic]: !prev[topic] }));

  // Scroll to the shared section once, when its element first mounts.
  const scrolled = useRef(false);
  const sectionRef = useCallback(
    (el: HTMLElement | null) => {
      if (el && !scrolled.current && el.id === sharedSlug) {
        scrolled.current = true;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [sharedSlug],
  );

  return { expandedTopics, toggleTopic, sectionRef };
};

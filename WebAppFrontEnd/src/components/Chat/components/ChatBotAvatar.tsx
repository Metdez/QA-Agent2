"use client";

import { useCallback, useState } from "react";

import { AnimatedLogo } from "@/components/AnimatedLogo";
import { EnlayeLogo } from "@/components/icons/EnlayeLogo";
import { cn } from "@/lib/utils";

export { ChatBotAvatar };

type AvatarAnim = "boing" | "mega";

const ChatBotAvatar: React.FC<{
  className?: string;
  /** Looped AnimatedLogo while the response skeleton is visible */
  loadingSkeleton?: boolean;
}> = ({ className = "", loadingSkeleton = false }) => {
  const [avatar, setAvatar] = useState<{
    streak: number;
    animKey: number;
    anim: AvatarAnim | null;
  }>({ streak: 0, animKey: 0, anim: null });

  const handleClick = useCallback(() => {
    setAvatar((prev) => {
      const nextStreak = prev.streak + 1;
      if (nextStreak === 10) {
        return {
          streak: 0,
          animKey: prev.animKey + 1,
          anim: "mega",
        };
      }
      return {
        streak: nextStreak,
        animKey: prev.animKey + 1,
        anim: "boing",
      };
    });
  }, []);

  return (
    <button
      type="button"
      className={cn(
        "relative z-10 flex size-10 shrink-0 items-center overflow-visible rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
      onClick={loadingSkeleton ? undefined : handleClick}
    >
      {loadingSkeleton ? (
        <AnimatedLogo variant="avatar" loopAnimation />
      ) : (
        <span
          key={avatar.animKey}
          className={cn(
            "inline-flex will-change-transform",
            avatar.anim === "boing" && "animate-avatar-boing",
            avatar.anim === "mega" && "animate-avatar-mega",
          )}
        >
          <EnlayeLogo className="size-8" />
        </span>
      )}
    </button>
  );
};

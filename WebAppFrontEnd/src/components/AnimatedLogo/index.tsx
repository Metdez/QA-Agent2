"use client";

import "./styles.css";

import { useState } from "react";

import { cn } from "@/lib/utils";

export type AnimatedLogoVariant = "default" | "avatar";

export type AnimatedLogoProps = {
  variant?: AnimatedLogoVariant;
  loopAnimation?: boolean;
  className?: string;
};

const AnimatedLogo: React.FC<AnimatedLogoProps> = ({
  variant = "default",
  loopAnimation = false,
  className,
}) => {
  const [animationCycle, setAnimationCycle] = useState(0);
  const isAvatar = variant === "avatar";

  return (
    <svg
      key={loopAnimation ? animationCycle : "single-run"}
      viewBox="0 0 588 589"
      xmlns="http://www.w3.org/2000/svg"
      onAnimationIteration={
        loopAnimation
          ? () => setAnimationCycle((previousCycle) => previousCycle + 1)
          : undefined
      }
      className={cn(
        "mx-auto",
        "animated-logo",
        loopAnimation && "animated-logo--loop-timer",
        isAvatar && "animated-logo--avatar",
        className,
      )}
    >
      {/* static hexagon background with rounded corners */}
      <rect
        y="0.25"
        width="588"
        height="588"
        fill={isAvatar ? "none" : "#004D7F"}
        rx="30"
        ry="30"
      />

      {/* inner hexagon */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill={isAvatar ? "#004D7F" : "white"}
        d="M105.53 206.98C105.53 193.995 112.457 181.997 123.702 175.505L275.359 87.9459C286.577 81.4692 300.394 81.4527 311.628 87.9027L464.223 175.519C475.51 182 482.47 194.022 482.47 207.038V382.4C482.47 395.47 475.453 407.533 464.092 413.993L311.497 500.772C300.33 507.122 286.641 507.106 275.489 500.729L123.833 414.008C112.514 407.536 105.53 395.496 105.53 382.458V206.98Z"
      />

      {/* edges */}
      <path
        id="e1"
        className="edge"
        pathLength="1"
        d="M267 493C255.48 443.013 237.5 365 237.5 365"
      />
      <path id="e2" className="edge" pathLength="1" d="M237.5 365L169.5 311" />
      <path id="e3" className="edge" pathLength="1" d="M237.5 365V288" />
      <path
        id="e4"
        className="edge"
        pathLength="1"
        d="M237.5 365L297.958 323.049C306.246 317.298 316.613 315.403 322 316"
      />
      <path id="e5" className="edge" pathLength="1" d="M326.4 317.85L395 335" />
      <path id="e6" className="edge" pathLength="1" d="M237.5 288L189 245" />
      <path
        id="e7"
        className="edge"
        pathLength="1"
        d="M237.5 288L305.319 248.712C308.421 246.915 311.229 244.651 313.644 242.001"
      />
      <path
        id="e8"
        className="edge"
        pathLength="1"
        d="M313.644 242.001L366.5 184"
      />

      {/* nodes */}
      <circle id="n1" className="node" cx="237" cy="364" r="15" />
      <circle id="n2" className="node" cx="169" cy="311" r="15" />
      <circle id="n3" className="node" cx="237" cy="287" r="15" />
      <circle id="n4a" className="node" cx="312" cy="314" r="15" />
      <circle id="n4b" className="node" cx="395" cy="336" r="15" />
      <circle id="n5" className="node" cx="188" cy="244" r="15" />
      <circle id="n6a" className="node" cx="310" cy="246" r="15" />
      <circle id="n6b" className="node" cx="365" cy="184" r="15" />

      {/* static little leaf shape */}
      <path
        fill={isAvatar ? "#FFFFFF" : "#004D7F"}
        d="M270.887 492.093L272.536 499.04L263.127 493.883L270.887 492.093Z"
      />
    </svg>
  );
};

export { AnimatedLogo };

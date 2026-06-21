import { SVGProps } from "react";

export { LoadingResponseSkeleton };

const LoadingResponseSkeleton: React.FC<SVGProps<SVGSVGElement>> = ({
  className,
  ...props
}) => {
  return (
    <svg
      className={`animate-pulse ${className ?? ""}`}
      viewBox="0 0 100 15"
      fill="none"
      role="presentation"
      aria-hidden="true"
      {...props}
    >
      <defs>
        <linearGradient
          id="chat-loading-gradient"
          x1="0"
          y1="0"
          x2="0"
          y2="15"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#90A8BA" />
          <stop offset="100%" stopColor="#F0F4F7" />
        </linearGradient>
      </defs>
      <rect
        x="0"
        y="0"
        width="100"
        height="3"
        rx="1.1"
        fill="url(#chat-loading-gradient)"
      />
      <rect
        x="0"
        y="4"
        width="70"
        height="3"
        rx="1.1"
        fill="url(#chat-loading-gradient)"
      />
      <rect
        x="0"
        y="8"
        width="100"
        height="3"
        rx="1.1"
        fill="url(#chat-loading-gradient)"
      />
      <rect
        x="0"
        y="12"
        width="40"
        height="3"
        rx="1.1"
        fill="url(#chat-loading-gradient)"
      />
    </svg>
  );
};

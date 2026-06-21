import { SVGProps } from "react";

export { SearchIcon };

const SearchIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 20 20"
    fill="none"
    {...props}
  >
    <path
      d="M8.94719 13.6844C12.1446 13.6844 14.7367 11.0924 14.7367 7.89494C14.7367 4.6975 12.1446 2.10547 8.94719 2.10547C5.74975 2.10547 3.15771 4.6975 3.15771 7.89494C3.15771 11.0924 5.74975 13.6844 8.94719 13.6844Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M17.406 17.5977L12.7256 13.0547"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

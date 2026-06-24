export { setCookie };

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

const setCookie = (name: string, value: string) => {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
};

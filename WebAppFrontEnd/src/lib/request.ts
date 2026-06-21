const request = async <Out>(
  ...args: Parameters<typeof fetch>
): Promise<Out> => {
  const res = await fetch(...args);
  if (!res.ok) {
    const cid = res.headers.get("x-correlation-id");
    throw new Error(
      `${res.status} ${res.statusText}${cid ? ` [id:${cid}]` : ""}`,
    );
  }
  return res.json();
};

export { request };

import createFetchClient, { Client, Middleware } from "openapi-fetch";
import { paths } from "./api-definitions";

export { createAuthMiddleware, getBackendFetch, handleErrors };
export type { BackendFetchClient };

type BackendFetchClient = Client<paths>;

const createAuthMiddleware = (
  getToken: () => Promise<string | null>,
): Middleware => ({
  async onRequest({ request }) {
    const token = await getToken();
    if (token) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
});

const handleErrors = async <Data>(
  req: Promise<{
    data?: Data;
    response: Response;
  }>,
) => {
  const { response, data } = await req;
  if (!response.ok || !data)
    throw new Error(
      `${response.url}: ${response.status} ${response.statusText}`,
    );
  return data;
};

const getBackendFetch = (
  getToken: () => Promise<string | null>,
): BackendFetchClient => {
  const authMiddleware = createAuthMiddleware(getToken);
  const backendFetch = createFetchClient<paths>({
    baseUrl: process.env.NEXT_PUBLIC_BACKEND_API_URL,
  });
  backendFetch.use(authMiddleware);
  return backendFetch;
};

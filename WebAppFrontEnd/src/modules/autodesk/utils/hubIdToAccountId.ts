/** Converts a hubId (e.g. "b.123456") to an accountId (removes "b."). */

export const hubIdToAccountId = (hubId: string) => hubId.replace(/^b\./, "");

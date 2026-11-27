import axiosClient from "./axiosClient";

export type PaymentMap = Record<number, boolean>;

export const getPayments = async (month: number, year: number): Promise<PaymentMap> => {
  const res = await axiosClient.get("/payments/", {
    params: { month, year },
    withCredentials: true,
  });
  const data = res.data || {};
  const result: PaymentMap = {};
  Object.keys(data).forEach((key) => {
    result[Number(key)] = Boolean(data[key]);
  });
  return result;
};

export const updatePayments = async (
  month: number,
  year: number,
  payments: PaymentMap
) => {
  const res = await axiosClient.put(
    "/payments/",
    { payments },
    {
      params: { month, year },
      withCredentials: true,
    }
  );
  return res.data;
};

export const downloadPaymentReport = async (
  month: number,
  year: number
): Promise<Blob> => {
  const res = await axiosClient.get("/payments/report", {
    params: { month, year },
    responseType: "blob",
    withCredentials: true,
  });
  return new Blob([res.data]);
};

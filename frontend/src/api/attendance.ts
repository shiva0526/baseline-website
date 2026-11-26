import axiosClient from "./axiosClient";

export type AttendanceMap = Record<number, boolean>;
// e.g. { 1: true, 2: false }

export const getAttendance = async (date: string): Promise<AttendanceMap> => {
  try {
    const res = await axiosClient.get(`/attendance/${date}`);
    // Convert string keys to numbers if needed
    const data = res.data;
    const result: AttendanceMap = {};
    Object.keys(data).forEach(key => {
      result[Number(key)] = data[key];
    });
    return result;
  } catch (error) {
    console.error('Error fetching attendance:', error);
    return {};
  }
};

export const updateAttendance = async (date: string, attendance: AttendanceMap) => {
  const res = await axiosClient.put(`/attendance/${date}`, { attendance });
  return res.data; // { status: "ok", date: "...", updated: N }
};

export interface DownloadAttendanceReportOptions {
  date?: string;
  month?: number;
  year?: number;
  playerIds?: number[];
}

export const downloadAttendanceReport = async (
  options: DownloadAttendanceReportOptions = {}
): Promise<Blob> => {
  const params: Record<string, string | number> = {};
  if (options.date) params.date = options.date;
  if (options.month) params.month = options.month;
  if (options.year) params.year = options.year;
  if (options.playerIds && options.playerIds.length > 0) {
    params.player_ids = options.playerIds.join(",");
  }
  const res = await axiosClient.get("/attendance/report", {
    params,
    responseType: "blob",
    withCredentials: true
  });
  return new Blob([res.data]);
};

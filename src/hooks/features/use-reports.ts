import { reportAPI } from "@/lib/api";
import type { ReportConfig } from "@/types/report";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useReportTypes = () =>
  useQuery({ queryKey: ["report-types"], queryFn: reportAPI.types, staleTime: 10 * 60_000 });

export const useReports = () => useQuery({ queryKey: ["reports"], queryFn: reportAPI.list });

export const useReport = (id: string) =>
  useQuery({ queryKey: ["report", id], queryFn: () => reportAPI.get(id), enabled: !!id, retry: false });

export const useReportData = (
  id: string,
  params: { from?: string; to?: string; page: number; size: number },
  enabled = true,
) =>
  useQuery({
    queryKey: ["report-data", id, params],
    queryFn: () => reportAPI.data({ id, ...params }),
    enabled: !!id && enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });

/** Runs an unsaved report; refetched whenever the type, settings or range change. */
export const useReportPreview = (
  input: { reportType: string; config: ReportConfig; from?: string; to?: string; page: number; size: number } | null,
) =>
  useQuery({
    queryKey: ["report-preview", input],
    queryFn: () => reportAPI.preview(input!),
    enabled: !!input,
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useReportSchedules = (id: string, enabled = true) =>
  useQuery({
    queryKey: ["report-schedules", id],
    queryFn: () => reportAPI.schedules(id),
    enabled: !!id && enabled,
  });

export const useReportSettings = (enabled = true) =>
  useQuery({ queryKey: ["report-settings"], queryFn: reportAPI.settings, enabled, retry: false });

/** Errors show next to what failed, not as a toast. */
const useReportMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      for (const key of ["reports", "report", "report-data", "report-schedules", "report-settings"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
};

export const useCreateReport = () => useReportMutation(reportAPI.create);
export const useUpdateReport = () => useReportMutation(reportAPI.update);
export const useDeleteReport = () => useReportMutation(reportAPI.remove);
export const useExportReport = () => useReportMutation(reportAPI.export);
export const useAddSchedule = () => useReportMutation(reportAPI.addSchedule);
export const useUpdateSchedule = () => useReportMutation(reportAPI.updateSchedule);
export const usePauseSchedule = () => useReportMutation(reportAPI.pauseSchedule);
export const useResumeSchedule = () => useReportMutation(reportAPI.resumeSchedule);
export const useRunScheduleNow = () => useReportMutation(reportAPI.runNow);
export const useRemoveSchedule = () => useReportMutation(reportAPI.removeSchedule);
export const useUpdateReportSettings = () => useReportMutation(reportAPI.updateSettings);

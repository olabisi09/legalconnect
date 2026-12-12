import { taskAPI } from "@/lib/api";
import type { TaskView } from "@/types/task";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const useTasks = (view: TaskView, page: number, size: number) =>
  useQuery({
    queryKey: ["tasks", view, page, size],
    queryFn: () => taskAPI.list({ view, page, size }),
    placeholderData: keepPreviousData,
  });

export const useCaseTasks = (caseId: string | undefined, enabled = true) =>
  useQuery({
    queryKey: ["tasks", "case", caseId],
    queryFn: () => taskAPI.forCase({ caseId: caseId! }),
    enabled: !!caseId && enabled,
    retry: false,
  });

export const useTask = (id: string | null) =>
  useQuery({
    queryKey: ["task", id],
    queryFn: () => taskAPI.get(id!),
    enabled: !!id,
  });

export const useSubtasks = (parentId: string | null) =>
  useQuery({
    queryKey: ["task", parentId, "subtasks"],
    queryFn: () => taskAPI.subtasks(parentId!),
    enabled: !!parentId,
  });

/** Any change can move a parent's "3 of 5 done", so refresh every task query. Errors stay inline. */
const useTaskMutation = <T, R>(mutationFn: (vars: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onError: () => {},
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["task"] });
    },
  });
};

export const useCreateTask = () => useTaskMutation(taskAPI.create);
export const useUpdateTask = () => useTaskMutation(taskAPI.update);
export const useSetTaskStatus = () => useTaskMutation(taskAPI.setStatus);
export const useAssignTask = () => useTaskMutation(taskAPI.assign);
export const useDeleteTask = () => useTaskMutation(taskAPI.remove);

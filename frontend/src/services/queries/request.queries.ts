import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { requestService } from "~/services/api/request.service";

export const requestQueries = {
  mine: () =>
    queryOptions({
      queryKey: ["requests", "mine"] as const,
      queryFn: requestService.list,
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: ["requests", "detail", id] as const,
      queryFn: () => requestService.get(id),
    }),
  schools: () =>
    queryOptions({
      queryKey: ["schools", "mine"] as const,
      queryFn: requestService.schools,
      staleTime: Infinity,
    }),
};

export const useUserSchools = () => useQuery(requestQueries.schools());

export const useUserRequests = () => useQuery(requestQueries.mine());

export const useRequestDetail = (id: number) =>
  useQuery(requestQueries.detail(id));

export const useCreateRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: requestService.create,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: requestQueries.mine().queryKey,
      }),
  });
};

import { useEdificeClient } from "@edifice.io/react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { requestService } from "~/services/api/request.service";

const requestQueries = {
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

// The ENT route lists the structures of all the user's groups, umbrella ones included:
// their schools are those of their profile, which the userinfo lists.
export const useUserSchools = () => {
  const { user } = useEdificeClient();
  return useQuery({
    ...requestQueries.schools(),
    select: (schools) =>
      schools.filter(({ id }) => user?.structures.includes(id)),
  });
};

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
